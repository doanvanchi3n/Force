import type pg from "pg";
import type { CancelCommand, OwnerAccessStore } from "../application/owner-access";
import type { CancelResult, OwnRegistration } from "../contracts/owner-access";
import { AppError } from "../domain/registration";
import { pool } from "./postgres";

function conflict() {
  return new AppError("STATE_CONFLICT", 409, "Trạng thái hồ sơ đã thay đổi hoặc không còn hủy được. Hãy đọc lại trạng thái hiện tại; chưa có thay đổi nào từ lượt này.");
}

export class PostgresOwnerAccessStore implements OwnerAccessStore {
  constructor(private db: pg.Pool = pool) {}
  async exchange(code: string, id: string, secretHash: string, tokenHash: string, previousTokenHash: string | null) {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      const inserted = await tx.query(`INSERT INTO owner_sessions(token_hash, registration_id)
        SELECT $4, r.id FROM registrations r JOIN events e ON e.id = r.event_id
        WHERE e.public_code = $1 AND r.id = $2 AND r.access_secret_hash = $3 RETURNING token_hash`, [code, id, secretHash, tokenHash]);
      if (inserted.rowCount && previousTokenHash) await tx.query("UPDATE owner_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1 AND revoked_at IS NULL", [previousTokenHash]);
      await tx.query("COMMIT");
      return inserted.rowCount === 1;
    } catch (error) { await tx.query("ROLLBACK"); throw error; }
    finally { tx.release(); }
  }
  async getOwn(code: string, tokenHash: string): Promise<OwnRegistration | null> {
    const { rows: [row] } = await this.db.query(`SELECT r.id, r.display_code, r.status, r.version, r.created_at, r.checked_at, e.public_code
      FROM owner_sessions s JOIN registrations r ON r.id = s.registration_id JOIN events e ON e.id = r.event_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND e.public_code = $2`, [tokenHash, code]);
    return row ? { registrationId: String(row.id), displayCode: row.display_code, eventCode: row.public_code, status: row.status, version: row.version,
      createdAt: row.created_at.toISOString(), checkedAt: row.checked_at?.toISOString() ?? null } : null;
  }
  async cancel(code: string, tokenHash: string, command: CancelCommand, makeFingerprint: (eventId: string, registrationId: string) => string): Promise<CancelResult | null> {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      // Khóa hàng hồ sơ của phiên: các lượt hủy (và check-in sau này) trên cùng hồ sơ chạy tuần tự.
      const { rows: [current] } = await tx.query(`SELECT r.id, r.event_id, r.status, r.version, r.access_secret_hash
        FROM owner_sessions s JOIN registrations r ON r.id = s.registration_id JOIN events e ON e.id = r.event_id
        WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND e.public_code = $2
        FOR UPDATE OF r`, [tokenHash, code]);
      if (!current) { await tx.query("ROLLBACK"); return null; }
      const registrationId = String(current.id);
      const fingerprint = makeFingerprint(String(current.event_id), registrationId);
      // Replay xử lý trước so state/version: lượt gốc đã commit trả đúng kết quả cũ.
      const { rows: [receipt] } = await tx.query(`SELECT fingerprint, result, registration_id FROM command_receipts
        WHERE event_id = $1 AND command = 'cancel' AND access_secret_hash = $2 AND request_key = $3`, [current.event_id, current.access_secret_hash, command.requestKey]);
      if (receipt) {
        if (receipt.fingerprint !== fingerprint || String(receipt.registration_id) !== registrationId) throw conflict();
        await tx.query("COMMIT");
        return receipt.result as CancelResult;
      }
      if (current.status !== "registered" || current.version !== command.expectedVersion) throw conflict();
      const { rows: [updated] } = await tx.query(`UPDATE registrations SET status = 'cancelled', version = version + 1
        WHERE id = $1 AND status = 'registered' AND version = $2 RETURNING version`, [current.id, command.expectedVersion]);
      if (!updated) throw conflict();
      const result: CancelResult = { registrationId, status: "cancelled", version: updated.version };
      await tx.query(`INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id)
        VALUES ($1, $2, $3, 'cancel', 'registered', 'cancelled', $4)`, [current.event_id, current.id, `owner:${registrationId}`, command.requestId]);
      await tx.query(`INSERT INTO command_receipts(event_id, command, access_secret_hash, request_key, fingerprint, registration_id, result)
        VALUES ($1, 'cancel', $2, $3, $4, $5, $6::jsonb)`, [current.event_id, current.access_secret_hash, command.requestKey, fingerprint, current.id, JSON.stringify(result)]);
      await tx.query("COMMIT");
      return result;
    } catch (error) { await tx.query("ROLLBACK"); throw error; }
    finally { tx.release(); }
  }
  async revoke(code: string, tokenHash: string) {
    await this.db.query(`UPDATE owner_sessions s SET revoked_at = clock_timestamp() FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE s.token_hash = $1 AND s.registration_id = r.id AND e.public_code = $2 AND s.revoked_at IS NULL`, [tokenHash, code]);
  }
}
export const ownerStore = new PostgresOwnerAccessStore();
