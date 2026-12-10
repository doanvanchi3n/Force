import { randomBytes } from "node:crypto";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hashToken } from "../../src/application/owner-access";
import { pool } from "../../src/infrastructure/postgres";
import { btcLimiter } from "../../src/infrastructure/create-limiter";
import { mailer, type MailMessage } from "../../src/infrastructure/mailer";
import { POST as LOGIN_VERIFY } from "../../app/api/btc/session/route";
import { POST as SEND_CODE } from "../../app/api/btc/login-code/route";
import { GET as REGISTRATIONS } from "../../app/api/btc/events/[eventCode]/registrations/route";
import { GET as REGISTRATION_DETAIL } from "../../app/api/btc/events/[eventCode]/registrations/[displayCode]/route";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) {
  throw new Error("Integration US-07 chỉ chạy trên DB _test riêng.");
}

const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const origin = "http://127.0.0.1:3100";
const listContext = (eventCode: string) => ({ params: Promise.resolve({ eventCode }) });
const detailContext = (eventCode: string, displayCode: string) => ({ params: Promise.resolve({ eventCode, displayCode }) });

function jsonRequest(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      Host: "127.0.0.1:3100",
      Origin: origin,
      "Content-Type": "application/json",
      ...(token ? { Cookie: `force_btc=${token}` } : {}),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

let sent: MailMessage[] = [];
let seq = 0;

async function principal(events: Record<string, string[]>, role = "member", name = "BTC Thử") {
  const email = `btc${++seq}@example.com`;
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(email, display_name, role) VALUES ($1,$2,$3) RETURNING id", [email, name, role]);
  for (const [code, permissions] of Object.entries(events)) {
    await admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$3 FROM events WHERE public_code=$2", [row.id, code, permissions]);
  }
  return { id: String(row.id), email };
}

async function login(email: string) {
  await admin.query("UPDATE btc_login_codes SET created_at=created_at-interval '61 seconds', expires_at=expires_at-interval '61 seconds'");
  const before = sent.length;
  expect((await SEND_CODE(jsonRequest("POST", "/api/btc/login-code", { email }))).status).toBe(200);
  expect(sent.length).toBe(before + 1);
  const code = sent.at(-1)!.subject.match(/(\d{6})$/)![1];
  const response = await LOGIN_VERIFY(jsonRequest("POST", "/api/btc/session", { email, code }));
  expect(response.status).toBe(200);
  return response.headers.get("set-cookie")!.match(/force_btc=([0-9a-f]{64})/)![1];
}

async function seedRegistration(eventCode: string, name: string, email: string, status: "registered" | "checked" | "cancelled" = "registered") {
  const secretHash = randomBytes(32).toString("hex");
  const { rows: [row] } = await admin.query(
    `INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash, status, version, checked_at)
     SELECT id, $2, $3, $4, $5, CASE WHEN $5 = 'registered' THEN 1 ELSE 2 END, CASE WHEN $5 = 'checked' THEN clock_timestamp() ELSE NULL END
     FROM events WHERE public_code = $1
     RETURNING id, display_code, status, version`,
    [eventCode, name, email.toLowerCase(), secretHash, status],
  );
  return { id: String(row.id), displayCode: row.display_code as string, status: row.status as string, version: row.version as number, secretHash };
}

const getList = (eventCode: string, query = "", token?: string, headers: Record<string, string> = {}) =>
  REGISTRATIONS(
    new Request(`${origin}/api/btc/events/${eventCode}/registrations${query}`, {
      headers: { Host: "127.0.0.1:3100", ...(token ? { Cookie: `force_btc=${token}` } : {}), ...headers },
    }),
    listContext(eventCode),
  );

const getDetail = (eventCode: string, displayCode: string, token?: string, headers: Record<string, string> = {}) =>
  REGISTRATION_DETAIL(
    new Request(`${origin}/api/btc/events/${eventCode}/registrations/${encodeURIComponent(displayCode)}`, {
      headers: { Host: "127.0.0.1:3100", ...(token ? { Cookie: `force_btc=${token}` } : {}), ...headers },
    }),
    detailContext(eventCode, displayCode),
  );

beforeEach(async () => {
  vi.spyOn(btcLimiter, "take").mockReturnValue(null);
  sent = [];
  seq = 0;
  vi.spyOn(mailer, "send").mockImplementation(async (message) => { sent.push(message); });
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other','Sự kiện B hư cấu',description,starts_at,ends_at,timezone,'Phòng B bí mật' FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});

afterAll(async () => {
  vi.restoreAllMocks();
  await admin.end();
  await pool.end();
});

describe("US-07 tìm/lọc và chi tiết người đăng ký trên DB _test", () => {
  it("AC-07.1/07.2: phân biệt sự kiện rỗng vs không khớp; tìm tên/email/mã có %/_ kết hợp lọc trạng thái", async () => {
    const reader = await principal({ "force-dev": ["read"] });
    const token = await login(reader.email);

    const emptyRes = await getList("force-dev", "", token);
    expect(emptyRes.status).toBe(200);
    expect((await emptyRes.json()).data).toEqual({ registrations: [], matched: 0, eventTotal: 0, limit: 500 });

    const r1 = await seedRegistration("force-dev", "Nguyễn Ngọc Lan", "lan.nguyen@example.test", "registered");
    const r2 = await seedRegistration("force-dev", "Trần 100%_Minh", "minh_100%@example.test", "checked");
    const r3 = await seedRegistration("force-dev", "Lê Hủy", "huy@example.test", "cancelled");
    await seedRegistration("force-other", "Người Sự Kiện B", "lan.nguyen@example.test", "registered");

    const noMatch = await getList("force-dev", "?q=khong-ton-tai", token);
    expect((await noMatch.json()).data).toEqual({ registrations: [], matched: 0, eventTotal: 3, limit: 500 });

    const escapeWildcard = await getList("force-dev", `?q=${encodeURIComponent("100%_")}`, token);
    const escapedData = (await escapeWildcard.json()).data;
    expect(escapedData.matched).toBe(1);
    expect(escapedData.eventTotal).toBe(3);
    expect(escapedData.registrations.map((row: { displayCode: string }) => row.displayCode)).toEqual([r2.displayCode]);

    const byCodeAndStatus = await getList("force-dev", `?q=${r1.displayCode.toLowerCase()}&status=registered`, token);
    const byCodeData = (await byCodeAndStatus.json()).data;
    expect(byCodeData.matched).toBe(1);
    expect(byCodeData.registrations[0]).toMatchObject({ displayCode: r1.displayCode, name: "Nguyễn Ngọc Lan", email: "lan.nguyen@example.test", status: "registered" });

    const weirdStatus = await getList("force-dev", "?status=unknown_state", token);
    expect((await weirdStatus.json()).data.matched).toBe(3);

    const combinedMismatch = await getList("force-dev", `?q=${encodeURIComponent("Lan")}&status=checked`, token);
    expect((await combinedMismatch.json()).data).toEqual({ registrations: [], matched: 0, eventTotal: 3, limit: 500 });

    const allJson = JSON.stringify((await (await getList("force-dev", "", token)).json()).data);
    expect(allJson).not.toMatch(/access_secret|accessSecret|version|event_id|Người Sự Kiện B/);
    expect(allJson).toContain(r3.displayCode);
  });

  it("AC-07.3: endpoint chi tiết trả BtcRegistrationDetail, không auto check-in, không lộ secret", async () => {
    const reader = await principal({ "force-dev": ["read"] });
    const adminUser = await principal({}, "admin", "Quản trị");
    const token = await login(reader.email);
    const adminToken = await login(adminUser.email);

    const reg = await seedRegistration("force-dev", "Phạm Gia Huy", "giahuy@example.test", "registered");
    const checked = await seedRegistration("force-dev", "Vũ Mai", "mai@example.test", "checked");
    const otherReg = await seedRegistration("force-other", "Khách Event B", "khachb@example.test", "registered");

    const res = await getDetail("force-dev", reg.displayCode.toLowerCase(), token);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store, private");
    const body = (await res.json()).data;
    expect(body).toEqual({
      registrationId: reg.id,
      displayCode: reg.displayCode,
      eventCode: "force-dev",
      name: "Phạm Gia Huy",
      email: "giahuy@example.test",
      status: "registered",
      version: 1,
      createdAt: expect.any(String),
      checkedAt: null,
    });
    expect(JSON.stringify(body)).not.toContain(reg.secretHash);
    expect(JSON.stringify(body)).not.toMatch(/access_secret|accessSecret|event_id|eventId/);

    const checkedBody = (await (await getDetail("force-dev", checked.displayCode, token)).json()).data;
    expect(checkedBody).toMatchObject({ displayCode: checked.displayCode, status: "checked", version: 2 });
    expect(checkedBody.checkedAt).toEqual(expect.any(String));

    // Đọc chi tiết không đổi status/version và không tạo audit entry.
    const [dbRow] = (await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [reg.id])).rows;
    expect(dbRow).toEqual({ status: "registered", version: 1, checked_at: null });
    expect((await admin.query("SELECT count(*) FROM audit_entries")).rows[0].count).toBe("0");

    // Mã thuộc event khác hoặc không tồn tại → 404.
    expect((await getDetail("force-dev", otherReg.displayCode, token)).status).toBe(404);
    expect((await getDetail("force-dev", "FORCE-999", token)).status).toBe(404);

    // Admin đọc được cả event B.
    expect((await getDetail("force-other", otherReg.displayCode, adminToken)).status).toBe(200);
  });

  it("AC-07.3 bảo mật: 422 sai mã, 401 hết phiên/thiếu cookie, 403 sai event/cross-site không lộ dữ liệu", async () => {
    const reader = await principal({ "force-dev": ["read"] });
    const outsider = await principal({ "force-other": ["read"] });
    const token = await login(reader.email);
    const otherToken = await login(outsider.email);
    const otherReg = await seedRegistration("force-other", "Bí Mật B", "secretb@example.test", "registered");
    const reg = await seedRegistration("force-dev", "An", "an@example.test", "registered");

    for (const bad of ["FORCE-abc", "FORCE-000", "FORCE-1", "001"]) {
      const res = await getDetail("force-dev", bad, token);
      expect(res.status).toBe(422);
      expect((await res.json()).code).toBe("VALIDATION");
    }

    for (const [eventCode, code, t] of [
      ["force-other", otherReg.displayCode, token],
      ["khong-ton-tai", reg.displayCode, token],
      ["force-dev", reg.displayCode, otherToken],
    ] as const) {
      const res = await getDetail(eventCode, code, t);
      expect(res.status).toBe(403);
      expect(JSON.stringify(await res.json())).not.toMatch(/Bí Mật B|secretb|an@example/);
    }

    expect((await getDetail("force-dev", reg.displayCode, token, { "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
    expect((await getDetail("force-dev", reg.displayCode)).status).toBe(401);
    expect((await getDetail("force-dev", "FORCE-abc")).status).toBe(401);

    await admin.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1", [hashToken(token)]);
    expect((await getDetail("force-dev", reg.displayCode, token)).status).toBe(401);
  });
});
