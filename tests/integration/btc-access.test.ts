import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashToken } from "../../src/application/owner-access";
import { pool } from "../../src/infrastructure/postgres";
import { btcLimiter } from "../../src/infrastructure/create-limiter";
import { authorizeBtcRequest } from "../../src/infrastructure/btc-guard";
import { btcStore } from "../../src/infrastructure/btc-access";
import { mailer, type MailMessage } from "../../src/infrastructure/mailer";
import { POST, DELETE } from "../../app/api/btc/session/route";
import { POST as SEND_CODE } from "../../app/api/btc/login-code/route";
import { GET as LIST, POST as CREATE_EVENT } from "../../app/api/btc/events/route";
import { GET as PUBLIC_EVENT } from "../../app/api/events/[eventCode]/route";
import { GET as WORKSPACE } from "../../app/api/btc/events/[eventCode]/route";
import { GET as SUMMARY } from "../../app/api/btc/events/[eventCode]/summary/route";
import { GET as REGISTRATIONS } from "../../app/api/btc/events/[eventCode]/registrations/route";
import { GET as TEAM } from "../../app/api/btc/events/[eventCode]/team/route";
import { GET as USERS, POST as CREATE_USER } from "../../app/api/btc/users/route";
import { PATCH as UPDATE_USER } from "../../app/api/btc/users/[id]/route";

const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("Integration BTC chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const origin = "http://127.0.0.1:3100";
const context = (eventCode: string) => ({ params: Promise.resolve({ eventCode }) });
const userContext = (id: string) => ({ params: Promise.resolve({ id }) });
function request(method = "GET", body?: unknown, token?: string, headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/btc/session`, { method,
    headers: { Host: "127.0.0.1:3100", Origin: origin, "Content-Type": "application/json", ...(token ? { Cookie: `force_btc=${token}` } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
let sent: MailMessage[] = [];
let seq = 0;
async function principal(events: Record<string, string[]>, name = "BTC Thử", role = "member") {
  const email = `btc${++seq}@example.com`;
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(email, display_name, role) VALUES ($1,$2,$3) RETURNING id", [email, name, role]);
  for (const [code, permissions] of Object.entries(events)) await admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$3 FROM events WHERE public_code=$2", [row.id, code, permissions]);
  return { id: String(row.id), email };
}
const sendCode = (email: string, headers: Record<string, string> = {}) => SEND_CODE(request("POST", { email }, undefined, headers));
const lastCode = () => sent.at(-1)?.subject.match(/(\d{6})$/)?.[1] ?? "";
/** Hết thời gian chờ gửi lại 60 giây mà không đụng hạn dùng của mã. */
const skipCooldown = () => admin.query("UPDATE btc_login_codes SET created_at=created_at-interval '61 seconds', expires_at=expires_at-interval '61 seconds'");
async function verify(email: string, code: string, token?: string) {
  const response = await POST(request("POST", { email, code }, token));
  return { response, token: response.headers.get("set-cookie")?.match(/force_btc=([0-9a-f]{64})/)?.[1] ?? "" };
}
async function login(email: string, token?: string) {
  await skipCooldown();
  const before = sent.length;
  expect((await sendCode(email)).status).toBe(200);
  expect(sent.length).toBe(before + 1);
  return verify(email, lastCode(), token);
}
const list = (token?: string) => LIST(request("GET", undefined, token));
const workspace = (code: string, token?: string) => WORKSPACE(request("GET", undefined, token), context(code));
const users = (token?: string) => USERS(request("GET", undefined, token));
const createUser = (body: unknown, token?: string) => CREATE_USER(request("POST", body, token));
const updateUser = (id: string, body: unknown, token?: string, headers: Record<string, string> = {}) => UPDATE_USER(request("PATCH", body, token, headers), userContext(id));
beforeEach(async () => {
  vi.spyOn(btcLimiter, "take").mockReturnValue(null);
  sent = []; seq = 0;
  vi.spyOn(mailer, "send").mockImplementation(async (message) => { sent.push(message); });
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals RESTART IDENTITY");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other','Sự kiện B hư cấu',description,starts_at,ends_at,timezone,location FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});
afterAll(async () => { vi.restoreAllMocks(); await admin.end(); await pool.end(); });

describe("US-06 quyền BTC qua PostgreSQL và API trực tiếp", () => {
  it("AC-06.1: đăng nhập → cookie opaque, chỉ trả event được phân công kèm quyền", async () => {
    const btc = await principal({ "force-dev": ["read", "check_in"] });
    const { response, token } = await login(btc.email);
    expect(response.status).toBe(200); expect(token).toMatch(/^[0-9a-f]{64}$/);
    const cookie = response.headers.get("set-cookie")!;
    for (const part of ["HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=28800"]) expect(cookie).toContain(part);
    expect(cookie).not.toMatch(/Domain|Secure/);
    const body = await response.json(); expect(body.data).toEqual({ authenticated: true }); expect(JSON.stringify(body)).not.toContain(token);
    const listed = await list(token);
    expect(listed.headers.get("cache-control")).toBe("no-store, private");
    const data = (await listed.json()).data;
    expect(data.principal).toEqual({ displayName: "BTC Thử", email: btc.email, role: "member" });
    expect(data.events.map((event: { eventCode: string }) => event.eventCode)).toEqual(["force-dev"]);
    expect(data.events[0].permissions).toEqual(["read", "check_in"]);
    expect(JSON.stringify(data)).not.toMatch(/principalId|code_hash|Sự kiện B/);
    const detail = (await (await workspace("force-dev", token)).json()).data;
    expect(detail.event).toMatchObject({ eventCode: "force-dev", permissions: ["read", "check_in"] });
    const [session] = (await admin.query("SELECT * FROM btc_sessions")).rows;
    expect(session.token_hash).toBe(hashToken(token)); expect(session.principal_id).toBe(btc.id);
    expect((session.expires_at - session.created_at) / 3_600_000).toBeCloseTo(8, 3);
    expect(JSON.stringify((await admin.query("SELECT * FROM btc_sessions, btc_login_codes")).rows)).not.toContain(token);
  });
  it("AC-06.3: quyền event A, đổi sang B hoặc event không tồn tại → cùng 403, không lộ dữ liệu B", async () => {
    const a = await principal({ "force-dev": ["read", "check_in", "undo_check_in", "report", "export"] });
    await principal({ "force-other": ["read"] }, "BTC Khác");
    const { token } = await login(a.email);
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
    const { token } = await login((await principal({ "force-dev": ["read"] })).email);
    expect((await authorizeBtcRequest(request("POST", {}, token), "force-dev", "read", true)).principal.displayName).toBe("BTC Thử");
    for (const permission of ["check_in", "undo_check_in", "report", "export"] as const)
      await expect(authorizeBtcRequest(request("POST", {}, token), "force-dev", permission, true)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(authorizeBtcRequest(request("POST", {}, undefined), "force-dev", "check_in", true)).rejects.toMatchObject({ code: "NOT_AUTHENTICATED" });
    await expect(authorizeBtcRequest(request("POST", {}, token, { Origin: "http://evil.test" }), "force-dev", "read", true)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("AC-06.2: không cookie, cookie sai/trùng, hết hạn, đã đăng xuất, principal bị khóa đều 401 không dữ liệu", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    const expired = await login(btc.email);
    await admin.query("UPDATE btc_sessions SET created_at=clock_timestamp()-interval '9 hours', expires_at=clock_timestamp()-interval '1 hour' WHERE token_hash=$1", [hashToken(expired.token)]);
    const loggedOut = await login(btc.email);
    const logout = await DELETE(request("DELETE", undefined, loggedOut.token));
    expect(logout.status).toBe(200); expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
    expect((await admin.query("SELECT revoked_at FROM btc_sessions WHERE token_hash=$1", [hashToken(loggedOut.token)])).rows[0].revoked_at).not.toBeNull();
    const cases = [undefined, "x", "f".repeat(64), expired.token, loggedOut.token];
    for (const token of cases) for (const response of [await list(token), await workspace("force-dev", token)]) {
      expect(response.status).toBe(401);
      expect(JSON.stringify(await response.json())).not.toMatch(/force-dev|BTC Thử|Phòng/);
    }
    const valid = await login(btc.email);
    const duplicate = new Request(`${origin}/api/btc/events`, { headers: { Host: "127.0.0.1:3100", Cookie: `force_btc=${valid.token}; force_btc=${valid.token}` } });
    expect((await LIST(duplicate)).status).toBe(401);
    expect((await list(valid.token)).status).toBe(200);
    await admin.query("UPDATE btc_principals SET disabled_at=clock_timestamp()");
    expect((await list(valid.token)).status).toBe(401);
    await skipCooldown(); expect((await sendCode(btc.email)).status).toBe(200);
    expect(sent).toHaveLength(3);
  });
  it("D-10: quản trị BTC thấy mọi event (kể cả event thêm sau) với đủ quyền; thành viên vẫn bị chặn ngoài phân công", async () => {
    const adminCode = await principal({}, "Quản trị", "admin");
    const member = await principal({ "force-dev": ["read"] });
    const adminSession = await login(adminCode.email); const memberSession = await login(member.email);
    await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-late','Sự kiện thêm sau',description,starts_at + interval '1 day',ends_at + interval '1 day',timezone,location FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
    try {
      const listed = (await (await list(adminSession.token)).json()).data;
      expect(listed.principal).toEqual({ displayName: "Quản trị", email: adminCode.email, role: "admin" });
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
    const { token } = await login(reporter.email);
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
  it("OTP: gửi mã cho email BTC; DB chỉ giữ hash; mã dùng một lần; đăng nhập mới thu hồi phiên cũ", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    const response = await sendCode(" BTC1@Example.com ");
    expect(response.status).toBe(200); expect((await response.json()).data).toEqual({ sent: true });
    expect(sent).toHaveLength(1); expect(sent[0].to).toBe(btc.email);
    const code = lastCode(); expect(code).toMatch(/^\d{6}$/);
    const [stored] = (await admin.query("SELECT * FROM btc_login_codes")).rows;
    expect(stored.code_hash).toMatch(/^[0-9a-f]{64}$/); expect(JSON.stringify(stored)).not.toContain(code);
    expect((stored.expires_at - stored.created_at) / 60_000).toBeCloseTo(10, 3);
    const first = await verify(btc.email, code);
    expect(first.response.status).toBe(200); expect(first.token).toMatch(/^[0-9a-f]{64}$/);
    expect((await verify(btc.email, code)).response.status).toBe(401);
    const second = await login(btc.email, first.token);
    expect((await list(first.token)).status).toBe(401); expect((await list(second.token)).status).toBe(200);
    await skipCooldown(); await sendCode(btc.email);
    const failed = await verify(btc.email, lastCode() === "000000" ? "111111" : "000000", second.token);
    expect(failed.response.status).toBe(401); expect(failed.response.headers.get("set-cookie")).toBeNull();
    expect((await list(second.token)).status).toBe(200);
  });
  it("OTP: email lạ/bị khóa nhận cùng phản hồi, không gửi mail; chờ 60 giây mới gửi lại; mã mới vô hiệu mã cũ", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    const locked = await principal({}, "Bị khóa"); await admin.query("UPDATE btc_principals SET disabled_at=clock_timestamp() WHERE id=$1", [locked.id]);
    const bodies = [];
    for (const email of ["khong-co@example.com", locked.email, btc.email, btc.email]) {
      const response = await sendCode(email); expect(response.status).toBe(200);
      const { requestId, ...rest } = await response.json(); expect(requestId).toBeTruthy(); bodies.push(rest);
    }
    expect(new Set(bodies.map((body) => JSON.stringify(body))).size).toBe(1);
    expect(sent.map((message) => message.to)).toEqual([btc.email]);
    const oldCode = lastCode();
    await skipCooldown(); await sendCode(btc.email);
    expect(sent).toHaveLength(2);
    if (oldCode !== lastCode()) expect((await verify(btc.email, oldCode)).response.status).toBe(401);
    expect((await verify(btc.email, lastCode())).response.status).toBe(200);
    expect((await verify(locked.email, "123456")).response.status).toBe(401);
    expect((await SEND_CODE(request("POST", { email: "sai" }))).status).toBe(422);
    expect((await POST(request("POST", { email: btc.email, code: "12a" }))).status).toBe(422);
  });
  it("OTP: hết hạn sau 10 phút; sai 5 lần thì mã bị hủy kể cả nhập đúng sau đó", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    await sendCode(btc.email);
    await admin.query("UPDATE btc_login_codes SET created_at=clock_timestamp()-interval '11 minutes', expires_at=clock_timestamp()-interval '1 minute'");
    expect((await verify(btc.email, lastCode())).response.status).toBe(401);
    await sendCode(btc.email);
    const code = lastCode(); const wrong = code === "000000" ? "111111" : "000000";
    for (let attempt = 1; attempt <= 5; attempt++) expect((await verify(btc.email, wrong)).response.status).toBe(401);
    const [row] = (await admin.query("SELECT attempts, consumed_at FROM btc_login_codes ORDER BY id DESC LIMIT 1")).rows;
    expect(row.attempts).toBe(5); expect(row.consumed_at).not.toBeNull();
    expect((await verify(btc.email, code)).response.status).toBe(401);
    expect((await admin.query("SELECT count(*) FROM btc_sessions")).rows[0].count).toBe("0");
  });
  it("OTP: mailer lỗi → 503 không lộ chi tiết; Origin/Host chặn chéo site; 429 không gửi mail/tạo phiên", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    vi.mocked(mailer.send).mockRejectedValueOnce(new Error("smtp down btc1@example.com"));
    const failed = await sendCode(btc.email);
    expect(failed.status).toBe(503); expect(JSON.stringify(await failed.json())).not.toMatch(/smtp|btc1@/);
    for (const headers of [{ Origin: "http://evil.test" }, { Host: "evil.test" }, { Origin: "" }] as Record<string, string>[]) {
      expect((await sendCode(btc.email, headers)).status).toBe(403);
      expect((await POST(request("POST", { email: btc.email, code: "123456" }, undefined, headers))).status).toBe(403);
    }
    const { token } = await login(btc.email);
    expect((await DELETE(request("DELETE", undefined, token, { Origin: "http://evil.test" }))).status).toBe(403);
    expect((await LIST(request("GET", undefined, token, { "Sec-Fetch-Site": "cross-site" }))).status).toBe(403);
    vi.spyOn(btcLimiter, "take").mockReturnValue(42);
    const before = sent.length;
    const limited = await sendCode(btc.email);
    expect(limited.status).toBe(429); expect(limited.headers.get("retry-after")).toBe("42");
    expect((await POST(request("POST", { email: btc.email, code: "123456" }))).status).toBe(429);
    expect(sent.length).toBe(before);
    expect((await admin.query("SELECT count(*) FROM btc_sessions")).rows[0].count).toBe("1");
  });
  it("D-12: chỉ quản trị quản lý người dùng; thêm bằng email → người đó đăng nhập OTP thấy đúng event/quyền", async () => {
    const boss = await principal({}, "Quản trị", "admin");
    const member = await principal({ "force-dev": ["read"] });
    const adminSession = await login(boss.email); const memberSession = await login(member.email);
    for (const response of [await users(memberSession.token), await createUser({}, memberSession.token), await updateUser(boss.id, {}, memberSession.token)]) expect(response.status).toBe(403);
    for (const response of [await users(), await createUser({})]) expect(response.status).toBe(401);
    const created = await createUser({ email: "Minh.Anh@Example.com", displayName: "Trần Minh Anh", role: "member", memberships: [{ eventCode: "force-other", permissions: ["check_in", "report"] }] }, adminSession.token);
    expect(created.status).toBe(201);
    const { id } = (await created.json()).data;
    const listed = (await (await users(adminSession.token)).json()).data;
    expect(listed.principal).toEqual({ displayName: "Quản trị", email: boss.email, role: "admin" });
    expect(listed.users.find((user: { id: string }) => user.id === id)).toMatchObject({ email: "minh.anh@example.com", displayName: "Trần Minh Anh", role: "member", disabled: false,
      memberships: [{ eventCode: "force-other", eventName: expect.any(String), permissions: ["read", "check_in", "report"] }] });
    const minh = await login("minh.anh@example.com");
    expect((await (await list(minh.token)).json()).data.events.map((event: { eventCode: string }) => event.eventCode)).toEqual(["force-other"]);
    expect((await workspace("force-dev", minh.token)).status).toBe(403);
    const duplicate = await createUser({ email: "minh.anh@example.com", displayName: "Trùng", role: "member", memberships: [] }, adminSession.token);
    expect(duplicate.status).toBe(422); expect((await duplicate.json()).fieldErrors.email).toBeTruthy();
    const unknown = await createUser({ email: "x@example.com", displayName: "Không rõ", role: "member", memberships: [{ eventCode: "khong-co", permissions: ["read"] }] }, adminSession.token);
    expect(unknown.status).toBe(422); expect((await admin.query("SELECT count(*) FROM btc_principals WHERE email='x@example.com'")).rows[0].count).toBe("0");
    expect((await updateUser(id, { displayName: "Minh Anh", role: "member", disabled: false, memberships: [{ eventCode: "force-dev", permissions: ["read"] }] }, adminSession.token)).status).toBe(200);
    expect((await workspace("force-other", minh.token)).status).toBe(403); expect((await workspace("force-dev", minh.token)).status).toBe(200);
    expect((await updateUser(id, { displayName: "Minh Anh", role: "member", disabled: true, memberships: [] }, adminSession.token)).status).toBe(200);
    expect((await list(minh.token)).status).toBe(401);
    const before = sent.length; await skipCooldown(); await sendCode("minh.anh@example.com"); expect(sent.length).toBe(before);
    expect((await updateUser(id, { displayName: "Minh Anh", role: "member", disabled: false, memberships: [] }, adminSession.token)).status).toBe(200);
    expect((await login("minh.anh@example.com")).response.status).toBe(200);
    expect((await updateUser("999", { displayName: "Ai đó", role: "member", disabled: false, memberships: [] }, adminSession.token)).status).toBe(404);
    expect((await updateUser(id, { displayName: "Minh Anh", role: "member", disabled: false, memberships: [] }, adminSession.token, { Origin: "http://evil.test" })).status).toBe(403);
  });
  it("D-12: quản trị không tự khóa/tự hạ quyền; luôn còn ít nhất một quản trị hoạt động", async () => {
    const first = await principal({}, "Quản trị A", "admin"); const second = await principal({}, "Quản trị B", "admin");
    const session = await login(first.email);
    for (const body of [{ displayName: "Quản trị A", role: "member", disabled: false, memberships: [] }, { displayName: "Quản trị A", role: "admin", disabled: true, memberships: [] }])
      expect((await updateUser(first.id, body, session.token)).status).toBe(422);
    expect((await updateUser(second.id, { displayName: "Quản trị B", role: "member", disabled: false, memberships: [] }, session.token)).status).toBe(200);
    // Lượt sửa song song/cũ không được bỏ quản trị hoạt động cuối cùng (kiểm ở tầng store, rollback toàn bộ).
    expect(await btcStore.updateUser(first.id, { displayName: "Quản trị A", role: "member", disabled: false, memberships: [{ eventCode: "force-dev", permissions: ["read"] }] })).toBe("last_admin");
    expect((await admin.query("SELECT role, disabled_at FROM btc_principals WHERE id=$1", [first.id])).rows[0]).toEqual({ role: "admin", disabled_at: null });
    expect((await admin.query("SELECT count(*) FROM event_memberships WHERE principal_id=$1", [first.id])).rows[0].count).toBe("0");
    expect((await list(session.token)).status).toBe(200);
  });
  it("D-13: tab Người đăng ký chỉ trả hồ sơ của đúng event, tìm/lọc, không lộ hash; thành viên ngoài phân công bị chặn", async () => {
    const reader = await principal({ "force-dev": ["read"] });
    const outsider = await principal({ "force-other": ["read"] });
    const { token } = await login(reader.email); const other = await login(outsider.email);
    const get = (code: string, query = "", value?: string) => REGISTRATIONS(new Request(`${origin}/api/btc/events/${code}/registrations${query}`, { headers: { Host: "127.0.0.1:3100", ...(value ? { Cookie: `force_btc=${value}` } : {}) } }), context(code));
    const { rows: expected } = await admin.query("SELECT r.display_code, r.name, r.normalized_email, r.status FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.public_code='force-dev' ORDER BY r.created_at DESC, r.id DESC");
    const all = (await (await get("force-dev", "", token)).json()).data;
    expect(all.eventTotal).toBe(expected.length); expect(all.matched).toBe(expected.length);
    expect(all.registrations.map((row: { displayCode: string }) => row.displayCode)).toEqual(expected.slice(0, all.limit).map((row) => row.display_code));
    expect(JSON.stringify(all)).not.toMatch(/access_secret|accessSecret|version|event_id/);
    if (expected.length) {
      const sample = expected[0];
      for (const q of [sample.display_code.toLowerCase(), sample.normalized_email.toUpperCase()]) {
        const found = (await (await get("force-dev", `?q=${encodeURIComponent(q)}`, token)).json()).data;
        expect(found.registrations.map((row: { displayCode: string }) => row.displayCode)).toContain(sample.display_code);
        expect(found.eventTotal).toBe(expected.length);
      }
      const byStatus = (await (await get("force-dev", `?status=${sample.status}`, token)).json()).data;
      expect(byStatus.matched).toBe(expected.filter((row) => row.status === sample.status).length);
      expect(byStatus.registrations.every((row: { status: string }) => row.status === sample.status)).toBe(true);
    }
    const none = (await (await get("force-dev", "?q=%25%25khong-ai-ten-nay", token)).json()).data;
    expect(none).toMatchObject({ matched: 0, registrations: [], eventTotal: expected.length });
    expect((await get("force-other", "", token)).status).toBe(403);
    expect((await get("force-dev", "", other.token)).status).toBe(403);
    expect((await get("force-dev")).status).toBe(401);
  });
  it("D-13: tab Ban tổ chức gồm quản trị đang hoạt động và thành viên của đúng event kèm quyền", async () => {
    const boss = await principal({}, "Quản trị", "admin");
    const door = await principal({ "force-dev": ["read", "check_in"] }, "Trực cửa");
    await principal({ "force-other": ["read"] }, "Sự kiện khác");
    const locked = await principal({ "force-dev": ["read"] }, "Đã khóa"); await admin.query("UPDATE btc_principals SET disabled_at=clock_timestamp() WHERE id=$1", [locked.id]);
    const { token } = await login(door.email);
    const team = (await (await TEAM(request("GET", undefined, token), context("force-dev"))).json()).data.team;
    expect(team).toEqual([
      { displayName: "Quản trị", email: boss.email, role: "admin", permissions: ["read", "check_in", "undo_check_in", "report", "export"] },
      { displayName: "Trực cửa", email: door.email, role: "member", permissions: ["read", "check_in"] },
    ]);
    expect((await TEAM(request("GET", undefined, token), context("force-other"))).status).toBe(403);
    expect((await TEAM(request("GET"), context("force-dev"))).status).toBe(401);
    const detail = (await (await workspace("force-dev", token)).json()).data.event;
    expect(detail).toMatchObject({ description: expect.any(String), acceptingRegistrations: expect.any(Boolean) });
  });
  it("D-14: Ban tổ chức tạo sự kiện → có trang công khai, mã không trùng; cộng tác viên/không phiên bị chặn; app role không sửa/xóa sự kiện", async () => {
    await admin.query("DELETE FROM events WHERE public_code LIKE 'hoi-thao-tich-hop%'");
    const boss = await principal({}, "Ban tổ chức", "admin"); const helper = await principal({ "force-dev": ["read"] });
    const session = await login(boss.email); const other = await login(helper.email);
    const body = { name: "Hội thảo tích hợp", description: "Mô tả hội thảo tích hợp.", startsAt: "2099-05-01T08:00", endsAt: "2099-05-01T11:30", location: "Hội trường B", acceptingRegistrations: false };
    try {
      const created = await CREATE_EVENT(request("POST", body, session.token));
      expect(created.status).toBe(201); expect((await created.json()).data).toEqual({ eventCode: "hoi-thao-tich-hop" });
      expect((await (await CREATE_EVENT(request("POST", body, session.token))).json()).data).toEqual({ eventCode: "hoi-thao-tich-hop-2" });
      const [row] = (await admin.query("SELECT name, starts_at, ends_at, timezone, accepting_registrations FROM events WHERE public_code='hoi-thao-tich-hop'")).rows;
      expect(row).toEqual({ name: "Hội thảo tích hợp", starts_at: new Date("2099-05-01T01:00:00Z"), ends_at: new Date("2099-05-01T04:30:00Z"), timezone: "Asia/Ho_Chi_Minh", accepting_registrations: false });
      expect((await PUBLIC_EVENT(new Request(`${origin}/api/events/hoi-thao-tich-hop`), context("hoi-thao-tich-hop"))).status).toBe(200);
      expect((await workspace("hoi-thao-tich-hop", session.token)).status).toBe(200);
      expect((await workspace("hoi-thao-tich-hop", other.token)).status).toBe(403);
      expect((await CREATE_EVENT(request("POST", body, other.token))).status).toBe(403);
      expect((await CREATE_EVENT(request("POST", body))).status).toBe(401);
      expect((await CREATE_EVENT(request("POST", body, session.token, { Origin: "http://evil.test" }))).status).toBe(403);
      const invalid = await CREATE_EVENT(request("POST", { ...body, startsAt: "2020-01-01T08:00" }, session.token));
      expect(invalid.status).toBe(422); expect((await invalid.json()).fieldErrors.startsAt).toBeTruthy();
      for (const sql of ["UPDATE events SET accepting_registrations=true", "UPDATE events SET name='x'", "DELETE FROM events WHERE public_code='hoi-thao-tich-hop'"])
        await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
    } finally { await admin.query("DELETE FROM events WHERE public_code LIKE 'hoi-thao-tich-hop%'"); }
  });
  it("app role: chỉ cột cần thiết; không tự gia hạn/sửa mã hoặc phiên, không xóa principal, không đổi email", async () => {
    const btc = await principal({ "force-dev": ["read"] });
    await login(btc.email);
    for (const sql of [
      "DELETE FROM btc_principals", "UPDATE btc_principals SET email='khac@example.com'", "UPDATE btc_principals SET created_at=clock_timestamp()",
      "UPDATE btc_login_codes SET expires_at=clock_timestamp()+interval '1 day'", "UPDATE btc_login_codes SET code_hash=repeat('a',64)", "DELETE FROM btc_login_codes",
      "INSERT INTO btc_login_codes(principal_id, code_hash, expires_at) VALUES (1, repeat('a',64), clock_timestamp()+interval '1 day')",
      "UPDATE btc_sessions SET expires_at=clock_timestamp()+interval '9 hours'", "UPDATE btc_sessions SET principal_id=principal_id", "DELETE FROM btc_sessions",
    ]) await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
    await expect(pool.query("INSERT INTO btc_sessions(token_hash, principal_id, expires_at) VALUES ($1, 1, clock_timestamp()+interval '1 day')", [randomBytes(32).toString("hex")])).rejects.toMatchObject({ code: "42501" });
  });
  it("script db:btc:admin tạo/nâng quản trị đầu tiên theo email; từ chối tham số sai", async () => {
    const run = (...args: string[]) => promisify(execFile)(process.execPath, ["scripts/btc-admin.mjs", "--test", ...args], { env: process.env });
    const { stdout } = await run("--email", "Ngan@Example.com", "--name", "Ngân");
    expect(stdout).toContain("ngan@example.com");
    const { token } = await login("ngan@example.com");
    expect((await (await list(token)).json()).data.principal).toEqual({ displayName: "Ngân", email: "ngan@example.com", role: "admin" });
    await admin.query("UPDATE btc_principals SET role='member', disabled_at=clock_timestamp() WHERE email='ngan@example.com'");
    await run("--email", "ngan@example.com", "--name", "Ngân");
    expect((await admin.query("SELECT role, disabled_at FROM btc_principals WHERE email='ngan@example.com'")).rows[0]).toEqual({ role: "admin", disabled_at: null });
    for (const args of [["--email", "sai", "--name", "Ngân"], ["--email", "a@example.com", "--name", "N"], ["--name", "Ngân"]]) await expect(run(...args)).rejects.toThrow();
    expect((await admin.query("SELECT count(*) FROM btc_principals")).rows[0].count).toBe("1");
  });
});
