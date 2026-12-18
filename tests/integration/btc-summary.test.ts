import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createRegistration } from "../../src/application/registrations";
import { computeEventSummary } from "../../src/domain/summary";
import { btcLimiter, ownerLimiter } from "../../src/infrastructure/create-limiter";
import { mailer, type MailMessage } from "../../src/infrastructure/mailer";
import { pool, store } from "../../src/infrastructure/postgres";
import { POST as SEND_CODE } from "../../app/api/btc/login-code/route";
import { POST as LOGIN_VERIFY } from "../../app/api/btc/session/route";
import { POST as CHECK_IN } from "../../app/api/btc/events/[eventCode]/check-in/route";
import { GET as SUMMARY } from "../../app/api/btc/events/[eventCode]/summary/route";
import { POST as OWNER_EXCHANGE } from "../../app/api/events/[eventCode]/owner-access/route";
import { POST as OWNER_CANCEL } from "../../app/api/events/[eventCode]/registration/cancel/route";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (
  process.env.TEST_DATABASE !== "true" ||
  !adminUrl.pathname.endsWith("_test") ||
  appUrl.host !== adminUrl.host ||
  appUrl.pathname !== adminUrl.pathname
) {
  throw new Error("Integration US-10 chỉ chạy trên DB _test riêng.");
}

const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const origin = "http://127.0.0.1:3100";
const eventContext = (eventCode = "force-dev") => ({ params: Promise.resolve({ eventCode }) });

function btcRequest(method: string, path: string, body?: unknown, token?: string) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      Host: "127.0.0.1:3100",
      Origin: origin,
      "Content-Type": "application/json",
      ...(token ? { Cookie: `force_btc=${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function ownerRequest(method: string, path: string, body?: unknown, token?: string) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      Host: "127.0.0.1:3100",
      Origin: origin,
      "Content-Type": "application/json",
      ...(token ? { Cookie: `force_owner=${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

let sent: MailMessage[] = [];
let seq = 0;

async function principal(events: Record<string, string[]>, role = "member") {
  const email = `btc-summary-${++seq}@example.com`;
  const { rows: [row] } = await admin.query(
    "INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id",
    [email, "BTC Báo cáo", role],
  );
  for (const [code, permissions] of Object.entries(events)) {
    await admin.query(
      "INSERT INTO event_memberships(principal_id, event_id, permissions) SELECT $1, id, $3 FROM events WHERE public_code = $2",
      [row.id, code, permissions],
    );
  }
  return email;
}

async function loginBtc(email: string) {
  await admin.query("UPDATE btc_login_codes SET created_at = created_at - interval '61 seconds', expires_at = expires_at - interval '61 seconds'");
  expect((await SEND_CODE(btcRequest("POST", "/api/btc/login-code", { email }))).status).toBe(200);
  const code = sent.at(-1)!.subject.match(/(\d{6})$/)![1];
  const response = await LOGIN_VERIFY(btcRequest("POST", "/api/btc/session", { email, code }));
  expect(response.status).toBe(200);
  return response.headers.get("set-cookie")!.match(/force_btc=([0-9a-f]{64})/)![1];
}

async function createOwnerRegistration(email = `sv${++seq}@example.test`, eventCode = "force-dev") {
  const secret = randomBytes(32).toString("hex");
  const receipt = await createRegistration(
    store,
    eventCode,
    { name: "Nguyễn Minh Anh", email, accessSecret: secret, requestKey: randomUUID() },
    randomUUID(),
  );
  const response = await OWNER_EXCHANGE(
    ownerRequest("POST", `/api/events/${eventCode}/owner-access`, { accessCode: `${receipt.registrationId}.${secret}` }),
    eventContext(eventCode),
  );
  const ownerToken = response.headers.get("set-cookie")!.match(/force_owner=([0-9a-f]{64})/)![1];
  return { ...receipt, secret, ownerToken };
}

beforeEach(async () => {
  vi.spyOn(btcLimiter, "take").mockReturnValue(null);
  vi.spyOn(ownerLimiter, "take").mockReturnValue(null);
  sent = [];
  seq = 0;
  vi.spyOn(mailer, "send").mockImplementation(async (message) => {
    sent.push(message);
  });
  await admin.query(
    "TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY",
  );
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
});

afterAll(async () => {
  vi.restoreAllMocks();
  await admin.end();
  await pool.end();
});

describe("US-10 integration: summary snapshot và tính toán BR-12", () => {
  it("AC-10.1 & AC-10.2: fixture 2 registered, 1 checked, 1 cancelled -> tổng 4, còn hiệu lực 3, tỷ lệ 33%", async () => {
    const email = await principal({ "force-dev": ["read", "check_in", "report"] });
    const token = await loginBtc(email);

    const s1 = await createOwnerRegistration("sv1@example.test");
    const s2 = await createOwnerRegistration("sv2@example.test");
    const s3 = await createOwnerRegistration("sv3@example.test");
    const s4 = await createOwnerRegistration("sv4@example.test");

    const checkRes = await CHECK_IN(
      btcRequest("POST", "/api/btc/events/force-dev/check-in", {
        registrationId: s3.registrationId,
        expectedVersion: 1,
        requestKey: randomUUID(),
      }, token),
      eventContext("force-dev"),
    );
    expect(checkRes.status).toBe(200);

    const cancelRes = await OWNER_CANCEL(
      ownerRequest("POST", "/api/events/force-dev/registration/cancel", {
        expectedVersion: 1,
        requestKey: randomUUID(),
      }, s4.ownerToken),
      eventContext("force-dev"),
    );
    expect(cancelRes.status).toBe(200);

    const res1 = await SUMMARY(btcRequest("GET", "/api/btc/events/force-dev/summary", undefined, token), eventContext("force-dev"));
    const res2 = await SUMMARY(btcRequest("GET", "/api/btc/events/force-dev/summary", undefined, token), eventContext("force-dev"));
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);

    const json1 = await res1.json();
    const json2 = await res2.json();
    expect(json1.data).toEqual(json2.data);
    expect(json1.data).toEqual({ total: 4, registered: 2, checked: 1, cancelled: 1 });

    const metrics = computeEventSummary(json1.data);
    expect(metrics.counts).toEqual({ registered: 2, checked: 1, cancelled: 1, total: 4, active: 3 });
    expect(metrics.attendanceRatePercent).toBe(33);
    expect(metrics.hasActiveRegistrations).toBe(true);
    expect(metrics.zeroDenominatorLabel).toBeNull();
    expect(s1.status).toBe("registered");
    expect(s2.status).toBe("registered");
  });

  it("AC-10.2: mẫu số 0 khi sự kiện chưa có hồ sơ -> 0% kèm nhãn mẫu số 0", async () => {
    const email = await principal({ "force-dev": ["read", "report"] });
    const token = await loginBtc(email);

    const res = await SUMMARY(btcRequest("GET", "/api/btc/events/force-dev/summary", undefined, token), eventContext("force-dev"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toEqual({ total: 0, registered: 0, checked: 0, cancelled: 0 });

    const metrics = computeEventSummary(json.data);
    expect(metrics.attendanceRatePercent).toBe(0);
    expect(metrics.hasActiveRegistrations).toBe(false);
    expect(metrics.zeroDenominatorLabel).toBe("Không có đăng ký còn hiệu lực");
  });

  it("AC-10.3: chưa đăng nhập hoặc thiếu quyền report -> 401/403, không rò số liệu", async () => {
    const unauth = await SUMMARY(btcRequest("GET", "/api/btc/events/force-dev/summary"), eventContext("force-dev"));
    expect(unauth.status).toBe(401);

    const email = await principal({ "force-dev": ["read"] });
    const noReportToken = await loginBtc(email);
    const forbidden = await SUMMARY(btcRequest("GET", "/api/btc/events/force-dev/summary", undefined, noReportToken), eventContext("force-dev"));
    expect(forbidden.status).toBe(403);
    const body = await forbidden.json();
    expect(body).not.toHaveProperty("data");
  });
});
