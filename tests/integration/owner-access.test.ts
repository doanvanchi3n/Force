import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createRegistration } from "../../src/application/registrations";
import { hashToken } from "../../src/application/owner-access";
import { pool, store } from "../../src/infrastructure/postgres";
import { ownerLimiter } from "../../src/infrastructure/create-limiter";
import { POST, DELETE } from "../../app/api/events/[eventCode]/owner-access/route";
import { GET } from "../../app/api/events/[eventCode]/registration/route";

const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("Integration owner chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const context = (eventCode = "force-dev") => ({ params: Promise.resolve({ eventCode }) });
function request(method = "GET", body?: unknown, token?: string, headers: Record<string, string> = {}) {
  return new Request("http://127.0.0.1:3100/api/events/force-dev/owner-access", { method,
    headers: { Host: "127.0.0.1:3100", Origin: "http://127.0.0.1:3100", "Content-Type": "application/json", ...(token ? { Cookie: `force_owner=${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function registration(email = "ban@example.test", secret = randomBytes(32).toString("hex"), code = "force-dev") {
  const input = { name: "Ban Thu", email, accessSecret: secret, requestKey: randomUUID() };
  const receipt = await createRegistration(store, code, input, randomUUID());
  return { ...receipt, code: `${receipt.registrationId}.${secret}`, secret };
}
async function exchange(code: string, event = "force-dev", token?: string) {
  const response = await POST(request("POST", { accessCode: code }, token), context(event));
  return { response, token: response.headers.get("set-cookie")?.match(/force_owner=([0-9a-f]{64})/)?.[1] ?? "" };
}
beforeEach(async () => {
  vi.spyOn(ownerLimiter, "take").mockReturnValue(null);
  await admin.query("DROP TRIGGER IF EXISTS fail_audit ON audit_entries; DROP TRIGGER IF EXISTS fail_receipt ON command_receipts");
  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations=true");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other',name,description,starts_at,ends_at,timezone,location FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});
afterAll(async () => { vi.restoreAllMocks(); await admin.end(); await pool.end(); });
describe("US-03/04 quyền qua PostgreSQL và API trực tiếp", () => {
  it("exchange đúng → cookie opaque HttpOnly, query tối thiểu từ DB và secret tái dùng", async () => {
    const owner = await registration(); const first = await exchange(owner.code);
    expect(first.response.status).toBe(200);
    expect(first.token).toMatch(/^[0-9a-f]{64}$/);
    const cookie = first.response.headers.get("set-cookie")!;
    expect(cookie).toContain("HttpOnly"); expect(cookie).toContain("SameSite=Strict"); expect(cookie).toContain("Max-Age=28800"); expect(cookie).not.toMatch(/Domain|Secure/);
    const json = await first.response.json(); expect(json).toMatchObject({ data: { authenticated: true } });
    expect(JSON.stringify(json)).not.toContain(first.token);
    const response = await GET(request("GET", undefined, first.token), context());
    expect(response.headers.get("cache-control")).toBe("no-store, private");
    expect((await response.json()).data).toEqual({ registrationId: owner.registrationId, displayCode: owner.displayCode, eventCode: "force-dev", status: "registered", version: 1, createdAt: owner.createdAt, checkedAt: null });
    const sessions = (await admin.query("SELECT * FROM owner_sessions")).rows;
    expect(sessions[0].token_hash).toBe(hashToken(first.token));
    expect((sessions[0].expires_at - sessions[0].created_at) / 3_600_000).toBeCloseTo(8, 3);
    expect(JSON.stringify(sessions)).not.toContain(first.token);
    expect(JSON.stringify(sessions)).not.toContain(owner.secret);
    expect((await exchange(owner.code)).response.status).toBe(200);
    for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
  });
  it("ID locator vẫn bắt buộc khớp event + hash, kể cả hai hồ sơ dùng cùng hash", async () => {
    const first = await registration(); const second = await registration("hai@example.test", first.secret); const other = await registration("khac@example.test", undefined, "force-other");
    const session = await exchange(second.code);
    expect((await (await GET(request("GET", undefined, session.token), context())).json()).data.registrationId).toBe(second.registrationId);
    for (const [code, event] of [[`${other.registrationId}.${first.secret}`, "force-other"], [first.code, "force-other"], [`999999.${first.secret}`, "force-dev"]]) {
      const result = await exchange(code, event);
      expect(result.response.status).toBe(401); expect(result.response.headers.get("set-cookie")).toBeNull();
      expect(JSON.stringify(await result.response.json())).not.toMatch(/Ban Thu|example.test|FORCE-/);
    }
    expect((await GET(request("GET", undefined, session.token), context("force-other"))).status).toBe(401);
  });
  it.each(["checked", "cancelled"])("S03 đọc state %s hiện tại, không từ receipt, không sửa hồ sơ/audit/receipt", async (status) => {
    const owner = await registration(); const session = await exchange(owner.code);
    await admin.query("UPDATE registrations SET status=$1, version=2, checked_at=CASE WHEN $1='checked' THEN clock_timestamp() ELSE NULL END", [status]);
    const before = (await admin.query("SELECT row_to_json(r) AS row FROM registrations r")).rows;
    const result = (await (await GET(request("GET", undefined, session.token), context())).json()).data;
    expect(result.status).toBe(status); expect(result.checkedAt === null).toBe(status !== "checked"); expect(result).not.toHaveProperty("cancelledAt");
    expect((await admin.query("SELECT row_to_json(r) AS row FROM registrations r")).rows).toEqual(before);
    expect((await admin.query("SELECT result->>'status' AS state FROM command_receipts")).rows[0].state).toBe("registered");
    expect((await admin.query("SELECT count(*) FROM audit_entries")).rows[0].count).toBe("1");
  });
  it("cookie thiếu/sai/ID riêng/hết hạn/thu hồi/sai event đều401", async () => {
    const owner = await registration(); const session = await exchange(owner.code);
    for (const token of [undefined, "bad", owner.registrationId, owner.secret, "af".repeat(32)]) expect((await GET(request("GET", undefined, token), context())).status).toBe(401);
    await admin.query("UPDATE owner_sessions SET created_at=clock_timestamp()-interval '9 hours', expires_at=clock_timestamp()-interval '1 hour'");
    const expired = await GET(request("GET", undefined, session.token), context());
    expect(expired.status).toBe(401); expect(expired.headers.get("set-cookie")).toBeNull();
    const fresh = await exchange(owner.code); await DELETE(request("DELETE", undefined, fresh.token), context());
    expect((await GET(request("GET", undefined, fresh.token), context())).status).toBe(401);
  });
  it("exchange thành công thay quyền cũ, thất bại không nâng hay thu hồi phiên cũ", async () => {
    const first = await registration(); const second = await registration("hai@example.test"); const old = await exchange(first.code);
    expect((await exchange(`999.${second.secret}`, "force-dev", old.token)).response.status).toBe(401);
    expect((await GET(request("GET", undefined, old.token), context())).status).toBe(200);
    const next = await exchange(second.code, "force-dev", old.token);
    expect((await GET(request("GET", undefined, old.token), context())).status).toBe(401);
    expect((await (await GET(request("GET", undefined, next.token), context())).json()).data.registrationId).toBe(second.registrationId);
    expect((await DELETE(request("DELETE", undefined, next.token), context())).status).toBe(200);
    expect((await GET(request("GET", undefined, next.token), context())).status).toBe(401);
    expect((await exchange(second.code)).response.status).toBe(200);
  });
  it("Origin+Host chặn CSRF cả POST và DELETE, không tin Forwarded; body cap/JSON/lỗi trường", async () => {
    const owner = await registration(); const session = await exchange(owner.code);
    const invalidHeaders: Record<string, string>[] = [{ Origin: "https://other.test" }, { Host: "evil.test" }, { "sec-fetch-site": "cross-site" }, { Host: "evil.test", "X-Forwarded-Host": "127.0.0.1:3100" }];
    for (const headers of invalidHeaders) {
      expect((await POST(request("POST", { accessCode: owner.code }, session.token, headers), context())).status).toBe(403);
      expect((await DELETE(request("DELETE", undefined, session.token, headers), context())).status).toBe(403);
    }
    expect((await GET(request("GET", undefined, session.token, { Host: "evil.test" }), context())).status).toBe(403);
    const noOrigin = request("POST", { accessCode: owner.code }); noOrigin.headers.delete("origin"); expect((await POST(noOrigin, context())).status).toBe(403);
    const empty = await POST(request("POST", { accessCode: "" }), context()); expect(empty.status).toBe(422); expect(await empty.json()).toMatchObject({ fieldErrors: { accessCode: expect.any(String) } });
    expect((await POST(request("POST", { accessCode: "a".repeat(9000) }), context())).status).toBe(422);
    const malformed = request("POST"); expect((await POST(new Request(malformed, { body: "{" }), context())).status).toBe(422);
    expect((await POST(request("POST", {}, undefined, { "Content-Type": "text/plain" }), context())).status).toBe(422);
    expect((await GET(request("GET", undefined, session.token), context())).status).toBe(200);
  });
  it("429/DB503 không báo exchange xong, không sửa Registration/audit/receipt; log không chứa bí mật", async () => {
    const logs = vi.spyOn(console, "info").mockImplementation(() => {}); const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const owner = await registration(); const first = await exchange(owner.code);
      vi.mocked(ownerLimiter.take).mockReturnValueOnce(12);
      const limited = await exchange(owner.code, "force-dev", first.token); expect(limited.response.status).toBe(429); expect(limited.response.headers.get("retry-after")).toBe("12"); expect(limited.response.headers.get("set-cookie")).toBeNull();
      await admin.query("CREATE OR REPLACE FUNCTION test_fail_session() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test'; END $$");
      await admin.query("CREATE TRIGGER fail_session BEFORE INSERT ON owner_sessions FOR EACH ROW EXECUTE FUNCTION test_fail_session()");
      try { const failed = await exchange(owner.code, "force-dev", first.token); expect(failed.response.status).toBe(503); expect(failed.response.headers.get("set-cookie")).toBeNull(); }
      finally { await admin.query("DROP TRIGGER fail_session ON owner_sessions"); }
      expect((await GET(request("GET", undefined, first.token), context())).status).toBe(200);
      const log = JSON.stringify([...logs.mock.calls, ...errors.mock.calls]);
      for (const forbidden of [owner.secret, owner.code, first.token, "Ban Thu", "ban@example.test", "token_hash"]) expect(log).not.toContain(forbidden);
      for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
    } finally { logs.mockRestore(); errors.mockRestore(); }
  });
  it("body cap từ chối mã đúng kèm padding lớn trước khi tạo phiên", async () => {
    const owner = await registration();
    const before = (await admin.query("SELECT count(*) FROM owner_sessions")).rows[0].count;
    const response = await POST(request("POST", { accessCode: owner.code, padding: "x".repeat(8_192) }), context());
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: "VALIDATION", message: "Thông tin quá dài." });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect((await admin.query("SELECT count(*) FROM owner_sessions")).rows[0].count).toBe(before);
    expect((await exchange(owner.code)).response.status).toBe(200);
    expect((await admin.query("SELECT count(*) FROM owner_sessions")).rows[0].count).toBe("1");
  });
  it("JSON media type không phân biệt hoa thường, nhận charset và chặn prefix giả", async () => {
    const owner = await registration();
    for (const mediaType of ["Application/JSON", "application/json; charset=utf-8"]) {
      const response = await POST(request("POST", { accessCode: owner.code }, undefined, { "Content-Type": mediaType }), context());
      expect(response.status).toBe(200);
    }
    const before = (await admin.query("SELECT count(*) FROM owner_sessions")).rows[0].count;
    const invalid = await POST(request("POST", { accessCode: owner.code }, undefined, { "Content-Type": "application/jsonp" }), context());
    expect(invalid.status).toBe(422); expect(invalid.headers.get("set-cookie")).toBeNull();
    expect((await admin.query("SELECT count(*) FROM owner_sessions")).rows[0].count).toBe(before);
  });
  it("cookie Secure trên HTTPS, HTTP ngoài loopback bị chặn", async () => {
    const owner = await registration(); const original = process.env.APP_ORIGIN;
    try {
      process.env.APP_ORIGIN = "https://force.example.test";
      const response = await POST(request("POST", { accessCode: owner.code }, undefined, { Host: "force.example.test", Origin: "https://force.example.test" }), context());
      expect(response.status).toBe(200); expect(response.headers.get("set-cookie")).toContain("; Secure");
      process.env.APP_ORIGIN = "http://force.example.test";
      expect((await POST(request("POST", { accessCode: owner.code }, undefined, { Host: "force.example.test", Origin: "http://force.example.test" }), context())).status).toBe(403);
    } finally { process.env.APP_ORIGIN = original; }
  });
  it("app role chỉ được cập nhật revoked_at, không đổi quyền/hạn hoặc xóa phiên", async () => {
    await exchange((await registration()).code);
    for (const sql of ["UPDATE owner_sessions SET registration_id=registration_id", "UPDATE owner_sessions SET expires_at=clock_timestamp()+interval '9 hours'", "UPDATE owner_sessions SET token_hash=token_hash", "DELETE FROM owner_sessions"]) await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
    for (const column of ["created_at", "expires_at", "revoked_at"]) {
      await expect(pool.query(`INSERT INTO owner_sessions(token_hash, registration_id, ${column}) SELECT $1, id, clock_timestamp()+interval '9 hours' FROM registrations LIMIT 1`, [randomBytes(32).toString("hex")])).rejects.toMatchObject({ code: "42501" });
    }
  });
  it("migration003 nâng từ002 giữ hồ sơ, audit, receipt và không cấp lại secret cũ", async () => {
    const tx = await admin.connect();
    try {
      await tx.query("BEGIN"); const schema = `owner_migration_${randomUUID().replaceAll("-", "")}`;
      await tx.query(`CREATE SCHEMA ${schema}`); await tx.query(`SET LOCAL search_path TO ${schema}`);
      for (const file of ["001_event.sql", "002_registration.sql"]) await tx.query(await readFile(`db/migrations/${file}`, "utf8"));
      await tx.query(await readFile("db/fixtures/event.sql", "utf8"));
      await tx.query("INSERT INTO registrations(event_id,name,normalized_email,access_secret_hash) SELECT id,'Cu Gia','old@example.test',$1 FROM events", ["ab".repeat(32)]);
      await tx.query("INSERT INTO audit_entries(event_id,registration_id,actor_id,action,next_status,request_id) SELECT event_id,id,'owner:1','create','registered',$1 FROM registrations", [randomUUID()]);
      await tx.query("INSERT INTO command_receipts(event_id,command,access_secret_hash,request_key,fingerprint,registration_id,result) SELECT event_id,'create',access_secret_hash,$1,$2,id,'{\"status\":\"registered\"}'::jsonb FROM registrations", [randomUUID(), "cd".repeat(32)]);
      const before = [];
      for (const table of ["registrations", "audit_entries", "command_receipts"]) before.push(await tx.query(`SELECT row_to_json(t) AS row FROM ${table} t`));
      await tx.query(await readFile("db/migrations/003_owner_session.sql", "utf8"));
      for (const [index, table] of ["registrations", "audit_entries", "command_receipts"].entries()) expect((await tx.query(`SELECT row_to_json(t) AS row FROM ${table} t`)).rows).toEqual(before[index].rows);
      expect((await tx.query("SELECT count(*) FROM owner_sessions")).rows[0].count).toBe("0");
    } finally { await tx.query("ROLLBACK"); tx.release(); }
  });
});
