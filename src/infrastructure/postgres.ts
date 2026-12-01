import pg from "pg";
import type { EventDto, RegistrationReceipt } from "../contracts/registration";
import type { CreateCommand, RegistrationStore } from "../application/registrations";
import { AppError } from "../domain/registration";

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis: 3_000, statement_timeout: 5_000, idleTimeoutMillis: 10_000 });
pool.on("error", () => console.error(JSON.stringify({ action: "db_pool", code: "TEMPORARY_FAILURE" })));
function eventDto(row: Record<string, unknown>): EventDto {
  return { id: String(row.id), publicCode: String(row.public_code), name: String(row.name), description: String(row.description),
    startsAt: (row.starts_at as Date).toISOString(), endsAt: (row.ends_at as Date).toISOString(), timezone: String(row.timezone),
    location: String(row.location), acceptingRegistrations: Boolean(row.accepting_registrations) };
}
export class PostgresRegistrationStore implements RegistrationStore {
  constructor(private db: pg.Pool = pool) {}
  async getEvent(code: string) {
    const { rows } = await this.db.query("SELECT id, public_code, name, description, starts_at, ends_at, timezone, location, accepting_registrations FROM events WHERE public_code = $1", [code]);
    return rows[0] ? eventDto(rows[0]) : null;
  }
  async create(code: string, command: CreateCommand, makeFingerprint: (eventId: string) => string): Promise<RegistrationReceipt> {
    const tx = await this.db.connect();
    try {
      await tx.query("BEGIN");
      // Cùng scope/key chờ lượt đầu commit rồi đọc receipt tại snapshot READ COMMITTED mới.
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [JSON.stringify([code, "create", command.accessSecretHash, command.requestKey])]);
      const { rows: [event] } = await tx.query("SELECT id FROM events WHERE public_code = $1", [code]);
      if (!event) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const fingerprint = makeFingerprint(String(event.id));
      const { rows: [receipt] } = await tx.query("SELECT fingerprint, result FROM command_receipts WHERE event_id = $1 AND command = 'create' AND access_secret_hash = $2 AND request_key = $3", [event.id, command.accessSecretHash, command.requestKey]);
      if (receipt) {
        if (receipt.fingerprint !== fingerprint) throw new AppError("STATE_CONFLICT", 409, "Lượt gửi đã có nội dung khác. Hãy đối soát lượt đang giữ.");
        await tx.query("COMMIT");
        return receipt.result as RegistrationReceipt;
      }
      const { rows: [registration] } = await tx.query("INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash) SELECT id, $2, $3, $4 FROM events WHERE id = $1 AND accepting_registrations ON CONFLICT (event_id, normalized_email) DO NOTHING RETURNING id, display_code, created_at", [event.id, command.name, command.email, command.accessSecretHash]);
      if (!registration) {
        const { rows: [currentEvent] } = await tx.query("SELECT accepting_registrations FROM events WHERE id = $1", [event.id]);
        if (!currentEvent) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
        if (!currentEvent.accepting_registrations) throw new AppError("REGISTRATION_CLOSED", 409, "Sự kiện đã ngừng nhận đăng ký. Hãy quay lại thông tin sự kiện.");
        throw new AppError("DUPLICATE_REGISTRATION", 409, "Không thể tạo đăng ký mới với thông tin này. Hãy kiểm tra lại hoặc liên hệ người phụ trách bản thử.");
      }
      const result: RegistrationReceipt = { registrationId: String(registration.id), displayCode: registration.display_code, status: "registered", version: 1, createdAt: registration.created_at.toISOString() };
      await tx.query("INSERT INTO audit_entries(event_id, registration_id, actor_id, action, previous_status, next_status, request_id) VALUES ($1, $2, $3, 'create', NULL, 'registered', $4)", [event.id, registration.id, `owner:${registration.id}`, command.requestId]);
      await tx.query("INSERT INTO command_receipts(event_id, command, access_secret_hash, request_key, fingerprint, registration_id, result) VALUES ($1, 'create', $2, $3, $4, $5, $6::jsonb)", [event.id, command.accessSecretHash, command.requestKey, fingerprint, registration.id, JSON.stringify(result)]);
      await tx.query("COMMIT");
      return result;
    } catch (error) { await tx.query("ROLLBACK"); throw error; }
    finally { tx.release(); }
  }
}
export const store = new PostgresRegistrationStore();
