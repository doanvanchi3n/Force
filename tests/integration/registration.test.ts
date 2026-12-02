import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createRegistration, getEvent } from "../../src/application/registrations";
import { pool, PostgresRegistrationStore, store } from "../../src/infrastructure/postgres";
import { handle } from "../../src/infrastructure/http";
import { GET } from "../../app/api/events/[eventCode]/route";
import { POST } from "../../app/api/events/[eventCode]/registrations/route";
import { createLimiter } from "../../src/infrastructure/create-limiter";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("Integration chỉ được phép chạy khi cả app/admin cùng trỏ DB _test.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const context = { params: Promise.resolve({ eventCode: "force-dev" }) };
function input(email = "ban@example.test") { return { name: "Người thử", email, requestKey: randomUUID(), accessSecret: randomBytes(32).toString("hex") }; }
async function create(value = input(), code = "force-dev") { return createRegistration(store, code, value, randomUUID()); }
function post(value: unknown, headers = {}) { return POST(new Request("http://localhost/api/events/force-dev/registrations", { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(value) }), context); }
beforeEach(async () => {
  await admin.query("DROP TRIGGER IF EXISTS fail_audit ON audit_entries; DROP TRIGGER IF EXISTS fail_receipt ON command_receipts");
  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
});
afterAll(async () => { await admin.end(); await pool.end(); });

describe("PostgreSQL transaction / BR-01/03/10", () => {
  it("AC-01.1 event đủ múi giờ; API thiếu event trả404", async () => {
    const event = await getEvent(store, "force-dev");
    expect(event.timezone).toBe("Asia/Ho_Chi_Minh");
    expect(event).toMatchObject({ id: expect.any(String), name: expect.any(String), description: expect.any(String), location: expect.any(String), startsAt: expect.stringMatching(/Z$/), endsAt: expect.stringMatching(/Z$/) });
    expect(Object.keys(event)).not.toContain("registrations");
    const response = await GET(new Request("http://localhost/api/events/missing"), { params: Promise.resolve({ eventCode: "missing" }) });
    expect(response.status).toBe(404);
  });
  it("AC-01.2 server chặn trực tiếp khi đóng", async () => {
    await admin.query("UPDATE events SET accepting_registrations = false WHERE public_code = 'force-dev'");
    const response = await post(input());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "REGISTRATION_CLOSED" });
    expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("0");
  });
  it("AC-02.1 API validate và không ghi hồ sơ lỗi", async () => {
    const response = await post({ ...input(), name: " ", email: "sai" });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "VALIDATION", fieldErrors: { name: expect.any(String), email: expect.any(String) }, requestId: expect.any(String) });
    expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("0");
  });
  it.each(["name", "email"] as const)("API NUL tại %s trả422 trước DB và không ghi ba bảng", async (field) => {
    const response = await post({ ...input(), [field]: field === "name" ? "An\0B" : "a\0@example.test" });
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "VALIDATION", fieldErrors: { [field]: expect.any(String) } });
    for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("0");
  });
  it("raw JSON chưa hoàn chỉnh trả422/VALIDATION, không ghi ba bảng", async () => {
    const response = await POST(new Request("http://localhost/api/events/force-dev/registrations", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"name":' }), context);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "VALIDATION" });
    for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("0");
  });
  it("đóng nhận commit sau SELECT event và trước INSERT chặn create nguyên tử", async () => {
    const client = await pool.connect();
    let closed = false;
    const tx = new Proxy(client, { get(target, property) {
      if (property === "query") return async (sql: string, values?: unknown[]) => {
        const result = await target.query(sql, values);
        if (!closed && sql.includes("FROM events WHERE public_code")) {
          await admin.query("UPDATE events SET accepting_registrations=false WHERE public_code='force-dev'");
          closed = true;
        }
        return result;
      };
      const value = Reflect.get(target, property);
      return typeof value === "function" ? value.bind(target) : value;
    } });
    const gatedPool = { connect: async () => tx } as pg.Pool;
    await expect(createRegistration(new PostgresRegistrationStore(gatedPool), "force-dev", input(), randomUUID())).rejects.toMatchObject({ code: "REGISTRATION_CLOSED" });
    expect(closed).toBe(true);
    for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("0");
  });
  it("AC-02.2 registered/version1/null checkedAt, 1 audit/receipt, không plaintext", async () => {
    const value = input();
    const result = await create(value);
    expect(result).toMatchObject({ registrationId: "1", displayCode: "FORCE-001", status: "registered", version: 1 });
    const row = (await admin.query("SELECT * FROM registrations")).rows[0];
    expect(row).toMatchObject({ status: "registered", version: 1, checked_at: null, normalized_email: "ban@example.test" });
    expect(row.access_secret_hash).not.toBe(value.accessSecret);
    const audits = (await admin.query("SELECT * FROM audit_entries")).rows;
    const receipts = (await admin.query("SELECT * FROM command_receipts")).rows;
    expect(audits).toHaveLength(1); expect(receipts).toHaveLength(1);
    expect(audits[0]).toMatchObject({ action: "create", previous_status: null, next_status: "registered" });
    expect(JSON.stringify([row, audits, receipts, result])).not.toContain(value.accessSecret);
  });
  it("AC-02.3 12 request cùng email chuẩn hóa chỉ một thắng; duplicate an toàn", async () => {
    const outcomes = await Promise.all(Array.from({ length: 12 }, (_, index) => post(input(index % 2 ? " BAN@EXAMPLE.TEST " : "ban@example.test"))));
    expect(outcomes.filter((response) => response.status === 201)).toHaveLength(1);
    const duplicates = outcomes.filter((response) => response.status === 409);
    expect(duplicates).toHaveLength(11);
    for (const response of duplicates) {
      const body = await response.json();
      expect(body).toMatchObject({ code: "DUPLICATE_REGISTRATION" });
      expect(Object.keys(body).sort()).toEqual(["code", "message", "requestId"]);
      expect(JSON.stringify(body)).not.toMatch(/FORCE-|Người thử|ban@example/);
    }
    expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("1");
  });
  it("cancelled vẫn unique; email giống ở event khác hợp lệ", async () => {
    await create();
    await admin.query("UPDATE registrations SET status = 'cancelled'");
    await expect(create()).rejects.toMatchObject({ code: "DUPLICATE_REGISTRATION" });
    await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,location,accepting_registrations) SELECT 'other','Event khác',description,starts_at,ends_at,location,true FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
    await expect(create(input(), "other")).resolves.toMatchObject({ status: "registered" });
  });
  it("AC-02.4 10 retry cạnh tranh cùng scope/key trả một receipt, kể cả sau đóng", async () => {
    const value = input();
    const results = await Promise.all(Array.from({ length: 10 }, () => create(value)));
    for (const result of results) expect(result).toEqual(results[0]);
    await admin.query("UPDATE events SET accepting_registrations = false WHERE public_code = 'force-dev'");
    expect(await create(value)).toEqual(results[0]);
    expect((await admin.query("SELECT count(*) FROM audit_entries")).rows[0].count).toBe("1");
    expect((await admin.query("SELECT count(*) FROM command_receipts")).rows[0].count).toBe("1");
  });
  it("cùng key khác payload409; secret/key khác không lấy receipt cũ", async () => {
    const value = input();
    await create(value);
    await expect(create({ ...value, name: "Tên khác" })).rejects.toMatchObject({ code: "STATE_CONFLICT" });
    await expect(create({ ...value, accessSecret: randomBytes(32).toString("hex") })).rejects.toMatchObject({ code: "DUPLICATE_REGISTRATION" });
    await expect(create({ ...value, requestKey: randomUUID() })).rejects.toMatchObject({ code: "DUPLICATE_REGISTRATION" });
  });
  it.each(["audit_entries", "command_receipts"])("lỗi ghi %s rollback toàn bộ", async (table) => {
    await admin.query("CREATE OR REPLACE FUNCTION test_fail_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test write failure'; END $$");
    const trigger = table === "audit_entries" ? "fail_audit" : "fail_receipt";
    await admin.query(`CREATE TRIGGER ${trigger} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION test_fail_write()`);
    const response = await post(input());
    expect(response.status).toBe(503);
    for (const target of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${target}`)).rows[0].count).toBe("0");
    await admin.query(`DROP TRIGGER ${trigger} ON ${table}`);
  });
  it("role app không thể đổi event, xóa hồ sơ/audit hoặc DDL", async () => {
    for (const sql of ["UPDATE events SET accepting_registrations = false", "DELETE FROM registrations", "DELETE FROM audit_entries", "CREATE TABLE forbidden_table (id int)"]) await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
  });
  it("GET503 DB unavailable an toàn; không dựng fixture thay thế", async () => {
    const brokenPool = new pg.Pool({ connectionString: "postgresql://invalid:invalid@127.0.0.1:1/missing", connectionTimeoutMillis: 100 });
    const response = await handle(() => getEvent(new PostgresRegistrationStore(brokenPool), "force-dev"));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "TEMPORARY_FAILURE" });
    await brokenPool.end();
  });
  it("transport chặn cross-origin, JSON sai/oversized, cache private", async () => {
    expect((await post(input(), { Origin: "https://other.test" })).status).toBe(403);
    expect((await post({ ...input(), name: "x".repeat(9_000) })).status).toBe(422);
    const response = await post(input());
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(JSON.stringify(await response.json())).not.toMatch(/accessSecret|access_secret/);
  });
  it("origin browser so với HTTP Host thật khi URL nội bộ Next khác hostname", async () => {
    const response = await post(input(), { Origin: "http://127.0.0.1:3100", Host: "127.0.0.1:3100" });
    expect(response.status).toBe(201);
  });
  it("429 có Retry-After an toàn và không ghi hồ sơ", async () => {
    const blocked = vi.spyOn(createLimiter, "take").mockReturnValue(37);
    try {
      const response = await post(input());
      expect(response.status).toBe(429);
      expect(response.headers.get("retry-after")).toBe("37");
      expect(await response.json()).toMatchObject({ code: "RATE_LIMITED" });
      expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("0");
    } finally { blocked.mockRestore(); }
  });
  it("create và replay đều log metadata kỹ thuật nối registrationId, không log PII/command", async () => {
    const logs = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      const value = input();
      const first = await (await post(value)).json();
      const replay = await (await post(value)).json();
      expect(logs).toHaveBeenCalledTimes(2);
      const metadata = logs.mock.calls.map(([line]) => JSON.parse(String(line)));
      expect(metadata).toEqual([first, replay].map((body) => ({ requestId: body.requestId, action: "create_registration", result: "success", registrationId: first.data.registrationId })));
      const text = JSON.stringify(metadata);
      for (const forbidden of [value.name, value.email, value.accessSecret, value.requestKey, "payload", "accessSecret"]) expect(text).not.toContain(forbidden);
    } finally { logs.mockRestore(); }
  });
});
