export function guardTestDatabase() {
  if (!process.argv.includes("--test") && process.env.TEST_DATABASE !== "true") return;
  try {
    const app = new URL(process.env.DATABASE_URL);
    const admin = new URL(process.env.MIGRATION_DATABASE_URL);
    if (process.env.TEST_DATABASE === "true" && [app, admin].every((url) => ["postgres:", "postgresql:"].includes(url.protocol)) && admin.pathname.endsWith("_test") && app.host === admin.host && app.pathname === admin.pathname) return;
  } catch { /* Cấu hình URL sai cũng phải dừng trước kết nối. */ }
  throw new Error("DB test không hợp lệ: cần TEST_DATABASE=true và app/admin cùng trỏ DB _test.");
}
