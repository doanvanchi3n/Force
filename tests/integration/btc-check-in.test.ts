import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { checkInFingerprint } from "../../src/application/btc-access";
import { cancelFingerprint, hashToken } from "../../src/application/owner-access";
import { createRegistration } from "../../src/application/registrations";
import { PostgresBtcAccessStore } from "../../src/infrastructure/btc-access";
import { btcLimiter, ownerLimiter } from "../../src/infrastructure/create-limiter";
import { mailer, type MailMessage } from "../../src/infrastructure/mailer";
import { PostgresOwnerAccessStore } from "../../src/infrastructure/owner-access";
import { pool, store } from "../../src/infrastructure/postgres";
import { POST as SEND_CODE } from "../../app/api/btc/login-code/route";
import { POST as LOGIN_VERIFY } from "../../app/api/btc/session/route";
import { POST as CHECK_IN } from "../../app/api/btc/events/[eventCode]/check-in/route";
import { POST as UNDO_CHECK_IN } from "../../app/api/btc/events/[eventCode]/undo-check-in/route";
import { GET as REGISTRATIONS } from "../../app/api/btc/events/[eventCode]/registrations/route";
import { GET as REGISTRATION_DETAIL } from "../../app/api/btc/events/[eventCode]/registrations/[displayCode]/route";
import { GET as SUMMARY } from "../../app/api/btc/events/[eventCode]/summary/route";
import { POST as OWNER_EXCHANGE } from "../../app/api/events/[eventCode]/owner-access/route";
import { GET as OWN_GET } from "../../app/api/events/[eventCode]/registration/route";
import { POST as OWNER_CANCEL } from "../../app/api/events/[eventCode]/registration/cancel/route";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) {
  throw new Error("Integration US-08 chỉ chạy trên DB _test riêng.");
}

const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
const origin = "http://127.0.0.1:3100";
const eventContext = (eventCode = "force-dev") => ({ params: Promise.resolve({ eventCode }) });
const detailContext = (eventCode: string, displayCode: string) => ({ params: Promise.resolve({ eventCode, displayCode }) });

function btcRequest(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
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

function ownerRequest(method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      Host: "127.0.0.1:3100",
      Origin: origin,
      "Content-Type": "application/json",
      ...(token ? { Cookie: `force_owner=${token}` } : {}),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

let sent: MailMessage[] = [];
let seq = 0;

async function principal(events: Record<string, string[]>, role = "member", name = "BTC Trực cửa") {
  const email = `btc-checkin-${++seq}@example.com`;
  const { rows: [row] } = await admin.query(
    "INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id",
    [email, name, role],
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
  await admin.query("UPDATE btc_login_codes SET created_at = created_at - interval '61 seconds', expires_at = expires_at - interval '61 seconds'");
  const before = sent.length;
  expect((await SEND_CODE(btcRequest("POST", "/api/btc/login-code", { email }))).status).toBe(200);
  expect(sent.length).toBe(before + 1);
  const code = sent.at(-1)!.subject.match(/(\d{6})$/)![1];
  const response = await LOGIN_VERIFY(btcRequest("POST", "/api/btc/session", { email, code }));
  expect(response.status).toBe(200);
  return response.headers.get("set-cookie")!.match(/force_btc=([0-9a-f]{64})/)![1];
}

async function createOwnerRegistration(email = `sv${++seq}@example.test`, eventCode = "force-dev") {
  const secret = randomBytes(32).toString("hex");
  const receipt = await createRegistration(store, eventCode, { name: "Nguyễn Minh Anh", email, accessSecret: secret, requestKey: randomUUID() }, randomUUID());
  const response = await OWNER_EXCHANGE(ownerRequest("POST", `/api/events/${eventCode}/owner-access`, { accessCode: `${receipt.registrationId}.${secret}` }), eventContext(eventCode));
  const ownerToken = response.headers.get("set-cookie")!.match(/force_owner=([0-9a-f]{64})/)![1];
  return { ...receipt, secret, ownerToken };
}

const checkIn = (token: string | undefined, body: unknown, eventCode = "force-dev", headers: Record<string, string> = {}) =>
  CHECK_IN(btcRequest("POST", `/api/btc/events/${eventCode}/check-in`, body, token, headers), eventContext(eventCode));
const undoCheckIn = (token: string | undefined, body: unknown, eventCode = "force-dev", headers: Record<string, string> = {}) =>
  UNDO_CHECK_IN(btcRequest("POST", `/api/btc/events/${eventCode}/undo-check-in`, body, token, headers), eventContext(eventCode));

beforeEach(async () => {
  vi.spyOn(btcLimiter, "take").mockReturnValue(null);
  vi.spyOn(ownerLimiter, "take").mockReturnValue(null);
  sent = [];
  seq = 0;
  vi.spyOn(mailer, "send").mockImplementation(async (message) => { sent.push(message); });
  await admin.query("DROP TRIGGER IF EXISTS fail_checkin_audit ON audit_entries; DROP TRIGGER IF EXISTS fail_checkin_receipt ON command_receipts; DROP TRIGGER IF EXISTS fail_undo_audit ON audit_entries; DROP TRIGGER IF EXISTS fail_undo_receipt ON command_receipts; DROP FUNCTION IF EXISTS test_fail_undo_audit(); DROP FUNCTION IF EXISTS test_fail_undo_receipt()");
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
  await admin.query("INSERT INTO events(public_code, name, description, starts_at, ends_at, timezone, location, accepting_registrations) SELECT 'force-other', 'Sự kiện B hư cấu', description, starts_at, ends_at, timezone, 'Phòng B', true FROM events WHERE public_code = 'force-dev' ON CONFLICT (public_code) DO UPDATE SET accepting_registrations = true");
});

afterAll(async () => {
  vi.restoreAllMocks();
  await admin.end();
  await pool.end();
});

describe("US-08 ghi nhận tham dự đúng một lần qua PostgreSQL và API trực tiếp", () => {
  it("AC-08.1: check-in hợp lệ chuyển registered → checked, version+1, checked_at khớp chính xác audit.occurred_at, đồng bộ S06/S05/Summary/S03", async () => {
    const door = await principal({ "force-dev": ["read", "check_in", "report"] });
    const btcToken = await loginBtc(door.email);
    const sv = await createOwnerRegistration("lan.sv@example.test");

    // Sự kiện đóng nhận đăng ký mới vẫn cho phép check-in người đã đăng ký tại cửa.
    await admin.query("UPDATE events SET accepting_registrations = false WHERE public_code = 'force-dev'");

    const requestKey = randomUUID();
    const res = await checkIn(btcToken, { registrationId: sv.registrationId, expectedVersion: 1, requestKey });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store, private");
    const json = await res.json();
    expect(json.data).toEqual({
      registrationId: sv.registrationId,
      displayCode: sv.displayCode,
      status: "checked",
      version: 2,
      checkedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
    });
    const rawResponse = JSON.stringify(json);
    expect(rawResponse).not.toMatch(/Nguyễn Minh Anh|lan\.sv@example\.test|principalId|[0-9a-f]{64}/);

    // Đối chiếu mức PostgreSQL: checked_at và audit_entries.occurred_at khớp chính xác tới từng microsecond.
    const { rows: [joined] } = await admin.query(
      `SELECT r.status, r.version, r.checked_at, a.actor_id, a.action, a.previous_status, a.next_status, a.occurred_at, a.request_id,
              (r.checked_at = a.occurred_at) AS exact_time_match
       FROM registrations r JOIN audit_entries a ON a.registration_id = r.id
       WHERE r.id = $1 AND a.action = 'check_in'`,
      [sv.registrationId],
    );
    expect(joined).toMatchObject({
      status: "checked",
      version: 2,
      actor_id: `btc:${door.id}`,
      action: "check_in",
      previous_status: "registered",
      next_status: "checked",
      request_id: json.requestId,
      exact_time_match: true,
    });
    expect(joined.occurred_at.toISOString()).toBe(json.data.checkedAt);

    const { rows: [receiptRow] } = await admin.query(
      "SELECT principal_id, access_secret_hash, request_key, result FROM command_receipts WHERE command = 'check_in'",
    );
    expect(receiptRow).toEqual({
      principal_id: door.id,
      access_secret_hash: null,
      request_key: requestKey,
      result: json.data,
    });
    expect(JSON.stringify(receiptRow.result)).not.toMatch(/Nguyễn Minh Anh|lan\.sv@example\.test|[0-9a-f]{64}/);

    // Đọc lại trên S06 (detail), S05 (list), Summary (S07/Overview) và S03 (chủ hồ sơ) đều thấy Đã tham dự.
    const s06 = await (await REGISTRATION_DETAIL(btcRequest("GET", `/api/btc/events/force-dev/registrations/${sv.displayCode}`, undefined, btcToken), detailContext("force-dev", sv.displayCode))).json();
    expect(s06.data).toMatchObject({ registrationId: sv.registrationId, status: "checked", version: 2, checkedAt: json.data.checkedAt });

    const s05 = await (await REGISTRATIONS(btcRequest("GET", "/api/btc/events/force-dev/registrations?status=checked", undefined, btcToken), eventContext("force-dev"))).json();
    expect(s05.data.matched).toBe(1);
    expect(s05.data.registrations[0]).toMatchObject({ displayCode: sv.displayCode, status: "checked", checkedAt: json.data.checkedAt });

    const summary = await (await SUMMARY(btcRequest("GET", "/api/btc/events/force-dev/summary", undefined, btcToken), eventContext("force-dev"))).json();
    expect(summary.data).toEqual({ total: 1, registered: 0, checked: 1, cancelled: 0 });

    const s03 = await (await OWN_GET(ownerRequest("GET", "/api/events/force-dev/registration", undefined, sv.ownerToken), eventContext("force-dev"))).json();
    expect(s03.data).toMatchObject({ registrationId: sv.registrationId, status: "checked", version: 2, checkedAt: json.data.checkedAt });
  });

  it("AC-08.4: replay tuần tự và đồng thời cùng BTC scope/key/payload trả đúng kết quả gốc, không tăng version hay audit; lệch payload → 409", async () => {
    const doorA = await principal({ "force-dev": ["read", "check_in"] });
    const doorB = await principal({ "force-dev": ["read", "check_in"] });
    const tokenA = await loginBtc(doorA.email);
    const tokenB = await loginBtc(doorB.email);
    const sv1 = await createOwnerRegistration("sv1@example.test");
    const sv2 = await createOwnerRegistration("sv2@example.test");

    // 8 lượt đồng thời cùng (event, principal, "check_in", requestKey) và cùng payload.
    const sameBody = { registrationId: sv1.registrationId, expectedVersion: 1, requestKey: randomUUID() };
    const concurrentSame = await Promise.all(Array.from({ length: 8 }, () => checkIn(tokenA, sameBody)));
    expect(concurrentSame.every((response) => response.status === 200)).toBe(true);
    const payloads = await Promise.all(concurrentSame.map(async (response) => (await response.json()).data));
    for (const data of payloads) expect(data).toEqual(payloads[0]);

    // Replay tuần tự sau khi hồ sơ đã ở version 2 vẫn trả kết quả gốc (xử lý trước so status/version).
    const sequential = await checkIn(tokenA, { ...sameBody, requestKey: sameBody.requestKey.toUpperCase() });
    expect(sequential.status).toBe(200);
    expect((await sequential.json()).data).toEqual(payloads[0]);

    expect((await admin.query("SELECT version, status FROM registrations WHERE id = $1", [sv1.registrationId])).rows[0]).toEqual({ version: 2, status: "checked" });
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action = 'check_in' AND registration_id = $1", [sv1.registrationId])).rows[0].count).toBe("1");
    expect((await admin.query("SELECT count(*) FROM command_receipts WHERE command = 'check_in' AND registration_id = $1", [sv1.registrationId])).rows[0].count).toBe("1");

    // Cùng requestKey nhưng khác registrationId hoặc khác expectedVersion → 409 STATE_CONFLICT.
    const badReg = await checkIn(tokenA, { registrationId: sv2.registrationId, expectedVersion: 1, requestKey: sameBody.requestKey });
    expect(badReg.status).toBe(409);
    expect((await badReg.json()).code).toBe("STATE_CONFLICT");

    const badVer = await checkIn(tokenA, { registrationId: sv1.registrationId, expectedVersion: 2, requestKey: sameBody.requestKey });
    expect(badVer.status).toBe(409);
    expect((await badVer.json()).code).toBe("STATE_CONFLICT");

    // Principal B gửi cùng requestKey của Principal A không lấy receipt của A; vì hồ sơ đã checked nên nhận 409.
    const otherPrincipalSameKey = await checkIn(tokenB, sameBody);
    expect(otherPrincipalSameKey.status).toBe(409);
    expect((await otherPrincipalSameKey.json()).code).toBe("STATE_CONFLICT");

    // sv2 vẫn nguyên vẹn registered/version 1.
    expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [sv2.registrationId])).rows[0]).toEqual({ status: "registered", version: 1 });
  });

  it("AC-08.2: hồ sơ đã checked/cancelled/lệch version trả 409 không cộng lặp; không thuộc sự kiện trả 404 không tạo người mới", async () => {
    const door = await principal({ "force-dev": ["read", "check_in", "report"] });
    const token = await loginBtc(door.email);
    const svChecked = await createOwnerRegistration("checked@example.test");
    const svCancelled = await createOwnerRegistration("cancelled@example.test");
    const svStale = await createOwnerRegistration("stale@example.test");
    const svOtherEvent = await createOwnerRegistration("other@example.test", "force-other");

    // Check-in lần đầu thành công, lần 2 bằng key mới trả 409, checked_at/version không đổi.
    const first = await (await checkIn(token, { registrationId: svChecked.registrationId, expectedVersion: 1, requestKey: randomUUID() })).json();
    const repeat = await checkIn(token, { registrationId: svChecked.registrationId, expectedVersion: 2, requestKey: randomUUID() });
    expect(repeat.status).toBe(409);
    expect((await repeat.json()).code).toBe("STATE_CONFLICT");
    const [checkedRow] = (await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [svChecked.registrationId])).rows;
    expect(checkedRow.status).toBe("checked");
    expect(checkedRow.version).toBe(2);
    expect(checkedRow.checked_at.toISOString()).toBe(first.data.checkedAt);

    // Chủ hồ sơ đã hủy → check-in bị chặn 409.
    expect((await OWNER_CANCEL(ownerRequest("POST", "/api/events/force-dev/registration/cancel", { expectedVersion: 1, requestKey: randomUUID() }, svCancelled.ownerToken), eventContext("force-dev"))).status).toBe(200);
    const onCancelled = await checkIn(token, { registrationId: svCancelled.registrationId, expectedVersion: 2, requestKey: randomUUID() });
    expect(onCancelled.status).toBe(409);
    expect((await onCancelled.json()).code).toBe("STATE_CONFLICT");
    expect((await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [svCancelled.registrationId])).rows[0]).toEqual({
      status: "cancelled",
      version: 2,
      checked_at: null,
    });

    // Version cũ trên hồ sơ đang registered → 409; đọc version mới → 200.
    await admin.query("UPDATE registrations SET version = 3 WHERE id = $1", [svStale.registrationId]);
    expect((await checkIn(token, { registrationId: svStale.registrationId, expectedVersion: 1, requestKey: randomUUID() })).status).toBe(409);
    expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [svStale.registrationId])).rows[0]).toEqual({ status: "registered", version: 3 });
    expect((await checkIn(token, { registrationId: svStale.registrationId, expectedVersion: 3, requestKey: randomUUID() })).status).toBe(200);

    // Không tồn tại hoặc thuộc event khác → 404, không tự tạo hồ sơ mới.
    const beforeTotal = (await admin.query("SELECT count(*) FROM registrations")).rows[0].count;
    for (const missingId of ["999999", svOtherEvent.registrationId]) {
      const notFound = await checkIn(token, { registrationId: missingId, expectedVersion: 1, requestKey: randomUUID() });
      expect(notFound.status).toBe(404);
      expect((await notFound.json()).code).toBe("NOT_FOUND");
    }
    expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe(beforeTotal);
    expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [svOtherEvent.registrationId])).rows[0]).toEqual({ status: "registered", version: 1 });
  });

  it("AC-08.3: cạnh tranh nhiều máy BTC check-in và đua BTC check-in vs sinh viên hủy US-05 — chỉ đúng 1 giao dịch thắng", async () => {
    const door1 = await principal({ "force-dev": ["read", "check_in"] }, "member", "Máy cửa 1");
    const door2 = await principal({ "force-dev": ["read", "check_in"] }, "member", "Máy cửa 2");
    const token1 = await loginBtc(door1.email);
    const token2 = await loginBtc(door2.email);

    // 1) 10 request check-in đồng thời từ 2 máy BTC khác nhau trên cùng hồ sơ version 1.
    const svRace = await createOwnerRegistration("race-btc@example.test");
    const btcOutcomes = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        checkIn(index % 2 === 0 ? token1 : token2, { registrationId: svRace.registrationId, expectedVersion: 1, requestKey: randomUUID() }),
      ),
    );
    expect(btcOutcomes.map((response) => response.status).sort()).toEqual([200, ...Array(9).fill(409)]);
    expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [svRace.registrationId])).rows[0]).toEqual({ status: "checked", version: 2 });
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE registration_id = $1 AND action = 'check_in'", [svRace.registrationId])).rows[0].count).toBe("1");

    // 2) Đua trực tiếp giữa BTC check-in và Owner Cancel US-05 bằng khóa hàng thực tế trên PostgreSQL theo cả 2 chiều:
    // Chiều A: BTC giữ FOR UPDATE trước, Owner Cancel xếp hàng sau → BTC thắng (checked, v2), Owner nhận 409 STATE_CONFLICT.
    const svBtcWins = await createOwnerRegistration("btc-wins@example.test");
    {
      let lockedResolve!: () => void;
      let releaseBtc!: () => void;
      const locked = new Promise<void>((resolve) => { lockedResolve = resolve; });
      const hold = new Promise<void>((resolve) => { releaseBtc = resolve; });
      const rawClient = await pool.connect();
      const gatedClient = new Proxy(rawClient, {
        get(target, prop) {
          if (prop === "query") {
            return async (sql: string, values?: unknown[]) => {
              const res = await target.query(sql, values);
              if (sql.includes("FROM registrations") && sql.includes("FOR UPDATE")) {
                lockedResolve();
                await hold;
              }
              return res;
            };
          }
          const value = Reflect.get(target, prop);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
      const gatedBtcStore = new PostgresBtcAccessStore({ connect: async () => gatedClient } as unknown as pg.Pool);
      const btcCmd = { registrationId: svBtcWins.registrationId, expectedVersion: 1, requestKey: randomUUID(), principalId: door1.id, requestId: randomUUID() };
      const btcPromise = gatedBtcStore.checkIn(
        "force-dev",
        btcCmd,
        (eventId) => checkInFingerprint(btcCmd, eventId),
      );
      await locked;
      const cancelPromise = OWNER_CANCEL(
        ownerRequest("POST", "/api/events/force-dev/registration/cancel", { expectedVersion: 1, requestKey: randomUUID() }, svBtcWins.ownerToken),
        eventContext("force-dev"),
      );
      // Cho câu lệnh FOR UPDATE của cancel kịp chạm khóa hàng trước khi BTC commit.
      await new Promise((resolve) => setTimeout(resolve, 40));
      releaseBtc();
      const [btcResult, cancelRes] = await Promise.all([btcPromise, cancelPromise]);
      expect(btcResult).toMatchObject({ registrationId: svBtcWins.registrationId, status: "checked", version: 2 });
      expect(cancelRes.status).toBe(409);
      expect((await cancelRes.json()).code).toBe("STATE_CONFLICT");
      expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [svBtcWins.registrationId])).rows[0]).toEqual({ status: "checked", version: 2 });
      expect((await admin.query("SELECT action FROM audit_entries WHERE registration_id = $1 ORDER BY id", [svBtcWins.registrationId])).rows.map((r) => r.action)).toEqual(["create", "check_in"]);
    }

    // Chiều B: Owner Cancel giữ FOR UPDATE trước, BTC check-in xếp hàng sau → Owner thắng (cancelled, v2), BTC nhận 409 STATE_CONFLICT.
    const svCancelWins = await createOwnerRegistration("cancel-wins@example.test");
    {
      let lockedResolve!: () => void;
      let releaseCancel!: () => void;
      const locked = new Promise<void>((resolve) => { lockedResolve = resolve; });
      const hold = new Promise<void>((resolve) => { releaseCancel = resolve; });
      const rawClient = await pool.connect();
      const gatedClient = new Proxy(rawClient, {
        get(target, prop) {
          if (prop === "query") {
            return async (sql: string, values?: unknown[]) => {
              const res = await target.query(sql, values);
              if (sql.includes("FOR UPDATE OF r")) {
                lockedResolve();
                await hold;
              }
              return res;
            };
          }
          const value = Reflect.get(target, prop);
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
      const gatedOwnerStore = new PostgresOwnerAccessStore({ connect: async () => gatedClient } as unknown as pg.Pool);
      const cancelCmd = { expectedVersion: 1, requestKey: randomUUID(), requestId: randomUUID() };
      const cancelPromise = gatedOwnerStore.cancel(
        "force-dev",
        hashToken(svCancelWins.ownerToken),
        cancelCmd,
        (eventId, regId) => cancelFingerprint(cancelCmd, eventId, regId),
      );
      await locked;
      const btcPromise = checkIn(token1, { registrationId: svCancelWins.registrationId, expectedVersion: 1, requestKey: randomUUID() });
      await new Promise((resolve) => setTimeout(resolve, 40));
      releaseCancel();
      const [cancelResult, btcRes] = await Promise.all([cancelPromise, btcPromise]);
      expect(cancelResult).toEqual({ registrationId: svCancelWins.registrationId, status: "cancelled", version: 2 });
      expect(btcRes.status).toBe(409);
      expect((await btcRes.json()).code).toBe("STATE_CONFLICT");
      expect((await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [svCancelWins.registrationId])).rows[0]).toEqual({
        status: "cancelled",
        version: 2,
        checked_at: null,
      });
      expect((await admin.query("SELECT action FROM audit_entries WHERE registration_id = $1 ORDER BY id", [svCancelWins.registrationId])).rows.map((r) => r.action)).toEqual(["create", "cancel"]);
    }
  });

  it("lỗi ghi audit_entries hoặc command_receipts phải rollback toàn bộ trạng thái check-in (503)", async () => {
    const door = await principal({ "force-dev": ["read", "check_in"] });
    const token = await loginBtc(door.email);
    const sv = await createOwnerRegistration("rollback@example.test");

    await admin.query("CREATE OR REPLACE FUNCTION test_fail_checkin_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action = 'check_in' THEN RAISE EXCEPTION 'audit_fail'; END IF; RETURN NEW; END $$");
    await admin.query("CREATE OR REPLACE FUNCTION test_fail_checkin_receipt() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.command = 'check_in' THEN RAISE EXCEPTION 'receipt_fail'; END IF; RETURN NEW; END $$");
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      for (const [trigger, table, fn] of [
        ["fail_checkin_audit", "audit_entries", "test_fail_checkin_audit"],
        ["fail_checkin_receipt", "command_receipts", "test_fail_checkin_receipt"],
      ] as const) {
        await admin.query(`CREATE TRIGGER ${trigger} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${fn}()`);
        const res = await checkIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID() });
        expect(res.status).toBe(503);
        expect((await res.json()).code).toBe("TEMPORARY_FAILURE");
        expect((await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [sv.registrationId])).rows[0]).toEqual({
          status: "registered",
          version: 1,
          checked_at: null,
        });
        expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action = 'check_in'")).rows[0].count).toBe("0");
        expect((await admin.query("SELECT count(*) FROM command_receipts WHERE command = 'check_in'")).rows[0].count).toBe("0");
        await admin.query(`DROP TRIGGER ${trigger} ON ${table}`);
      }
    } finally {
      errors.mockRestore();
    }
  });

  it("AC-06.2/06.3/08.4 bảo mật API: kiểm CSRF/401/403/422, không nhận principalId từ body, log không chứa PII/token/key", async () => {
    const door = await principal({ "force-dev": ["read", "check_in"] });
    const readOnly = await principal({ "force-dev": ["read", "report", "export"] });
    const otherEventBtc = await principal({ "force-other": ["read", "check_in"] });
    const adminUser = await principal({}, "admin", "Quản trị");
    const doorToken = await loginBtc(door.email);
    const readOnlyToken = await loginBtc(readOnly.email);
    const otherToken = await loginBtc(otherEventBtc.email);
    const adminToken = await loginBtc(adminUser.email);

    const sv1 = await createOwnerRegistration("sec1@example.test");
    const sv2 = await createOwnerRegistration("sec2@example.test");
    const validBody = () => ({ registrationId: sv1.registrationId, expectedVersion: 1, requestKey: randomUUID() });

    // CSRF / Origin / Host chặn trước tiên (403).
    expect((await checkIn(doorToken, validBody(), "force-dev", { Origin: "http://evil.example.test" })).status).toBe(403);
    expect((await checkIn(doorToken, validBody(), "force-dev", { Host: "evil.example.test" })).status).toBe(403);
    expect((await checkIn(doorToken, validBody(), "force-dev", { "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
    const missingOrigin = new Request(`${origin}/api/btc/events/force-dev/check-in`, {
      method: "POST",
      headers: { Host: "127.0.0.1:3100", "Content-Type": "application/json", Cookie: `force_btc=${doorToken}` },
      body: JSON.stringify(validBody()),
    });
    expect((await CHECK_IN(missingOrigin, eventContext("force-dev"))).status).toBe(403);

    // 401 khi không cookie / cookie sai / phiên thu hồi (kể cả khi payload rỗng).
    expect((await checkIn(undefined, {})).status).toBe(401);
    expect((await checkIn("f".repeat(64), validBody())).status).toBe(401);

    // 403 khi thiếu quyền check_in, sai event, hoặc event không tồn tại — cùng một thông điệp an toàn.
    const f1 = await checkIn(readOnlyToken, validBody(), "force-dev");
    const f2 = await checkIn(otherToken, validBody(), "force-dev");
    const f3 = await checkIn(doorToken, validBody(), "khong-ton-tai");
    for (const res of [f1, f2, f3]) expect(res.status).toBe(403);
    const [b1, b2, b3] = await Promise.all([f1, f2, f3].map(async (res) => { const { requestId, ...rest } = await res.json(); expect(requestId).toBeTruthy(); return rest; }));
    expect(b1).toEqual(b2);
    expect(b2).toEqual(b3);

    // 422 khi sai Content-Type, JSON hỏng, body > 8192 byte hoặc sai trường.
    expect((await checkIn(doorToken, validBody(), "force-dev", { "Content-Type": "text/plain" })).status).toBe(422);
    const badJson = new Request(`${origin}/api/btc/events/force-dev/check-in`, {
      method: "POST",
      headers: { Host: "127.0.0.1:3100", Origin: origin, "Content-Type": "application/json", Cookie: `force_btc=${doorToken}` },
      body: '{"registrationId":',
    });
    expect((await CHECK_IN(badJson, eventContext("force-dev"))).status).toBe(422);
    expect((await checkIn(doorToken, { ...validBody(), padding: "x".repeat(8_200) })).status).toBe(422);
    for (const bad of [{}, { registrationId: "FORCE-001", expectedVersion: 1, requestKey: randomUUID() }, { registrationId: sv1.registrationId, expectedVersion: 0, requestKey: randomUUID() }, { registrationId: sv1.registrationId, expectedVersion: 1, requestKey: "bad" }]) {
      expect((await checkIn(doorToken, bad)).status).toBe(422);
    }

    // Forged principalId trong body bị bỏ qua; log không chứa PII/token/requestKey/secret.
    const logs = vi.spyOn(console, "info").mockImplementation(() => undefined);
    try {
      const key = randomUUID();
      const ok = await checkIn(doorToken, { registrationId: sv1.registrationId, expectedVersion: 1, requestKey: key, principalId: readOnly.id });
      expect(ok.status).toBe(200);
      expect((await admin.query("SELECT actor_id FROM audit_entries WHERE action = 'check_in' AND registration_id = $1", [sv1.registrationId])).rows[0].actor_id).toBe(`btc:${door.id}`);
      expect((await admin.query("SELECT principal_id FROM command_receipts WHERE command = 'check_in' AND registration_id = $1", [sv1.registrationId])).rows[0].principal_id).toBe(door.id);

      const entries = logs.mock.calls.map(([line]) => JSON.parse(String(line)));
      expect(entries).toContainEqual(expect.objectContaining({
        action: "check_in",
        result: "success",
        eventCode: "force-dev",
        principalId: door.id,
        registrationId: sv1.registrationId,
      }));
      const logText = JSON.stringify(entries);
      for (const secretText of [doorToken, sv1.secret, key, "Nguyễn Minh Anh", "sec1@example.test"]) {
        expect(logText).not.toContain(secretText);
      }
    } finally {
      logs.mockRestore();
    }

    // Admin cũng check-in được; thu hồi phiên thì chặn ngay (401).
    expect((await checkIn(adminToken, { registrationId: sv2.registrationId, expectedVersion: 1, requestKey: randomUUID() })).status).toBe(200);
    await admin.query("UPDATE btc_sessions SET revoked_at = clock_timestamp() WHERE token_hash = $1", [hashToken(doorToken)]);
    expect((await checkIn(doorToken, validBody())).status).toBe(401);
  });

  it("migration 006_check_in.sql giữ nguyên dữ liệu 001–005, khóa ràng buộc actor scope và force_app chỉ UPDATE 3 cột cho phép", async () => {
    const sv = await createOwnerRegistration("priv@example.test");
    // force_app được phép UPDATE (status, version, checked_at) nhưng bị cấm mọi cột khác và mọi DELETE/UPDATE lịch sử.
    for (const sql of [
      "UPDATE registrations SET name = 'Khác'",
      "UPDATE registrations SET normalized_email = 'khac@example.test'",
      "UPDATE registrations SET access_secret_hash = access_secret_hash",
      "UPDATE registrations SET created_at = created_at",
      "UPDATE registrations SET event_id = event_id",
      "DELETE FROM registrations",
      "DELETE FROM audit_entries",
      "DELETE FROM command_receipts",
      "UPDATE audit_entries SET action = 'check_in'",
      "UPDATE command_receipts SET principal_id = '1'",
    ]) {
      await expect(pool.query(sql)).rejects.toMatchObject({ code: "42501" });
    }
    expect(sv.registrationId).toBeTruthy();

    // Kiểm tra nâng cấp 001..005 -> 006 trong schema cô lập và rollback cuối ca.
    const tx = await admin.connect();
    try {
      await tx.query("BEGIN");
      const schema = `checkin_migration_${randomUUID().replaceAll("-", "")}`;
      await tx.query(`CREATE SCHEMA ${schema}`);
      await tx.query(`SET LOCAL search_path TO ${schema}`);
      for (const file of ["001_event.sql", "002_registration.sql", "003_owner_session.sql", "004_cancel.sql", "005_btc_access.sql"]) {
        await tx.query(await readFile(`db/migrations/${file}`, "utf8"));
      }
      await tx.query(await readFile("db/fixtures/event.sql", "utf8"));
      await tx.query("INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash) SELECT id, 'Cũ Giữ Nguyên', 'old@example.test', $1 FROM events", ["ab".repeat(32)]);
      await tx.query("INSERT INTO audit_entries(event_id, registration_id, actor_id, action, next_status, request_id) SELECT event_id, id, 'owner:1', 'create', 'registered', $1 FROM registrations", [randomUUID()]);
      await tx.query("INSERT INTO command_receipts(event_id, command, access_secret_hash, request_key, fingerprint, registration_id, result) SELECT event_id, 'create', access_secret_hash, $1, $2, id, '{\"status\":\"registered\"}'::jsonb FROM registrations", [randomUUID(), "cd".repeat(32)]);

      const beforeRegs = (await tx.query("SELECT row_to_json(t) AS row FROM registrations t ORDER BY id")).rows;
      const beforeAudits = (
        await tx.query(
          "SELECT id, event_id, registration_id, actor_id, action, previous_status, next_status, occurred_at, request_id FROM audit_entries ORDER BY id",
        )
      ).rows;
      const beforeReceiptCount = (await tx.query("SELECT count(*) FROM command_receipts")).rows[0].count;

      await tx.query(await readFile("db/migrations/006_check_in.sql", "utf8"));
      await tx.query(await readFile("db/migrations/007_undo_check_in.sql", "utf8"));

      expect((await tx.query("SELECT row_to_json(t) AS row FROM registrations t ORDER BY id")).rows).toEqual(beforeRegs);
      expect(
        (
          await tx.query(
            "SELECT id, event_id, registration_id, actor_id, action, previous_status, next_status, occurred_at, request_id FROM audit_entries ORDER BY id",
          )
        ).rows,
      ).toEqual(beforeAudits);
      expect(
        (await tx.query("SELECT count(*) FROM audit_entries WHERE reason IS NOT NULL OR registration_version IS NOT NULL")).rows[0].count,
      ).toBe("0");
      expect((await tx.query("SELECT count(*) FROM command_receipts WHERE principal_id IS NULL AND access_secret_hash IS NOT NULL")).rows[0].count).toBe(beforeReceiptCount);

      // Ràng buộc mới: check_in bắt buộc principal_id khác rỗng & access_secret_hash IS NULL; unique theo (event_id, principal_id, command, request_key).
      await tx.query("SAVEPOINT check_scope");
      await expect(
        tx.query("INSERT INTO command_receipts(event_id, principal_id, command, access_secret_hash, request_key, fingerprint, registration_id, result) SELECT event_id, NULL, 'check_in', NULL, $1, $2, id, '{}'::jsonb FROM registrations", [randomUUID(), "ef".repeat(32)]),
      ).rejects.toMatchObject({ code: "23514" });
      await tx.query("ROLLBACK TO SAVEPOINT check_scope");

      await expect(
        tx.query("INSERT INTO command_receipts(event_id, principal_id, command, access_secret_hash, request_key, fingerprint, registration_id, result) SELECT event_id, '7', 'check_in', access_secret_hash, $1, $2, id, '{}'::jsonb FROM registrations", [randomUUID(), "ef".repeat(32)]),
      ).rejects.toMatchObject({ code: "23514" });
      await tx.query("ROLLBACK TO SAVEPOINT check_scope");

      await expect(
        tx.query("INSERT INTO command_receipts(event_id, principal_id, command, access_secret_hash, request_key, fingerprint, registration_id, result) SELECT event_id, NULL, 'create', NULL, $1, $2, id, '{}'::jsonb FROM registrations", [randomUUID(), "ef".repeat(32)]),
      ).rejects.toMatchObject({ code: "23514" });
      await tx.query("ROLLBACK TO SAVEPOINT check_scope");

      const dupKey = randomUUID();
      await tx.query("INSERT INTO command_receipts(event_id, principal_id, command, request_key, fingerprint, registration_id, result) SELECT event_id, '7', 'check_in', $1, $2, id, '{}'::jsonb FROM registrations", [dupKey, "ef".repeat(32)]);
      await expect(
        tx.query("INSERT INTO command_receipts(event_id, principal_id, command, request_key, fingerprint, registration_id, result) SELECT event_id, '7', 'check_in', $1, $2, id, '{}'::jsonb FROM registrations", [dupKey, "ef".repeat(32)]),
      ).rejects.toMatchObject({ code: "23505" });
    } finally {
      await tx.query("ROLLBACK");
      tx.release();
    }
  });
});

describe("US-09 hoàn tác check-in qua PostgreSQL và API", () => {
  it("undo hợp lệ lưu reason/audit/receipt; replay cùng key trả kết quả gốc và không thêm dấu vết", async () => {
    const door = await principal({ "force-dev": ["read", "check_in", "undo_check_in"] });
    const token = await loginBtc(door.email);
    const sv = await createOwnerRegistration("undo@example.test");

    const checked = await checkIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID() });
    expect(checked.status).toBe(200);
    const checkedJson = await checked.json();
    const requestKey = randomUUID();
    const body = { registrationId: sv.registrationId, expectedVersion: 2, requestKey, reason: "  Nhập nhầm người  " };
    const undone = await undoCheckIn(token, body);
    expect(undone.status).toBe(200);
    const undoneJson = await undone.json();
    expect(undoneJson.data).toEqual({
      registrationId: sv.registrationId,
      displayCode: sv.displayCode,
      status: "registered",
      version: 3,
      checkedAt: null,
    });
    const replay = await undoCheckIn(token, body);
    expect(replay.status).toBe(200);
    expect((await replay.json()).data).toEqual(undoneJson.data);
    const conflictingReplay = await undoCheckIn(token, { ...body, reason: "Nội dung khác" });
    expect(conflictingReplay.status).toBe(409);

    const { rows: [undoAudit] } = await admin.query(
      "SELECT actor_id, action, previous_status, next_status, reason, registration_version, occurred_at FROM audit_entries WHERE action = 'undo_check_in' AND registration_id = $1",
      [sv.registrationId],
    );
    expect(undoAudit).toEqual(expect.objectContaining({
      actor_id: `btc:${door.id}`,
      action: "undo_check_in",
      previous_status: "checked",
      next_status: "registered",
      reason: "Nhập nhầm người",
      registration_version: 3,
    }));
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE registration_id = $1", [sv.registrationId])).rows[0].count).toBe("3");
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action = 'check_in' AND registration_id = $1", [sv.registrationId])).rows[0].count).toBe("1");
    expect((await admin.query("SELECT count(*) FROM command_receipts WHERE command = 'undo_check_in' AND registration_id = $1", [sv.registrationId])).rows[0].count).toBe("1");
    expect(checkedJson.data.status).toBe("checked");
  });

  it("lý do sai/thiếu quyền/state/version xung đột không mutation; HTML không được thành công thức/script", async () => {
    const door = await principal({ "force-dev": ["read", "check_in", "undo_check_in"] });
    const readOnly = await principal({ "force-dev": ["read", "check_in"] });
    const token = await loginBtc(door.email);
    const readToken = await loginBtc(readOnly.email);
    const sv = await createOwnerRegistration("undo-edge@example.test");

    expect((await undoCheckIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID(), reason: "Ghi nhầm" })).status).toBe(409);
    expect((await undoCheckIn(readToken, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID(), reason: "Ghi nhầm" })).status).toBe(403);
    for (const reason of ["", "   ", "a".repeat(301)]) {
      const res = await undoCheckIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID(), reason });
      expect(res.status).toBe(422);
      expect((await res.json()).fieldErrors.reason).toBeTruthy();
    }
    expect((await checkIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID() })).status).toBe(200);
    const stale = await undoCheckIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID(), reason: "<img src=x onerror=alert(1)> = 1+1" });
    expect(stale.status).toBe(409);
    expect((await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [sv.registrationId])).rows[0]).toEqual({
      status: "checked",
      version: 2,
      checked_at: expect.any(Date),
    });
  });

  it("requests concurrently with different keys only undo once", async () => {
    const door = await principal({ "force-dev": ["read", "check_in", "undo_check_in"] });
    const token = await loginBtc(door.email);
    const sv = await createOwnerRegistration("undo-race@example.test");
    expect((await checkIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID() })).status).toBe(200);

    const requests = [randomUUID(), randomUUID()].map((requestKey) => undoCheckIn(token, {
      registrationId: sv.registrationId,
      expectedVersion: 2,
      requestKey,
      reason: "Chỉ một lượt được chấp nhận",
    }));
    const responses = await Promise.all(requests);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [sv.registrationId])).rows[0]).toEqual({
      status: "registered",
      version: 3,
    });
    expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action = 'undo_check_in' AND registration_id = $1", [sv.registrationId])).rows[0].count).toBe("1");
    expect((await admin.query("SELECT count(*) FROM command_receipts WHERE command = 'undo_check_in' AND registration_id = $1", [sv.registrationId])).rows[0].count).toBe("1");
  });

  it.each([
    ["audit", "audit_entries", "action"],
    ["receipt", "command_receipts", "command"],
  ] as const)("rolls back the undo when writing the %s fails", async (failure, table, column) => {
    const door = await principal({ "force-dev": ["read", "check_in", "undo_check_in"] });
    const token = await loginBtc(door.email);
    const sv = await createOwnerRegistration(`undo-${failure}@example.test`);
    expect((await checkIn(token, { registrationId: sv.registrationId, expectedVersion: 1, requestKey: randomUUID() })).status).toBe(200);

    const functionName = `test_fail_undo_${failure}`;
    const triggerName = `fail_undo_${failure}`;
    await admin.query(`
      CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.${column} = 'undo_check_in' THEN RAISE EXCEPTION 'forced undo ${failure} failure'; END IF;
        RETURN NEW;
      END $$;
    `);
    await admin.query(`CREATE TRIGGER ${triggerName} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${functionName}()`);
    try {
      const response = await undoCheckIn(token, {
        registrationId: sv.registrationId,
        expectedVersion: 2,
        requestKey: randomUUID(),
        reason: "Kiểm tra rollback",
      });
      expect(response.status).toBe(503);
      expect((await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [sv.registrationId])).rows[0]).toEqual({
        status: "checked",
        version: 2,
        checked_at: expect.any(Date),
      });
      expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action = 'undo_check_in' AND registration_id = $1", [sv.registrationId])).rows[0].count).toBe("0");
      expect((await admin.query("SELECT count(*) FROM command_receipts WHERE command = 'undo_check_in' AND registration_id = $1", [sv.registrationId])).rows[0].count).toBe("0");
    } finally {
      await admin.query(`DROP TRIGGER IF EXISTS ${triggerName} ON ${table}; DROP FUNCTION IF EXISTS ${functionName}()`);
    }
  });
});
