import type pg from "pg";
import type { BtcAccessStore, BtcCheckInCommand, BtcSessionPrincipal, BtcUndoCheckInCommand, LoginCodeIssue } from "../application/btc-access";
import type { BtcCheckInResult, BtcUndoCheckInResult, BtcEvent, BtcEventInput, BtcMembership, BtcRegistrationDetail, BtcRegistrationQuery, BtcUser, BtcUserInput, BtcUserUpdate } from "../contracts/btc-access";
import { isBtcPermission } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { pool } from "./postgres";

const activeSession = "s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND p.disabled_at IS NULL";
type EventRow = { public_code: string; name: string; starts_at: Date; ends_at: Date; timezone: string; location: string; permissions: string[] };
function toEvent(row: EventRow): BtcEvent {
  return { eventCode: row.public_code, name: row.name, startsAt: row.starts_at.toISOString(), endsAt: row.ends_at.toISOString(),
    timezone: row.timezone, location: row.location, permissions: row.permissions.filter(isBtcPermission) };
}
// Admin nhận đủ quyền trên mọi event; member chỉ event có membership. Quyết định ở DB, không từ client.
const visibleEvents = `SELECT e.public_code, e.name, e.starts_at, e.ends_at, e.timezone, e.location,
    CASE WHEN p.role = 'admin' THEN ARRAY['read', 'check_in', 'undo_check_in', 'report', 'export']::text[] ELSE m.permissions END AS permissions
  FROM btc_principals p CROSS JOIN events e
  LEFT JOIN event_memberships m ON m.principal_id = p.id AND m.event_id = e.id
  WHERE p.id = $1 AND (p.role = 'admin' OR m.principal_id IS NOT NULL)`;
const role = (value: string) => value === "admin" ? "admin" as const : "member" as const;

async function transaction<T>(db: pg.Pool, work: (tx: pg.PoolClient) => Promise<T>) {
  const tx = await db.connect();
  try { await tx.query("BEGIN"); const result = await work(tx); await tx.query("COMMIT"); return result; }
  catch (error) { await tx.query("ROLLBACK"); throw error; }
  finally { tx.release(); }
}
async function replaceMemberships(tx: pg.PoolClient, principalId: string, memberships: BtcMembership[]) {
  await tx.query("DELETE FROM event_memberships WHERE principal_id = $1", [principalId]);
  for (const membership of memberships) {
    const inserted = await tx.query(`INSERT INTO event_memberships(principal_id, event_id, permissions)
      SELECT $1, id, $3::text[] FROM events WHERE public_code = $2`, [principalId, membership.eventCode, membership.permissions]);
    if (!inserted.rowCount) return false;
  }
  return true;
}
class UnknownEvent extends Error {}
class LastAdmin extends Error {}

export class PostgresBtcAccessStore implements BtcAccessStore {
  constructor(private db: pg.Pool = pool) {}
  issueLoginCode(email: string, hashFor: (principalId: string) => string): Promise<LoginCodeIssue> {
    return transaction(this.db, async (tx) => {
      const { rows: [principal] } = await tx.query("SELECT id, display_name FROM btc_principals WHERE email = $1 AND disabled_at IS NULL FOR UPDATE", [email]);
      if (!principal) return { status: "unknown" };
      const id = String(principal.id);
      const recent = await tx.query(`SELECT 1 FROM btc_login_codes WHERE principal_id = $1 AND consumed_at IS NULL
        AND created_at > clock_timestamp() - interval '60 seconds'`, [id]);
      if (recent.rowCount) return { status: "cooldown" };
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE principal_id = $1 AND consumed_at IS NULL", [id]);
      await tx.query("INSERT INTO btc_login_codes(principal_id, code_hash) VALUES ($1, $2)", [id, hashFor(id)]);
      return { status: "issued", displayName: principal.display_name };
    });
  }
  verifyLoginCode(email: string, matches: (principalId: string, codeHash: string) => boolean, tokenHash: string, previousTokenHash: string | null) {
    return transaction(this.db, async (tx) => {
      const { rows: [row] } = await tx.query(`SELECT c.id, c.code_hash, c.attempts, p.id AS principal_id FROM btc_login_codes c
        JOIN btc_principals p ON p.id = c.principal_id
        WHERE p.email = $1 AND p.disabled_at IS NULL AND c.consumed_at IS NULL AND c.expires_at > clock_timestamp()
        ORDER BY c.created_at DESC, c.id DESC LIMIT 1 FOR UPDATE OF c`, [email]);
      if (!row) return false;
      if (!matches(String(row.principal_id), row.code_hash)) {
        // Sai 5 lần thì mã bị hủy; phải gửi mã mới.
        await tx.query(`UPDATE btc_login_codes SET attempts = attempts + 1,
          consumed_at = CASE WHEN attempts + 1 >= 5 THEN clock_timestamp() ELSE NULL END WHERE id = $1`, [row.id]);
        return false;
      }
      await tx.query("UPDATE btc_login_codes SET consumed_at = clock_timestamp() WHERE id = $1", [row.id]);
      await tx.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [tokenHash, row.principal_id]);
      if (previousTokenHash) await tx.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [previousTokenHash]);
      return true;
    });
  }
  async principal(tokenHash: string): Promise<BtcSessionPrincipal | null> {
    const { rows: [row] } = await this.db.query(`SELECT p.id, p.display_name, p.email, p.role FROM btc_sessions s JOIN btc_principals p ON p.id = s.principal_id
      WHERE s.token_hash = $1 AND ${activeSession}`, [tokenHash]);
    return row ? { principalId: String(row.id), displayName: row.display_name, email: row.email, role: role(row.role) } : null;
  }
  async events(principalId: string) {
    const { rows } = await this.db.query<EventRow>(`${visibleEvents} ORDER BY e.starts_at, e.public_code`, [principalId]);
    return rows.map(toEvent);
  }
  async event(principalId: string, eventCode: string) {
    const { rows: [row] } = await this.db.query<EventRow>(`${visibleEvents} AND e.public_code = $2`, [principalId, eventCode]);
    return row ? toEvent(row) : null;
  }
  async summary(eventCode: string) {
    const { rows: [row] } = await this.db.query(`SELECT count(r.id)::int AS total,
        count(r.id) FILTER (WHERE r.status = 'registered')::int AS registered,
        count(r.id) FILTER (WHERE r.status = 'checked')::int AS checked,
        count(r.id) FILTER (WHERE r.status = 'cancelled')::int AS cancelled
      FROM events e LEFT JOIN registrations r ON r.event_id = e.id WHERE e.public_code = $1`, [eventCode]);
    return { total: row.total, registered: row.registered, checked: row.checked, cancelled: row.cancelled };
  }
  async eventDetail(eventCode: string) {
    const { rows: [row] } = await this.db.query("SELECT description, accepting_registrations FROM events WHERE public_code = $1", [eventCode]);
    return { description: row?.description ?? "", acceptingRegistrations: row?.accepting_registrations === true };
  }
  async registrations(eventCode: string, query: BtcRegistrationQuery, limit: number) {
    // Tìm không phân biệt hoa thường theo tên, email hoặc mã FORCE-xxx; ký tự % _ \ được thoát.
    const pattern = query.q ? `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
    const { rows } = await this.db.query(`WITH ev AS (SELECT id FROM events WHERE public_code = $1)
      SELECT r.display_code, r.name, r.normalized_email, r.status, r.created_at, r.checked_at,
        count(*) OVER ()::int AS matched, (SELECT count(*)::int FROM registrations x WHERE x.event_id = (SELECT id FROM ev)) AS event_total
      FROM registrations r WHERE r.event_id = (SELECT id FROM ev)
        AND ($2::text IS NULL OR r.name ILIKE $2 OR r.normalized_email ILIKE $2 OR r.display_code ILIKE $2)
        AND ($3::text IS NULL OR r.status = $3)
      ORDER BY r.created_at DESC, r.id DESC LIMIT $4`, [eventCode, pattern, query.status, limit]);
    const matched: number = rows[0]?.matched ?? 0;
    const eventTotal: number = rows[0] ? rows[0].event_total
      : (await this.db.query("SELECT count(*)::int AS n FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.public_code = $1", [eventCode])).rows[0].n;
    return { matched, eventTotal, registrations: rows.map((row) => ({ displayCode: row.display_code, name: row.name, email: row.normalized_email,
      status: row.status, createdAt: row.created_at.toISOString(), checkedAt: row.checked_at ? row.checked_at.toISOString() : null })) };
  }
  async registrationDetail(eventCode: string, displayCode: string): Promise<BtcRegistrationDetail | null> {
    const { rows: [row] } = await this.db.query(
      `SELECT r.id, r.display_code, e.public_code, r.name, r.normalized_email, r.status, r.version, r.created_at, r.checked_at
       FROM registrations r JOIN events e ON e.id = r.event_id
       WHERE e.public_code = $1 AND r.display_code = $2`,
      [eventCode, displayCode],
    );
    return row
      ? { registrationId: String(row.id), displayCode: row.display_code, eventCode: row.public_code, name: row.name,
          email: row.normalized_email, status: row.status, version: row.version,
          createdAt: row.created_at.toISOString(), checkedAt: row.checked_at ? row.checked_at.toISOString() : null }
      : null;
  }
  checkIn(eventCode: string, command: BtcCheckInCommand, makeFingerprint: (eventId: string) => string): Promise<BtcCheckInResult> {
    return transaction(this.db, async (tx) => {
      // Khóa tuần tự theo BTC receipt scope trong READ COMMITTED để retry đồng thời cùng key đọc đúng snapshot sau commit.
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        JSON.stringify([eventCode, command.principalId, "check_in", command.requestKey]),
      ]);
      const { rows: [event] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [eventCode]);
      if (!event) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(event.id));
      // Replay kiểm trước FOR UPDATE và trước so status/version: trả đúng kết quả lượt gốc đã commit.
      const { rows: [receipt] } = await tx.query(
        `SELECT fingerprint, result, registration_id FROM command_receipts
         WHERE event_id = $1 AND principal_id = $2 AND command = 'check_in' AND request_key = $3`,
        [event.id, command.principalId, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== command.registrationId) {
          throw new AppError("STATE_CONFLICT", 409, "Lượt đối soát không khớp với yêu cầu gốc. Hãy làm mới hồ sơ trước khi thao tác tiếp.");
        }
        return receipt.result as BtcCheckInResult;
      }
      // Khóa hàng hồ sơ bằng FOR UPDATE để tuần tự hóa với máy check-in khác và với lệnh hủy US-05.
      const { rows: [current] } = await tx.query(
        "SELECT id, status, version FROM registrations WHERE event_id = $1 AND id = $2 FOR UPDATE",
        [event.id, command.registrationId],
      );
      if (!current) throw new AppError("NOT_FOUND", 404, "Không tìm thấy người đăng ký này trong sự kiện.");
      if (current.status === "checked") {
        throw new AppError("STATE_CONFLICT", 409, "Người đăng ký này đã được ghi nhận tham dự trước đó. Trạng thái hiện tại được giữ nguyên, không cộng lặp.");
      }
      if (current.status === "cancelled") {
        throw new AppError("STATE_CONFLICT", 409, "Hồ sơ đăng ký này đã hủy nên không thể ghi nhận tham dự.");
      }
      if (current.status !== "registered" || current.version !== command.expectedVersion) {
        throw new AppError("STATE_CONFLICT", 409, "Phiên bản hồ sơ đã thay đổi trên máy chủ. Hãy đọc lại trạng thái hiện tại trước khi xác nhận.");
      }
      const { rows: [updated] } = await tx.query(
        `UPDATE registrations
         SET status = 'checked', version = version + 1, checked_at = clock_timestamp()
         WHERE id = $1 AND event_id = $2 AND status = 'registered' AND version = $3
         RETURNING display_code, version, checked_at, checked_at::text AS checked_at_exact`,
        [current.id, event.id, command.expectedVersion],
      );
      if (!updated) {
        throw new AppError("STATE_CONFLICT", 409, "Trạng thái hồ sơ vừa thay đổi. Hãy đọc lại trạng thái hiện tại trước khi xác nhận.");
      }
      const result: BtcCheckInResult = {
        registrationId: command.registrationId,
        displayCode: updated.display_code,
        status: "checked",
        version: updated.version,
        checkedAt: (updated.checked_at as Date).toISOString(),
      };
      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, occurred_at, request_id)
         VALUES ($1, $2, $3, 'check_in', 'registered', 'checked', $4::timestamptz, $5)`,
        [event.id, current.id, `btc:${command.principalId}`, updated.checked_at_exact ?? updated.checked_at, command.requestId],
      );
      await tx.query(
        `INSERT INTO command_receipts(event_id, principal_id, command, request_key, fingerprint, registration_id, result)
         VALUES ($1, $2, 'check_in', $3, $4, $5, $6::jsonb)`,
        [event.id, command.principalId, command.requestKey, fingerprint, current.id, JSON.stringify(result)],
      );
      return result;
    });
  }
  undoCheckIn(eventCode: string, command: BtcUndoCheckInCommand, makeFingerprint: (eventId: string) => string): Promise<BtcUndoCheckInResult> {
    return transaction(this.db, async (tx) => {
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        JSON.stringify([eventCode, command.principalId, "undo_check_in", command.requestKey]),
      ]);
      const { rows: [event] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [eventCode]);
      if (!event) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(event.id));
      const { rows: [receipt] } = await tx.query(
        `SELECT fingerprint, result, registration_id FROM command_receipts
         WHERE event_id = $1 AND principal_id = $2 AND command = 'undo_check_in' AND request_key = $3`,
        [event.id, command.principalId, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== command.registrationId) {
          throw new AppError("STATE_CONFLICT", 409, "Lượt hoàn tác không khớp với yêu cầu gốc. Hãy làm mới hồ sơ trước khi thao tác tiếp.");
        }
        return receipt.result as BtcUndoCheckInResult;
      }
      const { rows: [current] } = await tx.query(
        "SELECT id, display_code, status, version FROM registrations WHERE event_id = $1 AND id = $2 FOR UPDATE",
        [event.id, command.registrationId],
      );
      if (!current) throw new AppError("NOT_FOUND", 404, "Không tìm thấy người đăng ký này trong sự kiện.");
      if (current.status !== "checked") {
        throw new AppError("STATE_CONFLICT", 409, "Chỉ hồ sơ đã ghi nhận tham dự mới có thể hoàn tác.");
      }
      if (current.version !== command.expectedVersion) {
        throw new AppError("STATE_CONFLICT", 409, "Phiên bản hồ sơ đã thay đổi. Hãy đọc lại trạng thái hiện tại trước khi hoàn tác.");
      }
      const { rows: [updated] } = await tx.query(
        `UPDATE registrations
         SET status = 'registered', version = version + 1, checked_at = NULL
         WHERE id = $1 AND event_id = $2 AND status = 'checked' AND version = $3
         RETURNING display_code, version`,
        [current.id, event.id, command.expectedVersion],
      );
      if (!updated) {
        throw new AppError("STATE_CONFLICT", 409, "Trạng thái hồ sơ vừa thay đổi. Hãy đọc lại trạng thái hiện tại trước khi hoàn tác.");
      }
      const result: BtcUndoCheckInResult = {
        registrationId: command.registrationId,
        displayCode: updated.display_code,
        status: "registered",
        version: updated.version,
        checkedAt: null,
      };
      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, occurred_at, request_id, reason, registration_version)
         VALUES ($1, $2, $3, 'undo_check_in', 'checked', 'registered', clock_timestamp(), $4, $5, $6)`,
        [event.id, current.id, `btc:${command.principalId}`, command.requestId, command.reason, updated.version],
      );
      await tx.query(
        `INSERT INTO command_receipts(event_id, principal_id, command, request_key, fingerprint, registration_id, result)
         VALUES ($1, $2, 'undo_check_in', $3, $4, $5, $6::jsonb)`,
        [event.id, command.principalId, command.requestKey, fingerprint, current.id, JSON.stringify(result)],
      );
      return result;
    });
  }
  async team(eventCode: string) {
    const { rows } = await this.db.query(`SELECT p.display_name, p.email, p.role,
        CASE WHEN p.role = 'admin' THEN ARRAY['read', 'check_in', 'undo_check_in', 'report', 'export']::text[] ELSE m.permissions END AS permissions
      FROM btc_principals p CROSS JOIN events e
      LEFT JOIN event_memberships m ON m.principal_id = p.id AND m.event_id = e.id
      WHERE e.public_code = $1 AND p.disabled_at IS NULL AND (p.role = 'admin' OR m.principal_id IS NOT NULL)
      ORDER BY p.role, p.display_name`, [eventCode]);
    return rows.map((row) => ({ displayName: row.display_name, email: row.email, role: role(row.role), permissions: (row.permissions as string[]).filter(isBtcPermission) }));
  }
  async createEvent(slug: string, input: BtcEventInput) {
    // Thử slug, slug-2, slug-3…; unique public_code ở DB chặn trùng khi hai người tạo cùng lúc.
    for (let attempt = 1; attempt <= 50; attempt++) {
      const code = attempt === 1 ? slug : `${slug}-${attempt}`;
      const { rows: [row] } = await this.db.query(`INSERT INTO events(public_code, name, description, starts_at, ends_at, timezone, location, accepting_registrations)
        VALUES ($1, $2, $3, $4, $5, 'Asia/Ho_Chi_Minh', $6, $7) ON CONFLICT (public_code) DO NOTHING RETURNING public_code`,
        [code, input.name, input.description, input.startsAt, input.endsAt, input.location, input.acceptingRegistrations]);
      if (row) return row.public_code as string;
    }
    throw new Error("Không tạo được mã sự kiện");
  }
  async users(): Promise<BtcUser[]> {
    const { rows } = await this.db.query(`SELECT p.id, p.email, p.display_name, p.role, p.created_at, p.disabled_at,
        coalesce(json_agg(json_build_object('eventCode', e.public_code, 'eventName', e.name, 'permissions', m.permissions) ORDER BY e.starts_at)
          FILTER (WHERE e.id IS NOT NULL), '[]') AS memberships
      FROM btc_principals p LEFT JOIN event_memberships m ON m.principal_id = p.id LEFT JOIN events e ON e.id = m.event_id
      GROUP BY p.id ORDER BY p.role, p.disabled_at NULLS FIRST, p.display_name`);
    return rows.map((row) => ({ id: String(row.id), email: row.email, displayName: row.display_name, role: role(row.role), disabled: row.disabled_at !== null,
      createdAt: row.created_at.toISOString(),
      memberships: (row.memberships as { eventCode: string; eventName: string; permissions: string[] }[]).map((item) => ({ ...item, permissions: item.permissions.filter(isBtcPermission) })) }));
  }
  async createUser(input: BtcUserInput) {
    try {
      return await transaction(this.db, async (tx) => {
        const { rows: [row] } = await tx.query("INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id",
          [input.email, input.displayName, input.role]);
        if (!row) return "duplicate" as const;
        if (!await replaceMemberships(tx, String(row.id), input.memberships)) throw new UnknownEvent();
        return String(row.id);
      });
    } catch (error) { if (error instanceof UnknownEvent) return "unknown_event" as const; throw error; }
  }
  async updateUser(id: string, input: BtcUserUpdate) {
    try {
      return await transaction(this.db, async (tx) => {
        // Khóa toàn bộ quản trị theo thứ tự để hai lượt sửa đồng thời không cùng bỏ quản trị cuối.
        await tx.query("SELECT id FROM btc_principals WHERE role = 'admin' ORDER BY id FOR UPDATE");
        const { rows: [current] } = await tx.query("SELECT id FROM btc_principals WHERE id = $1 FOR UPDATE", [id]);
        if (!current) return "not_found" as const;
        await tx.query(`UPDATE btc_principals SET display_name = $2, role = $3,
          disabled_at = CASE WHEN $4 THEN coalesce(disabled_at, clock_timestamp()) ELSE NULL END WHERE id = $1`, [id, input.displayName, input.role, input.disabled]);
        const { rows: [admins] } = await tx.query("SELECT count(*)::int AS count FROM btc_principals WHERE role = 'admin' AND disabled_at IS NULL");
        if (admins.count < 1) throw new LastAdmin();
        if (!await replaceMemberships(tx, id, input.memberships)) throw new UnknownEvent();
        return "ok" as const;
      });
    } catch (error) {
      if (error instanceof UnknownEvent) return "unknown_event" as const;
      if (error instanceof LastAdmin) return "last_admin" as const;
      throw error;
    }
  }
  async revoke(tokenHash: string) {
    await this.db.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [tokenHash]);
  }
}
export const btcStore = new PostgresBtcAccessStore();
