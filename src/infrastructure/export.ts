import type pg from "pg";
import type { ExportSnapshotRead, ExportSnapshotStore } from "../application/export";
import { fixedWindowLimiter } from "./create-limiter";
import { pool } from "./postgres";

type ExportDbRow = {
  display_code: string;
  name: string;
  normalized_email: string;
  status: string;
};

/**
 * Đọc toàn bộ hồ sơ của một sự kiện (gồm cả `cancelled`) trong cùng một snapshot
 * PostgreSQL `REPEATABLE READ READ ONLY`, chỉ lấy 4 cột core, không truy vấn secret hash.
 */
export class PostgresExportSnapshotStore implements ExportSnapshotStore {
  constructor(private db: pg.Pool = pool) {}

  async readSnapshot(eventCode: string): Promise<ExportSnapshotRead> {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const { rows: [timeRow] } = await tx.query<{ snapshot_at: Date }>("SELECT now() AS snapshot_at");
      const { rows } = await tx.query<ExportDbRow>(
        `SELECT r.display_code, r.name, r.normalized_email, r.status
         FROM registrations r
         JOIN events e ON e.id = r.event_id
         WHERE e.public_code = $1
         ORDER BY r.id ASC`,
        [eventCode],
      );
      await tx.query("COMMIT");
      return {
        snapshotAt: timeRow.snapshot_at.toISOString(),
        records: rows.map((row) => ({
          displayCode: row.display_code,
          name: row.name,
          email: row.normalized_email,
          status: row.status,
        })),
      };
    } catch (error) {
      await tx.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      tx.release();
    }
  }
}

export const exportStore = new PostgresExportSnapshotStore();
export const exportLimiter = fixedWindowLimiter(30);
