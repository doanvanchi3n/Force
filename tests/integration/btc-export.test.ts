import { randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createRegistration } from "../../src/application/registrations";
import { EXPORT_COLUMNS } from "../../src/contracts/export";
import { serializeExportCsv } from "../../src/domain/export";
import { btcLimiter, ownerLimiter } from "../../src/infrastructure/create-limiter";
import { exportLimiter } from "../../src/infrastructure/export";
import { mailer, type MailMessage } from "../../src/infrastructure/mailer";
import { pool, store } from "../../src/infrastructure/postgres";
import { POST as SEND_CODE } from "../../app/api/btc/login-code/route";
import { POST as LOGIN_VERIFY } from "../../app/api/btc/session/route";
import { POST as CHECK_IN } from "../../app/api/btc/events/[eventCode]/check-in/route";
import { POST as PREPARE_EXPORT } from "../../app/api/btc/events/[eventCode]/exports/route";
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
  throw new Error("Integration US-11 chỉ chạy trên DB _test riêng.");
}

const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const origin = "http://127.0.0.1:3100";
const eventContext = (eventCode = "force-dev") => ({ params: Promise.resolve({ eventCode }) });

function btcRequest(
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  headersExtra?: Record<string, string>,
) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      Host: "127.0.0.1:3100",
      Origin: origin,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Cookie: `force_btc=${token}` } : {}),
      ...headersExtra,
    },
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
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
  const email = `btc-export-${++seq}@example.com`;
  const { rows: [row] } = await admin.query(
    "INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id",
    [email, "BTC Xuất Báo Cáo", role],
  );
  for (const [code, permissions] of Object.entries(events)) {
    await admin.query(
      "INSERT INTO event_memberships(principal_id, event_id, permissions) SELECT $1, id, $3 FROM events WHERE public_code = $2",
      [row.id, code, permissions],
    );
  }
  return { id: String(row.id), email };
}

async function loginBtc(email: string) {
  await admin.query(
    "UPDATE btc_login_codes SET created_at = created_at - interval '61 seconds', expires_at = expires_at - interval '61 seconds'",
  );
  expect((await SEND_CODE(btcRequest("POST", "/api/btc/login-code", { email }))).status).toBe(200);
  const code = sent.at(-1)!.subject.match(/(\d{6})$/)![1];
  const response = await LOGIN_VERIFY(btcRequest("POST", "/api/btc/session", { email, code }));
  expect(response.status).toBe(200);
  return response.headers.get("set-cookie")!.match(/force_btc=([0-9a-f]{64})/)![1];
}

async function createOwnerRegistration(name: string, email: string, eventCode = "force-dev") {
  const secret = randomBytes(32).toString("hex");
  const receipt = await createRegistration(
    store,
    eventCode,
    { name, email, accessSecret: secret, requestKey: randomUUID() },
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
  vi.spyOn(exportLimiter, "take").mockReturnValue(null);
  sent = [];
  seq = 0;
  vi.spyOn(mailer, "send").mockImplementation(async (message) => {
    sent.push(message);
  });
  await admin.query(
    "TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY",
  );
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
  await admin.query(
    `INSERT INTO events(public_code, name, description, starts_at, ends_at, timezone, location)
     SELECT 'force-other', 'Sự kiện khác', description, starts_at, ends_at, timezone, 'Phòng B'
     FROM events WHERE public_code = 'force-dev'
     ON CONFLICT (public_code) DO NOTHING`,
  );
});

afterAll(async () => {
  vi.restoreAllMocks();
  await admin.end();
  await pool.end();
});

describe("US-11 integration: PrepareExport snapshot, CSV an toàn và kiểm quyền", () => {
  it("AC-11.1: trả 4 cột core, toàn bộ 3 trạng thái gồm đã hủy theo ORDER BY id ASC và bất biến khi DB đổi sau preview", async () => {
    const { email } = await principal({ "force-dev": ["read", "check_in", "export"] });
    const token = await loginBtc(email);

    const s1 = await createOwnerRegistration("Nguyễn Minh Anh", "sv1@example.test");
    const s2 = await createOwnerRegistration("Trần Quốc Bảo", "sv2@example.test");
    const s3 = await createOwnerRegistration("Lê Thị Cúc", "sv3@example.test");

    expect(
      (
        await CHECK_IN(
          btcRequest(
            "POST",
            "/api/btc/events/force-dev/check-in",
            { registrationId: s2.registrationId, expectedVersion: 1, requestKey: randomUUID() },
            token,
          ),
          eventContext("force-dev"),
        )
      ).status,
    ).toBe(200);

    expect(
      (
        await OWNER_CANCEL(
          ownerRequest(
            "POST",
            "/api/events/force-dev/registration/cancel",
            { expectedVersion: 1, requestKey: randomUUID() },
            s3.ownerToken,
          ),
          eventContext("force-dev"),
        )
      ).status,
    ).toBe(200);

    const res1 = await PREPARE_EXPORT(
      btcRequest("POST", "/api/btc/events/force-dev/exports", {}, token),
      eventContext("force-dev"),
    );
    expect(res1.status).toBe(200);
    expect(res1.headers.get("cache-control")).toBe("no-store, private");
    const body1 = await res1.json();

    expect(body1.data.columns).toEqual(EXPORT_COLUMNS);
    expect(body1.data.rowCount).toBe(3);
    expect(body1.data.rows).toEqual([
      { displayCode: s1.displayCode, name: "Nguyễn Minh Anh", email: "sv1@example.test", statusLabel: "Đã đăng ký" },
      { displayCode: s2.displayCode, name: "Trần Quốc Bảo", email: "sv2@example.test", statusLabel: "Đã tham dự" },
      { displayCode: s3.displayCode, name: "Lê Thị Cúc", email: "sv3@example.test", statusLabel: "Đã hủy" },
    ]);
    expect(body1.data.csv).toBe(serializeExportCsv(body1.data.rows));

    // Thay đổi DB sau lần preview 1
    await createOwnerRegistration("Phạm Đức Dũng", "sv4@example.test");

    // Snapshot 1 giữ nguyên, gọi PrepareExport lần 2 mới có 4 bản ghi
    expect(body1.data.rowCount).toBe(3);
    const res2 = await PREPARE_EXPORT(
      btcRequest("POST", "/api/btc/events/force-dev/exports", {}, token),
      eventContext("force-dev"),
    );
    expect(res2.status).toBe(200);
    const body2 = await res2.json();
    expect(body2.data.rowCount).toBe(4);
    expect(body2.data.rows[3].name).toBe("Phạm Đức Dũng");
  });

  it("AC-11.2: vô hiệu hóa công thức sau khoảng trắng, escape quote/comma, không lộ secret hay PII trong log", async () => {
    const { email } = await principal({ "force-dev": ["read", "export"] });
    const token = await loginBtc(email);
    const created = await createOwnerRegistration('=SUM(A1), "Lan"', "+formula@example.test");

    // Chèn thêm khoảng trắng dẫn đầu trong DB để kiểm ca công thức sau khoảng trắng
    await admin.query("UPDATE registrations SET name = $1 WHERE id = $2", [
      '  =SUM(A1), "Lan"',
      created.registrationId,
    ]);

    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const res = await PREPARE_EXPORT(
      btcRequest("POST", "/api/btc/events/force-dev/exports", {}, token),
      eventContext("force-dev"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.data.rows[0].name).toBe('\'  =SUM(A1), "Lan"');
    expect(body.data.rows[0].email).toBe("'+formula@example.test");
    expect(body.data.csv).toContain(`"${created.displayCode}","'  =SUM(A1), ""Lan""","'+formula@example.test","Đã đăng ký"`);

    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain(created.secret);
    expect(serialized).not.toContain("access_secret_hash");
    expect(serialized).not.toContain(token);

    const exportLog = infoSpy.mock.calls.map((args) => String(args[0])).find((line) => line.includes("prepare_export"));
    expect(exportLog).toBeDefined();
    expect(exportLog).not.toContain("SUM(A1)");
    expect(exportLog).not.toContain("formula@example.test");
    expect(exportLog).not.toContain(token);
  });

  it("AC-11.3: sự kiện rỗng chỉ trả tiêu đề; kiểm 401/403/422/429 trực tiếp", async () => {
    const { email: exportEmail } = await principal({ "force-dev": ["read", "export"] });
    const exportToken = await loginBtc(exportEmail);

    // Rỗng -> 0 bản ghi, CSV chỉ header
    const emptyRes = await PREPARE_EXPORT(
      btcRequest("POST", "/api/btc/events/force-dev/exports", {}, exportToken),
      eventContext("force-dev"),
    );
    expect(emptyRes.status).toBe(200);
    const emptyBody = await emptyRes.json();
    expect(emptyBody.data.rowCount).toBe(0);
    expect(emptyBody.data.rows).toEqual([]);
    expect(emptyBody.data.csv).toBe('"Mã đăng ký","Họ và tên","Email","Trạng thái"');

    // Chưa đăng nhập -> 401
    expect(
      (await PREPARE_EXPORT(btcRequest("POST", "/api/btc/events/force-dev/exports", {}), eventContext("force-dev")))
        .status,
    ).toBe(401);

    // Chỉ có read + report (thiếu export) -> 403
    const { email: reportOnlyEmail } = await principal({ "force-dev": ["read", "report"] });
    const reportOnlyToken = await loginBtc(reportOnlyEmail);
    const noExportRes = await PREPARE_EXPORT(
      btcRequest("POST", "/api/btc/events/force-dev/exports", {}, reportOnlyToken),
      eventContext("force-dev"),
    );
    expect(noExportRes.status).toBe(403);
    expect(await noExportRes.json()).not.toHaveProperty("data");

    // Có export ở force-dev nhưng gọi sang sự kiện khác hoặc không tồn tại -> cùng 403
    expect(
      (
        await PREPARE_EXPORT(
          btcRequest("POST", "/api/btc/events/force-other/exports", {}, exportToken),
          eventContext("force-other"),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await PREPARE_EXPORT(
          btcRequest("POST", "/api/btc/events/khong-ton-tai/exports", {}, exportToken),
          eventContext("khong-ton-tai"),
        )
      ).status,
    ).toBe(403);

    // Cross-origin -> 403
    expect(
      (
        await PREPARE_EXPORT(
          btcRequest("POST", "/api/btc/events/force-dev/exports", {}, exportToken, {
            Origin: "https://evil.example",
          }),
          eventContext("force-dev"),
        )
      ).status,
    ).toBe(403);

    // Raw JSON sai cú pháp -> 422
    expect(
      (
        await PREPARE_EXPORT(
          btcRequest("POST", "/api/btc/events/force-dev/exports", "{invalid", exportToken),
          eventContext("force-dev"),
        )
      ).status,
    ).toBe(422);

    // Rate limit -> 429 + Retry-After
    vi.spyOn(exportLimiter, "take").mockReturnValueOnce(17);
    const limitedRes = await PREPARE_EXPORT(
      btcRequest("POST", "/api/btc/events/force-dev/exports", {}, exportToken),
      eventContext("force-dev"),
    );
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get("retry-after")).toBe("17");
  });
});
