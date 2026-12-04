import type pg from "pg";
import type { BtcAccessStore, BtcSessionPrincipal } from "../application/btc-access";
import type { BtcEvent } from "../contracts/btc-access";
import { isBtcPermission } from "../domain/btc-access";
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

export class PostgresBtcAccessStore implements BtcAccessStore {
  constructor(private db: pg.Pool = pool) {}
  async exchange(principalId: string, secretHash: string, tokenHash: string, previousTokenHash: string | null) {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      const inserted = await tx.query(`INSERT INTO btc_sessions(token_hash, principal_id)
        SELECT $3, p.id FROM btc_principals p WHERE p.id = $1 AND p.access_secret_hash = $2 AND p.disabled_at IS NULL
        RETURNING token_hash`, [principalId, secretHash, tokenHash]);
      if (inserted.rowCount && previousTokenHash) await tx.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [previousTokenHash]);
      await tx.query("COMMIT");
      return inserted.rowCount === 1;
    } catch (error) { await tx.query("ROLLBACK"); throw error; }
    finally { tx.release(); }
  }
  async principal(tokenHash: string): Promise<BtcSessionPrincipal | null> {
    const { rows: [row] } = await this.db.query(`SELECT p.id, p.display_name, p.role FROM btc_sessions s JOIN btc_principals p ON p.id = s.principal_id
      WHERE s.token_hash = $1 AND ${activeSession}`, [tokenHash]);
    return row ? { principalId: String(row.id), displayName: row.display_name, role: row.role === "admin" ? "admin" : "member" } : null;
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
  async revoke(tokenHash: string) {
    await this.db.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [tokenHash]);
  }
}
export const btcStore = new PostgresBtcAccessStore();
