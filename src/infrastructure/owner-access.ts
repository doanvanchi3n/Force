import type pg from "pg";
import type { OwnerAccessStore } from "../application/owner-access";
import type { OwnRegistration } from "../contracts/owner-access";
import { pool } from "./postgres";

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
    const { rows: [row] } = await this.db.query(`SELECT r.id, r.display_code, r.status, r.created_at, r.checked_at, e.public_code
      FROM owner_sessions s JOIN registrations r ON r.id = s.registration_id JOIN events e ON e.id = r.event_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND e.public_code = $2`, [tokenHash, code]);
    return row ? { registrationId: String(row.id), displayCode: row.display_code, eventCode: row.public_code, status: row.status,
      createdAt: row.created_at.toISOString(), checkedAt: row.checked_at?.toISOString() ?? null } : null;
  }
  async revoke(code: string, tokenHash: string) {
    await this.db.query(`UPDATE owner_sessions s SET revoked_at = clock_timestamp() FROM registrations r JOIN events e ON e.id = r.event_id
      WHERE s.token_hash = $1 AND s.registration_id = r.id AND e.public_code = $2 AND s.revoked_at IS NULL`, [tokenHash, code]);
  }
}
export const ownerStore = new PostgresOwnerAccessStore();
