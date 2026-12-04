import { createHash, randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashToken } from "../../src/application/owner-access";
import { pool } from "../../src/infrastructure/postgres";
import { btcLimiter } from "../../src/infrastructure/create-limiter";
import { authorizeBtcRequest } from "../../src/infrastructure/btc-guard";
import { POST, DELETE } from "../../app/api/btc/session/route";
import { GET as LIST } from "../../app/api/btc/events/route";
import { GET as WORKSPACE } from "../../app/api/btc/events/[eventCode]/route";
import { GET as SUMMARY } from "../../app/api/btc/events/[eventCode]/summary/route";

const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("Integration BTC chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const origin = "http://127.0.0.1:3100";
const context = (eventCode: string) => ({ params: Promise.resolve({ eventCode }) });
function request(method = "GET", body?: unknown, token?: string, headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/btc/session`, { method,
    headers: { Host: "127.0.0.1:3100", Origin: origin, "Content-Type": "application/json", ...(token ? { Cookie: `force_btc=${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function principal(events: Record<string, string[]>, name = "BTC Thử", role = "member") {
  const secret = randomBytes(32).toString("hex");
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(display_name, role, access_secret_hash) VALUES ($1,$2,$3) RETURNING id", [name, role, createHash("sha256").update(secret).digest("hex")]);
  for (const [code, permissions] of Object.entries(events)) await admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$3 FROM events WHERE public_code=$2", [row.id, code, permissions]);
  return { id: String(row.id), secret, code: `${row.id}.${secret}` };
}
async function login(code: string, token?: string) {
  const response = await POST(request("POST", { accessCode: code }, token));
  return { response, token: response.headers.get("set-cookie")?.match(/force_btc=([0-9a-f]{64})/)?.[1] ?? "" };
}
const list = (token?: string) => LIST(request("GET", undefined, token));
const workspace = (code: string, token?: string) => WORKSPACE(request("GET", undefined, token), context(code));
beforeEach(async () => {
  vi.spyOn(btcLimiter, "take").mockReturnValue(null);
  await admin.query("TRUNCATE btc_sessions, event_memberships, btc_principals RESTART IDENTITY");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other','Sự kiện B hư cấu',description,starts_at,ends_at,timezone,location FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});
afterAll(async () => { vi.restoreAllMocks(); await admin.end(); await pool.end(); });

describe("US-06 quyền BTC qua PostgreSQL và API trực tiếp", () => {
  it("AC-06.1: đăng nhập → cookie opaque, chỉ trả event được phân công kèm quyền", async () => {
    const btc = await principal({ "force-dev": ["read", "check_in"] });
    const { response, token } = await login(btc.code);
    expect(response.status).toBe(200); expect(token).toMatch(/^[0-9a-f]{64}$/);
    const cookie = response.headers.get("set-cookie")!;
    for (const part of ["HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=28800"]) expect(cookie).toContain(part);
    expect(cookie).not.toMatch(/Domain|Secure/);
    const body = await response.json(); expect(body.data).toEqual({ authenticated: true }); expect(JSON.stringify(body)).not.toContain(token);
    const listed = await list(token);
    expect(listed.headers.get("cache-control")).toBe("no-store, private");
    const data = (await listed.json()).data;
    expect(data.principal).toEqual({ displayName: "BTC Thử", role: "member" });
    expect(data.events.map((event: { eventCode: string }) => event.eventCode)).toEqual(["force-dev"]);
    expect(data.events[0].permissions).toEqual(["read", "check_in"]);
    expect(JSON.stringify(data)).not.toMatch(/principalId|access_secret|Sự kiện B/);
    const detail = (await (await workspace("force-dev", token)).json()).data;
    expect(detail.event).toMatchObject({ eventCode: "force-dev", permissions: ["read", "check_in"] });
    const [session] = (await admin.query("SELECT * FROM btc_sessions")).rows;
    expect(session.token_hash).toBe(hashToken(token)); expect(session.principal_id).toBe(btc.id);
    expect((session.expires_at - session.created_at) / 3_600_000).toBeCloseTo(8, 3);
    expect(JSON.stringify(await admin.query("SELECT * FROM btc_sessions, btc_principals"))).not.toMatch(new RegExp(`${token}|${btc.secret}`));
  });
  it("AC-06.3: quyền event A, đổi sang B hoặc event không tồn tại → cùng 403, không lộ dữ liệu B", async () => {
    const a = await principal({ "force-dev": ["read", "check_in", "undo_check_in", "report", "export"] });
    await principal({ "force-other": ["read"] }, "BTC Khác");
    const { token } = await login(a.code);
    const bodies = [];
    for (const code of ["force-other", "khong-ton-tai", "FORCE-DEV"]) {
      const response = await workspace(code, token);
      expect(response.status).toBe(403);
      const { requestId, ...rest } = await response.json(); expect(requestId).toBeTruthy(); bodies.push(rest);
      expect(JSON.stringify(rest)).not.toMatch(/Sự kiện B|BTC Khác|force-other/);
    }
    expect(bodies[1]).toEqual(bodies[0]); expect(bodies[2]).toEqual(bodies[0]);
    for (const permission of ["read", "check_in", "undo_check_in", "report", "export"] as const) {
      await expect(authorizeBtcRequest(request("GET", undefined, token), "force-other", permission)).rejects.toMatchObject({ status: 403 });
      expect((await authorizeBtcRequest(request("GET", undefined, token), "force-dev", permission)).event.eventCode).toBe("force-dev");
    }
  });
  it("guard theo từng quyền: chỉ read thì check_in/undo/report/export đều 403", async () => {
    const { token } = await login((await principal({ "force-dev": ["read"] })).code);
    expect((await authorizeBtcRequest(request("POST", {}, token), "force-dev", "read", true)).principal.displayName).toBe("BTC Thử");
    for (const permission of ["check_in", "undo_check_in", "report", "export"] as const)
      await expect(authorizeBtcRequest(request("POST", {}, token), "force-dev", permission, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(authorizeBtcRequest(request("POST", {}, undefined), "force-dev", "check_in", true)).rejects.toMatchObject({ code: "NOT_AUTHENTICATED" });
    await expect(authorizeBtcRequest(request("POST", {}, token, { Origin: "http://evil.test" }), "force-dev", "read", true)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("AC-06.2: không cookie, cookie sai/trùng, hết hạn, đã đăng xuất, principal bị khóa đều 401 không dữ liệu", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    const expired = await login(btc.code);
    await admin.query("UPDATE btc_sessions SET created_at=clock_timestamp()-interval '9 hours', expires_at=clock_timestamp()-interval '1 hour' WHERE token_hash=$1", [hashToken(expired.token)]);
    const loggedOut = await login(btc.code);
    const logout = await DELETE(request("DELETE", undefined, loggedOut.token));
    expect(logout.status).toBe(200); expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await admin.query("SELECT revoked_at FROM btc_sessions WHERE token_hash=$1", [hashToken(loggedOut.token)])).rows[0].revoked_at).not.toBeNull();
    const cases = [undefined, "x", "f".repeat(64), expired.token, loggedOut.token];
    for (const token of cases) for (const response of [await list(token), await workspace("force-dev", token)]) {
      expect(response.status).toBe(401);
      expect(JSON.stringify(await response.json())).not.toMatch(/force-dev|BTC Thử|Phòng/);
    }
    const valid = await login(btc.code);
    const duplicate = new Request(`${origin}/api/btc/events`, { headers: { Host: "127.0.0.1:3100", Cookie: `force_btc=${valid.token}; force_btc=${valid.token}` } });
    expect((await LIST(duplicate)).status).toBe(401);
    expect((await list(valid.token)).status).toBe(200);
    await admin.query("UPDATE btc_principals SET disabled_at=clock_timestamp()");
    expect((await list(valid.token)).status).toBe(401);
    expect((await login(btc.code)).response.status).toBe(401);
  });
  it("mã sai/không tồn tại → 401 không cookie; sai định dạng → 422; đăng nhập mới thu hồi phiên cũ", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    for (const code of [`${btc.id}.${"0".repeat(64)}`, `999.${btc.secret}`]) {
      const result = await login(code); expect(result.response.status).toBe(401); expect(result.response.headers.get("set-cookie")).toBeNull();
    }
    const invalid = await POST(request("POST", { accessCode: "abc" }));
    expect(invalid.status).toBe(422); expect((await invalid.json()).fieldErrors.accessCode).toBeTruthy();
    const first = await login(btc.code); const second = await login(btc.code, first.token);
    expect((await list(first.token)).status).toBe(401); expect((await list(second.token)).status).toBe(200);
    const failed = await login(`${btc.id}.${"0".repeat(64)}`, second.token);
    expect(failed.response.status).toBe(401); expect((await list(second.token)).status).toBe(200);
  });
  it("Origin/Host chặn đăng nhập/đăng xuất chéo site; GET cross-site bị chặn; 429 không tạo phiên", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    for (const headers of [{ Origin: "http://evil.test" }, { Host: "evil.test" }, { Origin: "" }] as Record<string, string>[]) {
      expect((await POST(request("POST", { accessCode: btc.code }, undefined, headers))).status).toBe(403);
    }
    const { token } = await login(btc.code);
    expect((await DELETE(request("DELETE", undefined, token, { Origin: "http://evil.test" }))).status).toBe(403);
    expect((await LIST(request("GET", undefined, token, { "Sec-Fetch-Site": "cross-site" }))).status).toBe(403);
    expect((await list(token)).status).toBe(200);
    vi.spyOn(btcLimiter, "take").mockReturnValue(42);
    const limited = await POST(request("POST", { accessCode: btc.code }));
    expect(limited.status).toBe(429); expect(limited.headers.get("retry-after")).toBe("42");
    expect((await admin.query("SELECT count(*) FROM btc_sessions")).rows[0].count).toBe("1");
  });
  it("app role chỉ đọc principal/membership; với phiên chỉ thêm token+principal và thu hồi", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    await login(btc.code);
    for (const sql of [
      "INSERT INTO btc_principals(display_name, access_secret_hash) VALUES ('Tu cap', repeat('a', 64))",
      "UPDATE btc_principals SET disabled_at=NULL", "UPDATE btc_principals SET role='admin'", "DELETE FROM btc_principals",
      "INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT 1,id,ARRAY['read'] FROM events WHERE public_code='force-other'",
      "UPDATE event_memberships SET permissions=ARRAY['read','export']", "DELETE FROM event_memberships",
      "UPDATE btc_sessions SET expires_at=clock_timestamp()+interval '9 hours'", "UPDATE btc_sessions SET principal_id=principal_id", "DELETE FROM btc_sessions",
      "SELECT created_at FROM btc_principals",
    ]) await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
    await expect(pool.query("INSERT INTO btc_sessions(token_hash, principal_id, expires_at) VALUES ($1, 1, clock_timestamp()+interval '1 day')", [randomBytes(32).toString("hex")])).rejects.toMatchObject({ code: "42501" });
  });
  it("D-10: quản trị BTC thấy mọi event (kể cả event thêm sau) với đủ quyền; thành viên vẫn bị chặn ngoài phân công", async () => {
    const adminCode = await principal({}, "Quản trị", "admin");
    const member = await principal({ "force-dev": ["read"] });
    const adminSession = await login(adminCode.code); const memberSession = await login(member.code);
    await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-late','Sự kiện thêm sau',description,starts_at + interval '1 day',ends_at + interval '1 day',timezone,location FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
    try {
      const listed = (await (await list(adminSession.token)).json()).data;
      expect(listed.principal).toEqual({ displayName: "Quản trị", role: "admin" });
      const all = (await admin.query("SELECT public_code FROM events ORDER BY public_code")).rows.map((row) => row.public_code);
      expect(all).toEqual(expect.arrayContaining(["force-dev", "force-late", "force-other"]));
      expect(listed.events.map((event: { eventCode: string }) => event.eventCode).sort()).toEqual(all);
      for (const event of listed.events) expect(event.permissions).toEqual(["read", "check_in", "undo_check_in", "report", "export"]);
      for (const code of ["force-other", "force-late"]) expect((await workspace(code, adminSession.token)).status).toBe(200);
      expect((await workspace("khong-ton-tai", adminSession.token)).status).toBe(403);
      for (const code of ["force-other", "force-late"]) expect((await workspace(code, memberSession.token)).status).toBe(403);
      const summary = await SUMMARY(request("GET", undefined, adminSession.token), context("force-dev"));
      expect((await summary.json()).data).toEqual({ total: expect.any(Number), registered: expect.any(Number), checked: expect.any(Number), cancelled: expect.any(Number) });
      expect((await SUMMARY(request("GET", undefined, memberSession.token), context("force-dev"))).status).toBe(403);
      expect((await SUMMARY(request("GET", undefined), context("force-dev"))).status).toBe(401);
      await admin.query("UPDATE btc_principals SET disabled_at=clock_timestamp() WHERE role='admin'");
      expect((await list(adminSession.token)).status).toBe(401);
    } finally { await admin.query("DELETE FROM events WHERE public_code='force-late'"); }
  });
  it("số liệu tổng quan đếm đúng theo trạng thái của đúng event, cần quyền report", async () => {
    const reporter = await principal({ "force-dev": ["read", "report"] });
    const { token } = await login(reporter.code);
    const before = (await (await SUMMARY(request("GET", undefined, token), context("force-dev"))).json()).data;
    expect(before.total).toBe(before.registered + before.checked + before.cancelled);
    const { rows: [counts] } = await admin.query("SELECT count(*)::int AS total FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.public_code='force-dev'");
    expect(before.total).toBe(counts.total);
    expect((await SUMMARY(request("GET", undefined, token), context("force-other"))).status).toBe(403);
  });
  it("DB ràng buộc membership: bắt buộc read, chỉ năm quyền, không trùng principal+event", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    for (const permissions of [[], ["check_in"], ["read", "admin"]])
      await expect(admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$2 FROM events WHERE public_code='force-other'", [btc.id, permissions])).rejects.toMatchObject({ code: "23514" });
    await expect(admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,ARRAY['read'] FROM events WHERE public_code='force-dev'", [btc.id])).rejects.toMatchObject({ code: "23505" });
  });
  it("script db:btc:grant in mã một lần, DB chỉ giữ hash, mã đăng nhập được đúng event/quyền", async () => {
    const { stdout } = await promisify(execFile)(process.execPath, ["scripts/btc-grant.mjs", "--test", "--name", "BTC Script", "--events", "force-other", "--permissions", "check_in"], { env: process.env });
    const code = stdout.match(/(\d+\.[0-9a-f]{64})/)?.[1];
    expect(code).toBeTruthy();
    expect(JSON.stringify((await admin.query("SELECT * FROM btc_principals")).rows)).not.toContain(code!.split(".")[1]);
    const { token } = await login(code!);
    const data = (await (await list(token)).json()).data;
    expect(data.events).toEqual([expect.objectContaining({ eventCode: "force-other", permissions: ["read", "check_in"] })]);
    expect((await workspace("force-dev", token)).status).toBe(403);
    await expect(promisify(execFile)(process.execPath, ["scripts/btc-grant.mjs", "--test", "--permissions", "admin"], { env: process.env })).rejects.toThrow();
    await expect(promisify(execFile)(process.execPath, ["scripts/btc-grant.mjs", "--test", "--events", "khong-co"], { env: process.env })).rejects.toThrow();
    const adminRun = await promisify(execFile)(process.execPath, ["scripts/btc-grant.mjs", "--test", "--name", "Quản trị Script", "--role", "admin"], { env: process.env });
    const adminToken = (await login(adminRun.stdout.match(/(\d+\.[0-9a-f]{64})/)![1])).token;
    expect((await (await list(adminToken)).json()).data.principal.role).toBe("admin");
    await expect(promisify(execFile)(process.execPath, ["scripts/btc-grant.mjs", "--test", "--role", "owner"], { env: process.env })).rejects.toThrow();
    expect((await admin.query("SELECT count(*) FROM btc_principals")).rows[0].count).toBe("2");
  });
});
