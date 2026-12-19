import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createRegistration } from "../../src/application/registrations";
import { pool, store } from "../../src/infrastructure/postgres";
import { ownerLimiter } from "../../src/infrastructure/create-limiter";
import { POST as exchangePost, DELETE as logout } from "../../app/api/events/[eventCode]/owner-access/route";
import { GET } from "../../app/api/events/[eventCode]/registration/route";
import { POST as cancelPost } from "../../app/api/events/[eventCode]/registration/cancel/route";
import { POST as createPost } from "../../app/api/events/[eventCode]/registrations/route";

const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("Integration US-05 chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const context = (eventCode = "force-dev") => ({ params: Promise.resolve({ eventCode }) });
function request(method: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
  return new Request("http://127.0.0.1:3100/api/events/force-dev/registration/cancel", { method,
    headers: { Host: "127.0.0.1:3100", Origin: "http://127.0.0.1:3100", "Content-Type": "application/json", ...(token ? { Cookie: `force_owner=${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function owner(email = "ban@example.test", eventCode = "force-dev") {
  const secret = randomBytes(32).toString("hex");
  const receipt = await createRegistration(store, eventCode, { name: "Ban Thu", email, accessSecret: secret, requestKey: randomUUID() }, randomUUID());
  const response = await exchangePost(request("POST", { accessCode: `${receipt.registrationId}.${secret}` }), context(eventCode));
  const token = response.headers.get("set-cookie")?.match(/force_owner=([0-9a-f]{64})/)?.[1] ?? "";
  expect(token).toMatch(/^[0-9a-f]{64}$/);
  return { ...receipt, token, secret };
}
const cancel = (token: string | undefined, body: unknown, eventCode = "force-dev", headers: Record<string, string> = {}) => cancelPost(request("POST", body, token, headers), context(eventCode));
const counts = async () => Object.fromEntries(await Promise.all(["registrations", "audit_entries", "command_receipts"].map(async (table) => [table, (await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count])));
const row = async () => (await admin.query("SELECT status, version, checked_at FROM registrations ORDER BY id LIMIT 1")).rows[0];

beforeEach(async () => {
  vi.spyOn(ownerLimiter, "take").mockReturnValue(null);
  await admin.query("DROP TRIGGER IF EXISTS fail_cancel_audit ON audit_entries; DROP TRIGGER IF EXISTS fail_cancel_receipt ON command_receipts");
  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations=true");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other',name,description,starts_at,ends_at,timezone,location FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});
afterAll(async () => { vi.restoreAllMocks(); await admin.end(); await pool.end(); });

describe("US-05 hủy đăng ký qua PostgreSQL và API trực tiếp", () => {
  it("AC-05.1: registered → cancelled một lần, version+1, audit/receipt cùng giao dịch, hồ sơ không bị xóa", async () => {
    const me = await owner();
    const response = await cancel(me.token, { expectedVersion: 1, requestKey: randomUUID() });
    expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toBe("no-store, private");
    const json = await response.json();
    expect(json.data).toEqual({ registrationId: me.registrationId, status: "cancelled", version: 2 });
    expect(JSON.stringify(json)).not.toMatch(/Ban Thu|example\.test|[0-9a-f]{64}/);
    expect(await row()).toEqual({ status: "cancelled", version: 2, checked_at: null });
    expect(await counts()).toEqual({ registrations: "1", audit_entries: "2", command_receipts: "2" });
    const audit = (await admin.query("SELECT actor_id, action, previous_status, next_status, request_id FROM audit_entries WHERE action='cancel'")).rows[0];
    expect(audit).toEqual({ actor_id: `owner:${me.registrationId}`, action: "cancel", previous_status: "registered", next_status: "cancelled", request_id: json.requestId });
    expect((await admin.query("SELECT result FROM command_receipts WHERE command='cancel'")).rows[0].result).toEqual(json.data);
    const read = await (await GET(request("GET", undefined, me.token), context())).json();
    expect(read.data).toMatchObject({ status: "cancelled", version: 2, checkedAt: null }); expect(read.data).not.toHaveProperty("cancelledAt");
  });
  it("replay cùng key/version trả kết quả lượt gốc, không thêm audit/receipt hoặc version", async () => {
    const me = await owner(); const body = { expectedVersion: 1, requestKey: randomUUID() };
    const first = await (await cancel(me.token, body)).json();
    const again = await cancel(me.token, body);
    expect(again.status).toBe(200); expect((await again.json()).data).toEqual(first.data);
    expect(await row()).toMatchObject({ status: "cancelled", version: 2 });
    expect(await counts()).toEqual({ registrations: "1", audit_entries: "2", command_receipts: "2" });
  });
  it("cùng key khác expectedVersion là xung đột, không mutation", async () => {
    const me = await owner(); const requestKey = randomUUID();
    expect((await cancel(me.token, { expectedVersion: 1, requestKey })).status).toBe(200);
    const response = await cancel(me.token, { expectedVersion: 2, requestKey });
    expect(response.status).toBe(409); expect(await response.json()).toMatchObject({ code: "STATE_CONFLICT" });
    expect(await counts()).toEqual({ registrations: "1", audit_entries: "2", command_receipts: "2" });
  });
  it.each([
    ["đã hủy", "cancelled", 2, null],
    ["đã tham dự", "checked", 2, "now"],
  ])("AC-05.3: hồ sơ %s giữ nguyên trạng thái và trả STATE_CONFLICT", async (_label, status, version, checked) => {
    const me = await owner();
    await admin.query(`UPDATE registrations SET status=$1, version=$2, checked_at=${checked ? "clock_timestamp()" : "NULL"}`, [status, version]);
    const before = await row();
    const response = await cancel(me.token, { expectedVersion: version, requestKey: randomUUID() });
    expect(response.status).toBe(409);
    const json = await response.json(); expect(json.code).toBe("STATE_CONFLICT"); expect(json.message).toMatch(/đọc lại/);
    expect(await row()).toEqual(before);
    expect(await counts()).toEqual({ registrations: "1", audit_entries: "1", command_receipts: "1" });
  });
  it("AC-05.3: version cũ (máy khác đã đổi) bị từ chối dù trạng thái vẫn registered", async () => {
    const me = await owner();
    await admin.query("UPDATE registrations SET version=3");
    const response = await cancel(me.token, { expectedVersion: 1, requestKey: randomUUID() });
    expect(response.status).toBe(409);
    expect(await row()).toEqual({ status: "registered", version: 3, checked_at: null });
    expect((await cancel(me.token, { expectedVersion: 3, requestKey: randomUUID() })).status).toBe(200);
    expect(await row()).toMatchObject({ status: "cancelled", version: 4 });
  });
  it("BR-10: 10 lượt hủy cạnh tranh khác key chỉ một thắng; cùng key đồng thời trả cùng kết quả", async () => {
    const me = await owner();
    const results = await Promise.all(Array.from({ length: 10 }, () => cancel(me.token, { expectedVersion: 1, requestKey: randomUUID() })));
    expect(results.map((response) => response.status).sort()).toEqual([200, ...Array(9).fill(409)]);
    expect(await row()).toMatchObject({ status: "cancelled", version: 2 });
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action='cancel'")).rows[0].count).toBe("1");

    const other = await owner("hai@example.test"); const body = { expectedVersion: 1, requestKey: randomUUID() };
    const same = await Promise.all(Array.from({ length: 6 }, () => cancel(other.token, body)));
    expect(same.every((response) => response.status === 200)).toBe(true);
    // jsonb của receipt có thể đổi thứ tự khóa: so sánh giá trị, không so chuỗi.
    for (const data of await Promise.all(same.map(async (response) => (await response.json()).data))) expect(data).toEqual({ registrationId: other.registrationId, status: "cancelled", version: 2 });
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action='cancel' AND registration_id=$1", [other.registrationId])).rows[0].count).toBe("1");
  });
  it("lỗi ghi audit hoặc receipt rollback cả trạng thái hồ sơ", async () => {
    const me = await owner();
    await admin.query("CREATE OR REPLACE FUNCTION test_fail_cancel() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action = 'cancel' THEN RAISE EXCEPTION 'test'; END IF; RETURN NEW; END $$");
    await admin.query("CREATE OR REPLACE FUNCTION test_fail_cancel_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.command = 'cancel' THEN RAISE EXCEPTION 'test'; END IF; RETURN NEW; END $$");
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      for (const [trigger, table, fn] of [["fail_cancel_audit", "audit_entries", "test_fail_cancel"], ["fail_cancel_receipt", "command_receipts", "test_fail_cancel_receipt"]]) {
        await admin.query(`CREATE TRIGGER ${trigger} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
        const response = await cancel(me.token, { expectedVersion: 1, requestKey: randomUUID() });
        expect(response.status).toBe(503);
        expect(await row()).toEqual({ status: "registered", version: 1, checked_at: null });
        expect(await counts()).toEqual({ registrations: "1", audit_entries: "1", command_receipts: "1" });
        await admin.query(`DROP TRIGGER ${trigger} ON ${table}`);
      }
    } finally { errors.mockRestore(); }
  });
  it("BR-05: phiên thiếu/sai/thu hồi/sai event hoặc phiên của người khác không hủy được", async () => {
    const victim = await owner(); const stranger = await owner("khac@example.test");
    const outsider = await owner("ngoai@example.test", "force-other");
    const body = () => ({ expectedVersion: 1, requestKey: randomUUID() });
    expect((await cancel(undefined, body())).status).toBe(401);
    expect((await cancel("ab".repeat(32), body())).status).toBe(401);
    expect((await cancel(outsider.token, body())).status).toBe(401);
    expect((await cancel(victim.token, body(), "force-other")).status).toBe(401);
    // Phiên của người khác chỉ hủy được hồ sơ của chính phiên đó, không theo ID trong body.
    expect((await cancel(stranger.token, { ...body(), registrationId: victim.registrationId })).status).toBe(200);
    expect((await admin.query("SELECT status FROM registrations WHERE id=$1", [victim.registrationId])).rows[0].status).toBe("registered");
    await logout(request("DELETE", undefined, victim.token), context());
    expect((await cancel(victim.token, body())).status).toBe(401);
    await admin.query("UPDATE owner_sessions SET created_at = clock_timestamp() - interval '9 hours', expires_at = clock_timestamp() - interval '1 hour' WHERE registration_id=$1", [outsider.registrationId]);
    expect((await cancel(outsider.token, body(), "force-other")).status).toBe(401);
    expect((await admin.query("SELECT count(*) FROM registrations WHERE status='cancelled'")).rows[0].count).toBe("1");
  });
  it("chặn Origin lạ, thiếu Origin và body sai trước khi ghi", async () => {
    const me = await owner(); const body = { expectedVersion: 1, requestKey: randomUUID() };
    expect((await cancel(me.token, body, "force-dev", { Origin: "http://evil.example.test" })).status).toBe(403);
    const noOrigin = new Request("http://127.0.0.1:3100/api/events/force-dev/registration/cancel", { method: "POST", headers: { Host: "127.0.0.1:3100", "Content-Type": "application/json", Cookie: `force_owner=${me.token}` }, body: JSON.stringify(body) });
    expect((await cancelPost(noOrigin, context())).status).toBe(403);
    expect((await cancel(me.token, body, "force-dev", { "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
    for (const bad of [{}, { expectedVersion: "1", requestKey: body.requestKey }, { expectedVersion: 1, requestKey: "x" }]) expect((await cancel(me.token, bad)).status).toBe(422);
    expect((await cancel(me.token, body, "force-dev", { "Content-Type": "text/plain" })).status).toBe(422);
    expect(await row()).toEqual({ status: "registered", version: 1, checked_at: null });
  });
  it("hủy vẫn được khi sự kiện đã ngừng nhận đăng ký; đã hủy không tự đăng ký lại cùng email", async () => {
    const me = await owner();
    await admin.query("UPDATE events SET accepting_registrations=false WHERE public_code='force-dev'");
    expect((await cancel(me.token, { expectedVersion: 1, requestKey: randomUUID() })).status).toBe(200);
    await admin.query("UPDATE events SET accepting_registrations=true WHERE public_code='force-dev'");
    const again = await createPost(new Request("http://127.0.0.1:3100/api/events/force-dev/registrations", { method: "POST", headers: { Host: "127.0.0.1:3100", Origin: "http://127.0.0.1:3100", "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Ban Thu", email: "BAN@example.test", requestKey: randomUUID(), accessSecret: randomBytes(32).toString("hex") }) }), context());
    expect(again.status).toBe(409); expect((await again.json()).code).toBe("DUPLICATE_REGISTRATION");
    expect(await counts()).toEqual({ registrations: "1", audit_entries: "2", command_receipts: "2" });
  });
  it("log hủy không chứa PII, mã riêng hoặc token", async () => {
    const me = await owner();
    const logs = vi.spyOn(console, "info").mockImplementation(() => undefined);
    try {
      expect((await cancel(me.token, { expectedVersion: 1, requestKey: randomUUID() })).status).toBe(200);
      const log = JSON.stringify(logs.mock.calls);
      expect(log).toContain("cancel_registration");
      for (const forbidden of [me.secret, me.token, "Ban Thu", "ban@example.test"]) expect(log).not.toContain(forbidden);
    } finally { logs.mockRestore(); }
  });
  it("app role chỉ UPDATE status/version/checked_at của registrations, không đổi cột khác hoặc xóa", async () => {
    await owner();
    for (const sql of ["UPDATE registrations SET name='X'", "UPDATE registrations SET normalized_email='x@example.test'", "UPDATE registrations SET access_secret_hash=access_secret_hash",
      "UPDATE registrations SET created_at=created_at", "UPDATE registrations SET event_id=event_id", "DELETE FROM registrations", "DELETE FROM audit_entries", "DELETE FROM command_receipts", "UPDATE audit_entries SET action='cancel'", "UPDATE command_receipts SET result='{}'::jsonb"]) {
      await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
    }
  });
  it("migration004 nâng từ003 giữ nguyên hồ sơ/audit/receipt/phiên cũ và chỉ mở CHECK cho cancel", async () => {
    const tx = await admin.connect();
    try {
      await tx.query("BEGIN"); const schema = `cancel_migration_${randomUUID().replaceAll("-", "")}`;
      await tx.query(`CREATE SCHEMA ${schema}`); await tx.query(`SET LOCAL search_path TO ${schema}`);
      for (const file of ["001_event.sql", "002_registration.sql", "003_owner_session.sql"]) await tx.query(await readFile(`db/migrations/${file}`, "utf8"));
      await tx.query(await readFile("db/fixtures/event.sql", "utf8"));
      await tx.query("INSERT INTO registrations(event_id,name,normalized_email,access_secret_hash) SELECT id,'Cu Gia','old@example.test',$1 FROM events", ["ab".repeat(32)]);
      await tx.query("INSERT INTO audit_entries(event_id,registration_id,actor_id,action,next_status,request_id) SELECT event_id,id,'owner:1','create','registered',$1 FROM registrations", [randomUUID()]);
      await tx.query("INSERT INTO command_receipts(event_id,command,access_secret_hash,request_key,fingerprint,registration_id,result) SELECT event_id,'create',access_secret_hash,$1,$2,id,'{\"status\":\"registered\"}'::jsonb FROM registrations", [randomUUID(), "cd".repeat(32)]);
      await tx.query("INSERT INTO owner_sessions(token_hash, registration_id) SELECT $1, id FROM registrations", ["ef".repeat(32)]);
      const tables = ["registrations", "audit_entries", "command_receipts", "owner_sessions"];
      const before: unknown[][] = [];
      for (const table of tables) before.push((await tx.query(`SELECT row_to_json(t) AS row FROM ${table} t`)).rows);
      await tx.query("SAVEPOINT before_004");
      await expect(tx.query("INSERT INTO audit_entries(event_id,registration_id,actor_id,action,previous_status,next_status,request_id) SELECT event_id,id,'owner:1','cancel','registered','cancelled',$1 FROM registrations", [randomUUID()])).rejects.toMatchObject({ code: "23514" });
      await tx.query("ROLLBACK TO SAVEPOINT before_004");
      await tx.query(await readFile("db/migrations/004_cancel.sql", "utf8"));
      for (const [index, table] of tables.entries()) expect((await tx.query(`SELECT row_to_json(t) AS row FROM ${table} t`)).rows).toEqual(before[index]);
      await tx.query("INSERT INTO audit_entries(event_id,registration_id,actor_id,action,previous_status,next_status,request_id) SELECT event_id,id,'owner:1','cancel','registered','cancelled',$1 FROM registrations", [randomUUID()]);
      await tx.query("SAVEPOINT bad_action");
      await expect(tx.query("INSERT INTO audit_entries(event_id,registration_id,actor_id,action,next_status,request_id) SELECT event_id,id,'owner:1','delete','registered',$1 FROM registrations", [randomUUID()])).rejects.toMatchObject({ code: "23514" });
      await tx.query("ROLLBACK TO SAVEPOINT bad_action");
      await expect(tx.query("INSERT INTO command_receipts(event_id,command,access_secret_hash,request_key,fingerprint,registration_id,result) SELECT event_id,'delete',access_secret_hash,$1,$2,id,'{}'::jsonb FROM registrations", [randomUUID(), "cd".repeat(32)])).rejects.toMatchObject({ code: "23514" });
    } finally { await tx.query("ROLLBACK"); tx.release(); }
  });
});
