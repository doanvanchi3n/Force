import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { guardTestDatabase } from "./db-config.mjs";

guardTestDatabase();
if (!process.env.MIGRATION_DATABASE_URL || !process.env.APP_DB_PASSWORD) throw new Error("Thiếu cấu hình migration.");
const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await db.connect();
try {
  await db.query("SELECT pg_advisory_lock(87124001)");
  await db.query("CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const files = (await readdir(new URL("../db/migrations/", import.meta.url))).filter((file) => file.endsWith(".sql")).sort();
  for (const file of files) {
    if ((await db.query("SELECT 1 FROM schema_migrations WHERE version = $1", [file])).rowCount) continue;
    await db.query("BEGIN");
    try {
      await db.query(await readFile(new URL(`../db/migrations/${file}`, import.meta.url), "utf8"));
      await db.query("INSERT INTO schema_migrations(version) VALUES ($1)", [file]);
      await db.query("COMMIT");
      console.log(`Đã áp dụng ${file}`);
    } catch (error) { await db.query("ROLLBACK"); throw error; }
  }
  if (!(await db.query("SELECT 1 FROM pg_roles WHERE rolname = 'force_app'")).rowCount) await db.query("CREATE ROLE force_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT");
  // PostgreSQL không hỗ trợ bind parameter cho ALTER ROLE; quote literal bằng server.
  const { rows: [quoted] } = await db.query("SELECT quote_literal($1) AS password", [process.env.APP_DB_PASSWORD]);
  await db.query(`ALTER ROLE force_app PASSWORD ${quoted.password}`);
  await db.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
  await db.query("GRANT USAGE ON SCHEMA public TO force_app");
  await db.query("GRANT SELECT ON events, registrations, command_receipts TO force_app");
  await db.query("GRANT INSERT ON registrations, audit_entries, command_receipts TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE registrations_id_seq, audit_entries_id_seq, command_receipts_id_seq TO force_app");
  // D-14: Ban tổ chức tạo sự kiện qua app; app chỉ thêm, không sửa/xóa sự kiện hay đổi cờ nhận đăng ký sau khi tạo.
  await db.query("GRANT INSERT (public_code, name, description, starts_at, ends_at, timezone, location, accepting_registrations) ON events TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE events_id_seq TO force_app");
  await db.query("REVOKE INSERT ON owner_sessions FROM force_app");
  await db.query("GRANT SELECT ON owner_sessions TO force_app");
  await db.query("GRANT INSERT (token_hash, registration_id) ON owner_sessions TO force_app");
  await db.query("GRANT UPDATE (revoked_at) ON owner_sessions TO force_app");
  // BTC: quản trị thêm/sửa người dùng và phân công qua app; app không xóa người dùng, không đổi email/hạn phiên/mã.
  await db.query("REVOKE ALL ON btc_principals, event_memberships, btc_login_codes, btc_sessions FROM force_app");
  await db.query("GRANT SELECT (id, email, display_name, role, created_at, disabled_at) ON btc_principals TO force_app");
  await db.query("GRANT INSERT (email, display_name, role) ON btc_principals TO force_app");
  await db.query("GRANT UPDATE (display_name, role, disabled_at) ON btc_principals TO force_app");
  await db.query("GRANT SELECT, DELETE ON event_memberships TO force_app");
  await db.query("GRANT INSERT (principal_id, event_id, permissions) ON event_memberships TO force_app");
  await db.query("GRANT UPDATE (permissions) ON event_memberships TO force_app");
  await db.query("GRANT SELECT ON btc_login_codes, btc_sessions TO force_app");
  await db.query("GRANT INSERT (principal_id, code_hash) ON btc_login_codes TO force_app");
  await db.query("GRANT UPDATE (attempts, consumed_at) ON btc_login_codes TO force_app");
  await db.query("GRANT INSERT (token_hash, principal_id) ON btc_sessions TO force_app");
  await db.query("GRANT UPDATE (revoked_at) ON btc_sessions TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE btc_principals_id_seq, btc_login_codes_id_seq TO force_app");
  // US-05/08: chỉ đổi trạng thái, phiên bản và thời điểm tham dự; không UPDATE cột khác hoặc DELETE hồ sơ.
  await db.query("REVOKE UPDATE ON registrations FROM force_app");
  await db.query("GRANT UPDATE (status, version, checked_at) ON registrations TO force_app");
  console.log("Migration và quyền app role đã sẵn sàng.");
} finally { await db.end(); }
