import pg from "pg";
import { randomBytes, scryptSync } from "node:crypto";
import { parseArgs } from "node:util";
import { guardTestDatabase } from "./db-config.mjs";

// Khởi tạo quản trị BTC/Admin đầu tiên (D-12 / mật khẩu scrypt). Sau đó quản trị thêm người dùng trong app tại /btc/users.
guardTestDatabase();
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình DB admin.");
const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    password: { type: "string" },
    test: { type: "boolean", default: false },
  },
});
const email = values.email?.trim().toLowerCase() ?? "";
const name = values.name?.trim().replace(/\s+/gu, " ") ?? "";
const password = values.password;
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error("Cần --email hợp lệ.");
if ([...name].length < 2 || [...name].length > 80) throw new Error("Cần --name từ 2 đến 80 ký tự.");
if (password !== undefined && (password.length < 6 || password.length > 128 || password.includes("\0"))) {
  throw new Error("Cần --password từ 6 đến 128 ký tự.");
}
const passwordHash =
  password !== undefined
    ? (() => {
        const salt = randomBytes(16).toString("hex");
        const hash = scryptSync(password, salt, 64).toString("hex");
        return `scrypt$${salt}$${hash}`;
      })()
    : null;
const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await db.connect();
try {
  const { rows: [row] } = passwordHash
    ? await db.query(
        `INSERT INTO btc_principals(email, display_name, role, password_hash) VALUES ($1, $2, 'admin', $3)
         ON CONFLICT (email) DO UPDATE SET role = 'admin', disabled_at = NULL, password_hash = EXCLUDED.password_hash RETURNING id`,
        [email, name, passwordHash],
      )
    : await db.query(
        `INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, 'admin')
         ON CONFLICT (email) DO UPDATE SET role = 'admin', disabled_at = NULL RETURNING id`,
        [email, name],
      );
  console.log(
    passwordHash
      ? `Quản trị Admin #${row.id}: ${email}. Đăng nhập tại /login bằng email và mật khẩu vừa đặt.`
      : `Quản trị BTC #${row.id}: ${email}. Đăng nhập tại /btc/login bằng email này (OTP) hoặc đặt mật khẩu tại /login.`,
  );
} finally { await db.end(); }
