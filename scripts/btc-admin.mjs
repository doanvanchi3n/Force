import pg from "pg";
import { parseArgs } from "node:util";
import { guardTestDatabase } from "./db-config.mjs";

// Khởi tạo quản trị BTC đầu tiên (D-12). Sau đó quản trị thêm người dùng trong app tại /btc/users.
guardTestDatabase();
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình DB admin.");
const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" }, test: { type: "boolean", default: false } } });
const email = values.email?.trim().toLowerCase() ?? "";
const name = values.name?.trim().replace(/\s+/gu, " ") ?? "";
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Cần --email hợp lệ.");
if ([...name].length < 2 || [...name].length > 80) throw new Error("Cần --name từ 2 đến 80 ký tự.");
const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await db.connect();
try {
  const { rows: [row] } = await db.query(`INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, 'admin')
    ON CONFLICT (email) DO UPDATE SET role = 'admin', disabled_at = NULL RETURNING id`, [email, name]);
  console.log(`Quản trị BTC #${row.id}: ${email}. Đăng nhập tại /btc/login bằng email này, mã OTP gửi qua mail.`);
} finally { await db.end(); }
