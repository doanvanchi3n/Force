import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { guardTestDatabase } from "./db-config.mjs";

guardTestDatabase();
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình MIGRATION_DATABASE_URL.");
const skipAppRole = process.env.SKIP_APP_ROLE === "true";
if (!skipAppRole && !process.env.APP_DB_PASSWORD) throw new Error("Thiếu cấu hình APP_DB_PASSWORD.");
const needsSsl =
  process.env.DATABASE_SSL === "true" ||
  /supabase\.(co|com)|neon\.tech|sslmode=require/i.test(process.env.MIGRATION_DATABASE_URL);
const db = new pg.Client({
  connectionString: process.env.MIGRATION_DATABASE_URL,
  ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});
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
  if (skipAppRole) {
    console.log("Migration hoàn tất (SKIP_APP_ROLE=true — dùng role managed của cloud DB).");
  } else {
  if (!(await db.query("SELECT 1 FROM pg_roles WHERE rolname = 'force_app'")).rowCount) await db.query("CREATE ROLE force_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT");
  // PostgreSQL không hỗ trợ bind parameter cho ALTER ROLE; quote literal bằng server.
  const { rows: [quoted] } = await db.query("SELECT quote_literal($1) AS password", [process.env.APP_DB_PASSWORD]);
  await db.query(`ALTER ROLE force_app PASSWORD ${quoted.password}`);
  await db.query("REVOKE ALL ON SCHEMA public FROM PUBLIC");
  await db.query("GRANT USAGE ON SCHEMA public TO force_app");
  await db.query("GRANT SELECT ON events, registrations, command_receipts, clubs, club_followers, club_memberships, user_sessions, event_feedbacks, system_audit_logs, event_favorites, event_discussions, event_reports, notifications, event_categories TO force_app");
  await db.query("GRANT INSERT ON registrations, audit_entries, command_receipts, club_followers, event_feedbacks, system_audit_logs, event_favorites, event_discussions, event_reports, notifications TO force_app");
  await db.query("GRANT DELETE ON club_followers, event_favorites, events TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE registrations_id_seq, audit_entries_id_seq, command_receipts_id_seq, clubs_id_seq, event_feedbacks_id_seq, system_audit_logs_id_seq, event_discussions_id_seq, event_reports_id_seq, notifications_id_seq, event_categories_id_seq TO force_app");

  // CLB & phân công CLB
  await db.query("GRANT INSERT (slug, name, short_name, tagline, description, category, cover_tone, logo_url, cover_image_url, contact_email, status, verified, created_by) ON clubs TO force_app");
  await db.query("GRANT UPDATE (name, short_name, tagline, description, category, cover_tone, logo_url, cover_image_url, contact_email, status, verified, review_note, reviewed_by, reviewed_at) ON clubs TO force_app");
  await db.query("GRANT INSERT, UPDATE, DELETE ON club_memberships TO force_app");

  // Sự kiện (Mảng 1/2/4 + Admin duyệt sự kiện + EMS mở rộng)
  await db.query(`GRANT INSERT (
    public_code, club_id, created_by, name, summary, description, category, format, cover_tone,
    starts_at, ends_at, timezone, location, address, online_url, capacity, registration_deadline,
    accepting_registrations, published, cancelled, approval_status, approval_note, approved_by, approved_at,
    audience, organizer_name, contact_name, contact_email, contact_phone,
    tags, guests, agenda, custom_questions, require_approval, waitlist_enabled, team_mode, team_min, team_max, sessions,
    visibility, featured, hidden_by_admin, materials, certificate_enabled, recurrence_rule, share_clicks,
    policy_title, policy_content, competition_config
  ) ON events TO force_app`);
  await db.query(`GRANT UPDATE (
    club_id, name, summary, description, category, format, cover_tone,
    starts_at, ends_at, location, address, online_url, capacity, registration_deadline,
    accepting_registrations, published, cancelled, approval_status, approval_note, approved_by, approved_at,
    audience, organizer_name, contact_name, contact_email, contact_phone,
    tags, guests, agenda, custom_questions, require_approval, waitlist_enabled, team_mode, team_min, team_max, sessions,
    visibility, featured, hidden_by_admin, materials, certificate_enabled, recurrence_rule, share_clicks,
    policy_title, policy_content, competition_config
  ) ON events TO force_app`);
  await db.query("GRANT USAGE ON SEQUENCE events_id_seq TO force_app");

  // Phiên chủ hồ sơ & phiên người dùng
  await db.query("REVOKE INSERT ON owner_sessions FROM force_app");
  await db.query("GRANT SELECT ON owner_sessions TO force_app");
  await db.query("GRANT INSERT (token_hash, registration_id) ON owner_sessions TO force_app");
  await db.query("GRANT UPDATE (revoked_at) ON owner_sessions TO force_app");
  await db.query("GRANT INSERT (token_hash, principal_id) ON user_sessions TO force_app");
  await db.query("GRANT UPDATE (revoked_at) ON user_sessions TO force_app");

  // Tài khoản & phân quyền 3 Actor
  await db.query("REVOKE ALL ON btc_principals, event_memberships, btc_login_codes, btc_sessions FROM force_app");
  await db.query("GRANT SELECT (id, email, display_name, role, phone, student_id, faculty, password_hash, privacy_hide_email, interests, created_at, disabled_at) ON btc_principals TO force_app");
  await db.query("GRANT INSERT (email, display_name, role, phone, student_id, faculty, password_hash, privacy_hide_email, interests) ON btc_principals TO force_app");
  await db.query("GRANT UPDATE (display_name, role, phone, student_id, faculty, password_hash, privacy_hide_email, interests, disabled_at) ON btc_principals TO force_app");
  await db.query("GRANT SELECT, DELETE ON event_memberships TO force_app");
  await db.query("GRANT INSERT (principal_id, event_id, permissions) ON event_memberships TO force_app");
  await db.query("GRANT UPDATE (permissions) ON event_memberships TO force_app");
  await db.query("GRANT SELECT ON btc_login_codes, btc_sessions TO force_app");
  await db.query("GRANT INSERT (principal_id, code_hash) ON btc_login_codes TO force_app");
  await db.query("GRANT UPDATE (attempts, consumed_at) ON btc_login_codes TO force_app");
  await db.query("GRANT INSERT (token_hash, principal_id) ON btc_sessions TO force_app");
  await db.query("GRANT UPDATE (revoked_at) ON btc_sessions TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE btc_principals_id_seq, btc_login_codes_id_seq TO force_app");

  // Registrations, Feedback & EMS tables
  await db.query(`GRANT UPDATE (
    status, version, checked_at, checked_out_at, session_checkins,
    waitlist_position, reviewed_by, reviewed_at, review_note, user_id, certificate_code,
    ticket_email_status, ticket_email_sent_at, ticket_email_error, ticket_email_attempts, ticket_email_provider_id
  ) ON registrations TO force_app`);
  await db.query("GRANT UPDATE (rating, comment, hidden) ON event_feedbacks TO force_app");
  await db.query("GRANT UPDATE (answer, answered_by, answered_at, hidden) ON event_discussions TO force_app");
  await db.query("GRANT UPDATE (status, resolution_note, resolved_by, resolved_at) ON event_reports TO force_app");
  await db.query("GRANT UPDATE (read_at) ON notifications TO force_app");
  await db.query("GRANT SELECT, INSERT, UPDATE, DELETE ON event_materials TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE event_materials_id_seq TO force_app");
  await db.query("GRANT SELECT, INSERT, UPDATE, DELETE ON competition_submissions, competition_evaluations, competition_results TO force_app");
  await db.query("GRANT USAGE ON SEQUENCE competition_submissions_id_seq, competition_evaluations_id_seq, competition_results_id_seq TO force_app");
  await db.query("GRANT INSERT (slug, name, icon, active, sort_order) ON event_categories TO force_app");
  await db.query("GRANT UPDATE (name, icon, active, sort_order) ON event_categories TO force_app");
  console.log("Migration và quyền app role đã sẵn sàng.");
  }
} finally { await db.end(); }
