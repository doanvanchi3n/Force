import type pg from "pg";
import type { CancelCommand, OwnerAccessStore } from "../application/owner-access";
import type { CancelResult, OwnRegistration, SessionCheckinRecord } from "../contracts/owner-access";
import { AppError } from "../domain/registration";
import { pool } from "./postgres";

function conflict() {
  return new AppError(
    "STATE_CONFLICT",
    409,
    "Trạng thái hồ sơ đã thay đổi hoặc không còn hủy được. Hãy đọc lại trạng thái hiện tại; chưa có thay đổi nào từ lượt này.",
  );
}

export class PostgresOwnerAccessStore implements OwnerAccessStore {
  constructor(private db: pg.Pool = pool) {}

  async exchange(code: string, id: string, secretHash: string, tokenHash: string, previousTokenHash: string | null) {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      const inserted = await tx.query(
        `INSERT INTO owner_sessions(token_hash, registration_id)
         SELECT $4, r.id FROM registrations r JOIN events e ON e.id = r.event_id
         WHERE e.public_code = $1 AND r.id = $2 AND r.access_secret_hash = $3 RETURNING token_hash`,
        [code, id, secretHash, tokenHash],
      );
      if (inserted.rowCount && previousTokenHash) {
        await tx.query("UPDATE owner_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [
          previousTokenHash,
        ]);
      }
      await tx.query("COMMIT");
      return inserted.rowCount === 1;
    } catch (error) {
      await tx.query("ROLLBACK");
      throw error;
    } finally {
      tx.release();
    }
  }

  async getOwn(code: string, tokenHash: string): Promise<OwnRegistration | null> {
    const { rows: [row] } = await this.db.query(
      `SELECT r.id, r.display_code, r.status, r.version, r.created_at, r.checked_at, r.checked_out_at,
         r.waitlist_position, r.team_name, r.custom_answers, r.session_checkins, r.review_note,
         e.public_code, e.online_url
       FROM owner_sessions s JOIN registrations r ON r.id = s.registration_id JOIN events e ON e.id = r.event_id
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND e.public_code = $2`,
      [tokenHash, code],
    );
    if (!row) return null;
    const isActive = row.status === "registered" || row.status === "checked";
    return {
      registrationId: String(row.id),
      displayCode: row.display_code,
      eventCode: row.public_code,
      status: row.status,
      version: row.version,
      createdAt: row.created_at.toISOString(),
      checkedAt: row.checked_at?.toISOString() ?? null,
      ...(row.checked_out_at ? { checkedOutAt: (row.checked_out_at as Date).toISOString() } : {}),
      ...(row.waitlist_position !== null ? { waitlistPosition: Number(row.waitlist_position) } : {}),
      ...(row.team_name ? { teamName: String(row.team_name) } : {}),
      ...(row.custom_answers && Object.keys(row.custom_answers).length ? { customAnswers: row.custom_answers } : {}),
      ...(Array.isArray(row.session_checkins) && row.session_checkins.length
        ? { sessionCheckins: row.session_checkins as SessionCheckinRecord[] }
        : {}),
      ...(isActive && row.online_url ? { onlineUrl: String(row.online_url) } : {}),
      ...(row.review_note ? { reviewNote: String(row.review_note) } : {}),
    };
  }

  async cancel(
    code: string,
    tokenHash: string,
    command: CancelCommand,
    makeFingerprint: (eventId: string, registrationId: string) => string,
  ): Promise<CancelResult | null> {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      // Khóa hàng hồ sơ của phiên: các lượt hủy và check-in trên cùng hồ sơ chạy tuần tự.
      const { rows: [current] } = await tx.query(
        `SELECT r.id, r.event_id, r.status, r.version, r.access_secret_hash, e.waitlist_enabled
         FROM owner_sessions s JOIN registrations r ON r.id = s.registration_id JOIN events e ON e.id = r.event_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND e.public_code = $2
         FOR UPDATE OF r`,
        [tokenHash, code],
      );
      if (!current) {
        await tx.query("ROLLBACK");
        return null;
      }
      const registrationId = String(current.id);
      const fingerprint = makeFingerprint(String(current.event_id), registrationId);
      // Replay xử lý trước so state/version: lượt gốc đã commit trả đúng kết quả cũ.
      const { rows: [receipt] } = await tx.query(
        `SELECT fingerprint, result, registration_id FROM command_receipts
         WHERE event_id = $1 AND command = 'cancel' AND access_secret_hash = $2 AND request_key = $3`,
        [current.event_id, current.access_secret_hash, command.requestKey],
      );
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== registrationId) throw conflict();
        await tx.query("COMMIT");
        return receipt.result as CancelResult;
      }
      const cancellable = current.status === "registered" || current.status === "pending_approval" || current.status === "waitlisted";
      if (!cancellable || current.version !== command.expectedVersion) throw conflict();

      const { rows: [updated] } = await tx.query(
        `UPDATE registrations SET status = 'cancelled', version = version + 1, waitlist_position = NULL
         WHERE id = $1 AND status IN ('registered', 'pending_approval', 'waitlisted') AND version = $2 RETURNING version`,
        [current.id, command.expectedVersion],
      );
      if (!updated) throw conflict();

      await tx.query(
        `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id)
         VALUES ($1, $2, $3, 'cancel', $4, 'cancelled', $5)`,
        [current.event_id, current.id, `owner:${registrationId}`, current.status, command.requestId],
      );

      // Mảng 2: Nếu người vừa hủy đang giữ chỗ ('registered') và sự kiện bật hàng chờ, tự động đôn người đầu hàng chờ.
      let promotedRegistrationId: string | null = null;
      if (current.status === "registered" && current.waitlist_enabled) {
        const { rows: [nextInLine] } = await tx.query(
          `SELECT id FROM registrations
           WHERE event_id = $1 AND status = 'waitlisted'
           ORDER BY waitlist_position ASC NULLS LAST, created_at ASC, id ASC
           LIMIT 1 FOR UPDATE SKIP LOCKED`,
          [current.event_id],
        );
        if (nextInLine) {
          await tx.query(
            "UPDATE registrations SET status = 'registered', version = version + 1, waitlist_position = NULL WHERE id = $1",
            [nextInLine.id],
          );
          await tx.query(
            `INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id)
             VALUES ($1, $2, 'system:waitlist', 'promote_waitlist', 'waitlisted', 'registered', $3)`,
            [current.event_id, nextInLine.id, command.requestId],
          );
          promotedRegistrationId = String(nextInLine.id);
        }
      }

      const result: CancelResult = {
        registrationId,
        status: "cancelled",
        version: updated.version,
        ...(promotedRegistrationId ? { promotedRegistrationId } : {}),
      };
      await tx.query(
        `INSERT INTO command_receipts(event_id, command, access_secret_hash, request_key, fingerprint, registration_id, result)
         VALUES ($1, 'cancel', $2, $3, $4, $5, $6::jsonb)`,
        [current.event_id, current.access_secret_hash, command.requestKey, fingerprint, current.id, JSON.stringify(result)],
      );
      await tx.query("COMMIT");
      return result;
    } catch (error) {
      await tx.query("ROLLBACK");
      throw error;
    } finally {
      tx.release();
    }
  }

  async revoke(code: string, tokenHash: string) {
    await this.db.query(
      `UPDATE owner_sessions s SET revoked_at = clock_timestamp() FROM registrations r JOIN events e ON e.id = r.event_id
       WHERE s.token_hash = $1 AND s.registration_id = r.id AND e.public_code = $2 AND s.revoked_at IS NULL`,
      [tokenHash, code],
    );
  }
}

export const ownerStore = new PostgresOwnerAccessStore();
