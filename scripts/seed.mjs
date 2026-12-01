import pg from "pg";
import { readFile } from "node:fs/promises";
import { guardTestDatabase } from "./db-config.mjs";
guardTestDatabase();
if (!process.env.MIGRATION_DATABASE_URL) throw new Error("Thiếu cấu hình seed.");
const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await db.connect();
try {
  await db.query(await readFile(new URL("../db/fixtures/event.sql", import.meta.url), "utf8"));
  console.log("Đã nạp sự kiện hư cấu force-dev; không ghi đè cấu hình đang có.");
} finally { await db.end(); }
