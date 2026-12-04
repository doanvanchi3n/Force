import pg from "pg";
import { createHash, randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { guardTestDatabase } from "./db-config.mjs";

// Cấp mã BTC hư cấu cho core dev (D-09). Mã chỉ in một lần; DB chỉ giữ SHA-256.
guardTestDatabase();
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình DB admin.");
const { values } = parseArgs({ options: {
  name: { type: "string", default: "BTC hư cấu" },
  role: { type: "string", default: "member" },
  events: { type: "string", default: process.env.EVENT_PUBLIC_CODE ?? "force-dev" },
  permissions: { type: "string", default: "read" },
  test: { type: "boolean", default: false },
} });
if (!["admin", "member"].includes(values.role)) throw new Error("Vai trò chỉ gồm admin hoặc member.");
const admin = values.role === "admin";
const allowed = ["read", "check_in", "undo_check_in", "report", "export"];
const permissions = [...new Set(["read", ...values.permissions.split(",").map((item) => item.trim()).filter(Boolean)])];
if (permissions.some((item) => !allowed.includes(item))) throw new Error(`Quyền chỉ gồm: ${allowed.join(", ")}`);
const events = admin ? [] : [...new Set(values.events.split(",").map((item) => item.trim()).filter(Boolean))];
const secret = randomBytes(32).toString("hex");
const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await db.connect();
try {
  await db.query("BEGIN");
  const { rows: [principal] } = await db.query("INSERT INTO btc_principals(display_name, role, access_secret_hash) VALUES ($1, $2, $3) RETURNING id",
    [values.name.trim(), values.role, createHash("sha256").update(secret).digest("hex")]);
  for (const code of events) {
    const { rowCount } = await db.query(`INSERT INTO event_memberships(principal_id, event_id, permissions)
      SELECT $1, id, $3::text[] FROM events WHERE public_code = $2`, [principal.id, code, permissions]);
    if (!rowCount) throw new Error(`Không có sự kiện ${code}.`);
  }
  await db.query("COMMIT");
  console.log(admin ? `Đã cấp quản trị BTC #${principal.id}: thấy mọi sự kiện với đủ quyền.` : `Đã cấp thành viên BTC #${principal.id} cho ${events.join(", ")} với quyền ${permissions.join(", ")}.`);
  console.log(`Mã truy cập BTC (chỉ hiện một lần, không commit/chia sẻ công khai): ${principal.id}.${secret}`);
} catch (error) { await db.query("ROLLBACK"); throw error; }
finally { await db.end(); }
