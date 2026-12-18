import { createHash, randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) {
  throw new Error("E2E US-08 chỉ chạy trên DB _test riêng.");
}
if (process.env.MAIL_TRANSPORT !== "file") throw new Error("E2E US-08 cần MAIL_TRANSPORT=file để đọc mã OTP.");

const outbox = process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox";
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
let seq = 0;

test.beforeEach(async () => {
  await rm(outbox, { recursive: true, force: true });
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
  await admin.query("INSERT INTO events(public_code, name, description, starts_at, ends_at, timezone, location) SELECT 'force-other', 'Sự kiện B hư cấu', description, starts_at, ends_at, timezone, 'Phòng B' FROM events WHERE public_code = 'force-dev' ON CONFLICT DO NOTHING");
});

test.afterAll(async () => {
  await admin.end();
});

async function principal(events: Record<string, string[]>, role = "member", name = "BTC Trực cửa") {
  const email = `btc-e2e-checkin-${++seq}@example.com`;
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id", [email, name, role]);
  for (const [code, permissions] of Object.entries(events)) {
    await admin.query("INSERT INTO event_memberships(principal_id, event_id, permissions) SELECT $1, id, $3 FROM events WHERE public_code = $2", [row.id, code, permissions]);
  }
  return { id: String(row.id), email };
}

async function seedRegistration(eventCode: string, name: string, email: string, status: "registered" | "checked" | "cancelled" = "registered") {
  const secretHash = randomBytes(32).toString("hex");
  const { rows: [row] } = await admin.query(
    `INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash, status, version, checked_at)
     SELECT id, $2, $3, $4, $5, CASE WHEN $5 = 'registered' THEN 1 ELSE 2 END, CASE WHEN $5 = 'checked' THEN clock_timestamp() ELSE NULL END
     FROM events WHERE public_code = $1
     RETURNING id, display_code`,
    [eventCode, name, email.toLowerCase(), secretHash, status],
  );
  return { id: String(row.id), displayCode: row.display_code as string };
}

/**
 * Mở phiên `force_btc` thật trong bảng `btc_sessions` để kiểm thử đầu cuối US-08
 * mà không tiêu tốn hạn ngạch `btcLimiter` (30 OTP/phút toàn tiến trình) của US-06/07.
 */
async function openBtcSession(page: Page, principalId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await admin.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [tokenHash, principalId]);
  await page.context().addCookies([
    { name: "force_btc", value: token, url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Strict" },
  ]);
}

const pendingKeys = (page: Page) =>
  page.evaluate(() => {
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k?.startsWith("force:btc-check-in:") || k?.startsWith("force:btc-undo-check-in:")) keys.push(k);
    }
    return keys;
  });

test("AC-08.1 & AC-08.2: S05 → S06 check-in bằng bàn phím, bỏ tab Check-in Sắp có, giữ bộ lọc URL, đồng bộ S06/S05/Overview/S03 và khóa trạng thái không hợp lệ", async ({ page, browser }) => {
  const operator = await principal({ "force-dev": ["read", "check_in", "report"] });

  // Tạo đăng ký thật qua API công khai để kiểm tra liên thông tới màn S03 của sinh viên.
  const secret = randomBytes(32).toString("hex");
  const createRes = await page.request.post("/api/events/force-dev/registrations", {
    headers: { Origin: "http://127.0.0.1:3100" },
    data: { name: "Nguyễn Ngọc Lan", email: "lan.checkin@example.test", requestKey: randomUUID(), accessSecret: secret },
  });
  expect(createRes.status()).toBe(201);
  const created = (await createRes.json()).data as { registrationId: string; displayCode: string };
  const cancelledReg = await seedRegistration("force-dev", "Lê Đã Hủy", "huy.checkin@example.test", "cancelled");

  await openBtcSession(page, operator.id);
  await page.goto("/btc/events/force-dev");

  // Đã bỏ mục placeholder "Check-in · Sắp có" trên thanh tab và sidebar.
  const eventTabs = page.getByRole("navigation", { name: "Mục của sự kiện" });
  await expect(eventTabs.getByText("Check-in")).toHaveCount(0);
  await expect(page.locator(".btc-sidebar").getByText("Check-in")).toHaveCount(0);

  await eventTabs.getByRole("link", { name: "Người đăng ký" }).click();
  const search = page.getByLabel("Tìm người đăng ký");
  await search.fill("checkin@example.test");
  await search.press("Enter");
  await page.getByRole("button", { name: "Đã đăng ký" }).click();
  await expect(page).toHaveURL(/q=checkin%40example\.test&status=registered$/);
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);

  // Điều hướng bằng bàn phím sang S06 không tự động check-in.
  const detailLink = page.getByRole("link", { name: new RegExp(`Xem chi tiết.*${created.displayCode}`) });
  await detailLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/btc/events/force-dev/registrations/${created.displayCode}\\?q=checkin%40example\\.test&status=registered$`));
  await expect(page.getByRole("heading", { level: 2, name: "Nguyễn Ngọc Lan" })).toBeVisible();
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [created.registrationId])).rows[0]).toEqual({
    status: "registered",
    version: 1,
  });

  // Xác nhận check-in bằng bàn phím (Enter trên nút Xác nhận check-in).
  const checkInBtn = page.getByRole("button", { name: "Xác nhận check-in" });
  await expect(checkInBtn).toBeEnabled();
  await checkInBtn.focus();
  await page.keyboard.press("Enter");

  const successNotice = page.getByRole("status", { name: "Đã ghi nhận tham dự" });
  await expect(successNotice).toBeVisible();
  await expect(successNotice).toBeFocused();
  await expect(page.locator(".btc-detail-card .btc-status.checked")).toHaveText("Đã tham dự");
  await expect(page.locator(".btc-detail-card")).toContainText("Tham dự lúc");
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Hoàn tác ghi nhận tham dự" })).toBeDisabled();
  expect(await pendingKeys(page)).toEqual([]);

  // DB khớp chính xác checked_at = occurred_at, version = 2.
  const { rows: [auditCheck] } = await admin.query(
    `SELECT r.status, r.version, (r.checked_at = a.occurred_at) AS exact_match
     FROM registrations r JOIN audit_entries a ON a.registration_id = r.id
     WHERE r.id = $1 AND a.action = 'check_in'`,
    [created.registrationId],
  );
  expect(auditCheck).toEqual({ status: "checked", version: 2, exact_match: true });

  // Quay lại S05 giữ nguyên bộ lọc URL ?q=checkin%40example.test&status=registered.
  await page.getByRole("link", { name: "← Quay lại danh sách" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev\/registrations\?q=checkin%40example\.test&status=registered$/);
  await expect(page.getByLabel("Tìm người đăng ký")).toHaveValue("checkin@example.test");
  await expect(page.getByRole("button", { name: "Đã đăng ký" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Không có người phù hợp" })).toBeVisible();

  // Đổi chip sang Đã tham dự thấy ngay hồ sơ vừa check-in; Tổng quan thấy Đã tham dự = 1.
  await page.getByRole("button", { name: "Đã tham dự" }).click();
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".btc-table")).toContainText(created.displayCode);
  await eventTabs.getByRole("link", { name: "Tổng quan" }).click();
  await expect(page.locator(".btc-stat.checked strong")).toHaveText("1");

  // Sinh viên mở S03 thấy Đã tham dự.
  const studentCtx = await browser.newContext();
  const studentPage = await studentCtx.newPage();
  await studentPage.goto("/events/force-dev/lookup");
  await studentPage.getByLabel("Mã truy cập riêng", { exact: false }).fill(`${created.registrationId}.${secret}`);
  await studentPage.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
  await expect(studentPage.locator(".badge.success")).toHaveText("Đã tham dự");
  await studentCtx.close();

  // Hồ sơ đã hủy trên S06 khóa nút check-in; mã không tồn tại không tự tạo hồ sơ mới.
  await page.goto(`/btc/events/force-dev/registrations/${cancelledReg.displayCode}`);
  await expect(page.locator(".btc-detail-card .btc-status.cancelled")).toHaveText("Đã hủy");
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toBeDisabled();
  await expect(page.locator(".btc-checkin-box")).toContainText("đã hủy đăng ký nên không thể ghi nhận tham dự");

  await page.goto("/btc/events/force-dev/registrations/FORCE-999");
  await expect(page.getByRole("heading", { name: "Không tìm thấy người đăng ký" })).toBeVisible();
  expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("2");
});

test("AC-08.3: xung đột 409 khi hồ sơ vừa bị hủy hoặc đổi phiên bản trên máy khác — báo xung đột và tự đọc lại trạng thái mới", async ({ page }) => {
  const operator = await principal({ "force-dev": ["read", "check_in"] });
  const rCancelled = await seedRegistration("force-dev", "Phạm Minh Tuấn", "tuan@example.test", "registered");
  const rStale = await seedRegistration("force-dev", "Đỗ Bảo Châu", "chau@example.test", "registered");

  await openBtcSession(page, operator.id);

  // 1) Sinh viên hủy ngay trước khi BTC bấm Xác nhận check-in.
  await page.goto(`/btc/events/force-dev/registrations/${rCancelled.displayCode}`);
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toBeEnabled();
  await admin.query("UPDATE registrations SET status = 'cancelled', version = 2 WHERE id = $1", [rCancelled.id]);

  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  const conflictAlert = page.getByRole("alert", { name: "Không thể ghi nhận tham dự" });
  await expect(conflictAlert).toBeVisible();
  await expect(conflictAlert).toBeFocused();
  await expect(page.locator(".btc-detail-card .btc-status.cancelled")).toHaveText("Đã hủy");
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toBeDisabled();
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [rCancelled.id])).rows[0]).toEqual({
    status: "cancelled",
    version: 2,
  });

  // 2) Phiên bản hồ sơ tăng lên 2 khi vẫn registered → lần đầu 409 + tự tải lại version 2, xác nhận lại thành công lên version 3.
  await page.goto(`/btc/events/force-dev/registrations/${rStale.displayCode}`);
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toBeEnabled();
  await admin.query("UPDATE registrations SET version = 2 WHERE id = $1", [rStale.id]);

  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  await expect(page.getByRole("alert", { name: "Không thể ghi nhận tham dự" })).toBeVisible();
  await expect(page.locator(".btc-detail-card")).toContainText("2");
  const retryBtn = page.getByRole("button", { name: "Xác nhận check-in" });
  await expect(retryBtn).toBeEnabled();
  await retryBtn.click();
  await expect(page.getByRole("status", { name: "Đã ghi nhận tham dự" })).toBeVisible();
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [rStale.id])).rows[0]).toEqual({
    status: "checked",
    version: 3,
  });
});

test("AC-08.4: mất mạng trước gửi, 503 và mất phản hồi sau commit — giữ cùng requestKey qua reload để đối soát an toàn", async ({ page, context }) => {
  const operator = await principal({ "force-dev": ["read", "check_in"] });
  const r1 = await seedRegistration("force-dev", "Hoàng Gia Huy", "giahuy@example.test", "registered");

  await openBtcSession(page, operator.id);
  await page.goto(`/btc/events/force-dev/registrations/${r1.displayCode}`);
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toBeEnabled();

  const seenRequestKeys: string[] = [];
  let mode: "503" | "drop-after-commit" | "ok" = "503";
  await page.route("**/api/btc/events/force-dev/check-in", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { requestKey?: string };
    if (body.requestKey) seenRequestKeys.push(body.requestKey);
    if (mode === "503") {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Tạm gián đoạn", requestId: "r-503" }) });
      return;
    }
    if (mode === "drop-after-commit") {
      await route.fetch();
      await route.abort("failed");
      return;
    }
    await route.continue();
  });

  // 1) Offline trước khi gửi: không gửi request, không lưu hàng đợi offline.
  await context.setOffline(true);
  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  await expect(page.getByRole("alert", { name: "Đang mất kết nối" })).toBeFocused();
  expect(seenRequestKeys).toHaveLength(0);
  expect(await pendingKeys(page)).toEqual([]);
  await context.setOffline(false);

  // 2) Lỗi 503 sau gửi: giữ requestKey gắn principal.email, hiện nút Đối soát lượt check-in, chưa ghi DB.
  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  await expect(page.getByRole("alert", { name: "Chưa xác định kết quả check-in" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Đối soát lượt check-in" })).toBeVisible();
  expect(seenRequestKeys).toHaveLength(1);
  const storedRaw = await page.evaluate((code) => sessionStorage.getItem(`force:btc-check-in:force-dev:${code}`), r1.displayCode);
  expect(JSON.parse(storedRaw ?? "{}")).toMatchObject({
    principalEmail: operator.email,
    registrationId: r1.id,
    expectedVersion: 1,
    requestKey: seenRequestKeys[0],
  });
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [r1.id])).rows[0]).toEqual({
    status: "registered",
    version: 1,
  });

  // 3) Đối soát lần 1 bị mất phản hồi ngay sau khi server đã commit.
  mode = "drop-after-commit";
  await page.getByRole("button", { name: "Đối soát lượt check-in" }).click();
  await expect(page.getByRole("alert", { name: "Chưa xác định kết quả check-in" })).toBeVisible();
  expect(seenRequestKeys).toHaveLength(2);
  expect(seenRequestKeys[1]).toBe(seenRequestKeys[0]);
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [r1.id])).rows[0]).toEqual({
    status: "checked",
    version: 2,
  });

  // 4) Reload trang rồi bấm Đối soát lượt check-in: gửi lại đúng requestKey gốc, trả 200 mà không cộng lặp version/audit.
  mode = "ok";
  await page.reload();
  const reconcileBtn = page.getByRole("button", { name: "Đối soát lượt check-in" });
  await expect(reconcileBtn).toBeVisible();
  await reconcileBtn.click();

  await expect(page.getByRole("status", { name: "Đã ghi nhận tham dự" })).toBeFocused();
  await expect(reconcileBtn).toHaveCount(0);
  expect(seenRequestKeys).toHaveLength(3);
  expect(seenRequestKeys[2]).toBe(seenRequestKeys[0]);
  expect(await pendingKeys(page)).toEqual([]);
  expect((await admin.query("SELECT version FROM registrations WHERE id = $1", [r1.id])).rows[0].version).toBe(2);
  expect((await admin.query("SELECT count(*) FROM audit_entries WHERE registration_id = $1 AND action = 'check_in'", [r1.id])).rows[0].count).toBe("1");
});

test("AC-08.4 & AC-06.2: xóa sạch mọi pending mutation BTC khi 401, đăng xuất hoặc đổi người đăng nhập", async ({ page }) => {
  const btcA = await principal({ "force-dev": ["read", "check_in"] }, "member", "BTC A");
  const btcB = await principal({ "force-dev": ["read", "check_in"] }, "member", "BTC B");
  const r1 = await seedRegistration("force-dev", "Vũ Thảo", "thao@example.test", "registered");
  const r2 = await seedRegistration("force-dev", "Ngô Khoa", "khoa@example.test", "registered");

  // 1) Pending của BTC A gặp 401 khi đối soát → xóa sạch pending và về trang đăng nhập.
  await openBtcSession(page, btcA.id);
  await page.goto(`/btc/events/force-dev/registrations/${r1.displayCode}`);
  await page.route("**/api/btc/events/force-dev/check-in", async (route) => {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Lỗi tạm", requestId: "r1" }) });
  });
  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  await expect(page.getByRole("button", { name: "Đối soát lượt check-in" })).toBeVisible();
  expect(await pendingKeys(page)).toHaveLength(1);
  await page.evaluate(({ email, code, id }) => {
    sessionStorage.setItem(
      `force:btc-undo-check-in:force-dev:${code}`,
      JSON.stringify({ principalEmail: email, eventCode: "force-dev", displayCode: code, registrationId: id, expectedVersion: 2, requestKey: crypto.randomUUID(), reason: "Lý do" }),
    );
  }, { email: btcA.email, code: r1.displayCode, id: r1.id });
  expect(await pendingKeys(page)).toHaveLength(2);
  await page.unroute("**/api/btc/events/force-dev/check-in");

  await admin.query("UPDATE btc_sessions SET revoked_at = clock_timestamp()");
  await page.getByRole("button", { name: "Đối soát lượt check-in" }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
  expect(await pendingKeys(page)).toEqual([]);

  // 2) Mở lại phiên cho BTC A, tạo pending rồi bấm Đăng xuất → xóa sạch pending.
  await openBtcSession(page, btcA.id);
  await page.goto(`/btc/events/force-dev/registrations/${r1.displayCode}`);
  await page.route("**/api/btc/events/force-dev/check-in", async (route) => {
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Lỗi tạm", requestId: "r2" }) });
  });
  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  expect(await pendingKeys(page)).toHaveLength(1);
  await page.evaluate(({ email, code, id }) => {
    sessionStorage.setItem(
      `force:btc-undo-check-in:force-dev:${code}`,
      JSON.stringify({ principalEmail: email, eventCode: "force-dev", displayCode: code, registrationId: id, expectedVersion: 2, requestKey: crypto.randomUUID(), reason: "Lý do" }),
    );
  }, { email: btcA.email, code: r1.displayCode, id: r1.id });
  expect(await pendingKeys(page)).toHaveLength(2);
  await page.unroute("**/api/btc/events/force-dev/check-in");

  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=logged_out$/);
  expect(await pendingKeys(page)).toEqual([]);

  // 3) Mở trang đăng nhập lý do hết phiên/đăng xuất và đổi sang phiên của tài khoản BTC B trên cùng tab: mọi pending cũ của BTC A bị dọn sạch, không tự gửi lại.
  await page.evaluate(({ email, code, id }) => {
    sessionStorage.setItem(
      `force:btc-check-in:force-dev:${code}`,
      JSON.stringify({ principalEmail: email, eventCode: "force-dev", displayCode: code, registrationId: id, expectedVersion: 1, requestKey: crypto.randomUUID() }),
    );
    sessionStorage.setItem(
      `force:btc-undo-check-in:force-dev:${code}`,
      JSON.stringify({ principalEmail: email, eventCode: "force-dev", displayCode: code, registrationId: id, expectedVersion: 2, requestKey: crypto.randomUUID(), reason: "Lý do" }),
    );
  }, { email: btcA.email, code: r2.displayCode, id: r2.id });

  let checkInCalls = 0;
  page.on("request", (req) => { if (req.url().endsWith("/check-in")) checkInCalls++; });

  await page.goto("/btc/login?reason=expired");
  await expect(page.getByRole("heading", { name: "Cần đăng nhập BTC" })).toBeVisible();
  expect(await pendingKeys(page)).toEqual([]);

  await openBtcSession(page, btcB.id);

  // Kể cả có bản pending lạc email trong sessionStorage ngay trước khi mở S06, S06 vẫn dọn sạch và không hiển thị Đối soát của người khác.
  await page.evaluate(({ email, code, id }) => {
    sessionStorage.setItem(
      `force:btc-check-in:force-dev:${code}`,
      JSON.stringify({ principalEmail: email, eventCode: "force-dev", displayCode: code, registrationId: id, expectedVersion: 1, requestKey: crypto.randomUUID() }),
    );
    sessionStorage.setItem(
      `force:btc-undo-check-in:force-dev:${code}`,
      JSON.stringify({ principalEmail: email, eventCode: "force-dev", displayCode: code, registrationId: id, expectedVersion: 2, requestKey: crypto.randomUUID(), reason: "Lý do" }),
    );
  }, { email: btcA.email, code: r2.displayCode, id: r2.id });

  await page.goto(`/btc/events/force-dev/registrations/${r2.displayCode}`);
  await expect(page.getByRole("button", { name: "Xác nhận check-in" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Đối soát lượt check-in" })).toHaveCount(0);
  expect(await pendingKeys(page)).toEqual([]);
  expect(checkInCalls).toBe(0);
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [r2.id])).rows[0]).toEqual({
    status: "registered",
    version: 1,
  });
});

test("US-09: dialog hoàn tác giữ Escape/focus, bắt lý do và hoàn tác trạng thái", async ({ page }) => {
  const operator = await principal({ "force-dev": ["read", "check_in", "undo_check_in"] });
  const r1 = await seedRegistration("force-dev", "Trần Ghi Nhầm", "ghinhamm@example.test", "checked");
  await openBtcSession(page, operator.id);
  await page.goto(`/btc/events/force-dev/registrations/${r1.displayCode}`);

  const opener = page.getByRole("button", { name: "Hoàn tác ghi nhận tham dự" });
  await expect(opener).toBeVisible();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Hoàn tác ghi nhận tham dự?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(dialog.getByText("Nhập lý do từ 1 đến 300 ký tự.")).toBeVisible();
  await expect(page.getByLabel("Lý do hoàn tác")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [r1.id])).rows[0]).toEqual({ status: "checked", version: 2 });

  await opener.click();
  const reasonInput = page.getByLabel("Lý do hoàn tác");
  await reasonInput.fill("😀".repeat(301));
  await dialog.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(dialog).toBeVisible();
  await expect(page.getByText("Nhập lý do từ 1 đến 300 ký tự.")).toBeVisible();
  await expect(reasonInput).toBeFocused();
  await reasonInput.fill("  Nhập nhầm người  ");
  await dialog.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(page.getByRole("status", { name: "Đã hoàn tác tham dự" })).toBeFocused();
  await expect(page.getByText("Đã đăng ký", { exact: true }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText("Đã đăng ký", { exact: true }).first()).toBeVisible();
  expect((await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [r1.id])).rows[0]).toEqual({
    status: "registered",
    version: 3,
    checked_at: null,
  });
  expect((await admin.query("SELECT reason FROM audit_entries WHERE action = 'undo_check_in' AND registration_id = $1", [r1.id])).rows[0].reason).toBe("Nhập nhầm người");
});

test("US-09: lỗi mạng sau commit giữ payload/key để đối soát đúng một lần", async ({ page, context }) => {
  const operator = await principal({ "force-dev": ["read", "undo_check_in"] });
  const registration = await seedRegistration("force-dev", "Trần Mất Phản Hồi", "undo-network@example.test", "checked");
  await openBtcSession(page, operator.id);
  await page.goto(`/btc/events/force-dev/registrations/${registration.displayCode}`);
  await page.getByRole("button", { name: "Hoàn tác ghi nhận tham dự" }).click();
  const reason = "Mất phản hồi sau khi ghi";
  await page.getByLabel("Lý do hoàn tác").fill(reason);

  const requestBodies: unknown[] = [];
  let first = true;
  await page.route("**/api/btc/events/force-dev/undo-check-in", async (route) => {
    requestBodies.push(route.request().postDataJSON());
    if (first) {
      first = false;
      await route.fetch();
      await route.abort("failed");
      return;
    }
    await route.continue();
  });

  await context.setOffline(true);
  await page.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(page.getByLabel("Lý do hoàn tác")).toBeFocused();
  await expect(page.getByText("Đang mất kết nối. Chưa thể cập nhật trạng thái.")).toBeVisible();
  expect(requestBodies).toHaveLength(0);
  expect(await pendingKeys(page)).toEqual([]);
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [registration.id])).rows[0]).toEqual({
    status: "checked",
    version: 2,
  });

  await context.setOffline(false);
  await page.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(page.getByRole("alert", { name: "Chưa xác định kết quả hoàn tác" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Đối soát lượt hoàn tác" })).toBeVisible();
  expect(requestBodies).toHaveLength(1);
  expect((await admin.query("SELECT status, version FROM registrations WHERE id = $1", [registration.id])).rows[0]).toEqual({
    status: "registered",
    version: 3,
  });

  await page.getByRole("button", { name: "Đối soát lượt hoàn tác" }).click();
  await expect(page.getByRole("status", { name: "Đã hoàn tác tham dự" })).toBeFocused();
  expect(requestBodies).toHaveLength(2);
  expect(requestBodies[1]).toEqual(requestBodies[0]);
  expect(await pendingKeys(page)).toEqual([]);
  expect((await admin.query("SELECT count(*) FROM audit_entries WHERE action = 'undo_check_in' AND registration_id = $1", [registration.id])).rows[0].count).toBe("1");
  expect((await admin.query("SELECT count(*) FROM command_receipts WHERE command = 'undo_check_in' AND registration_id = $1", [registration.id])).rows[0].count).toBe("1");
});

test("US-09: dialog chấp nhận đúng 300 Unicode code point ngoài BMP", async ({ page }) => {
  const operator = await principal({ "force-dev": ["read", "undo_check_in"] });
  const registration = await seedRegistration("force-dev", "Trần 300 Ký Tự", "undo-300@example.test", "checked");
  const reason = "😀".repeat(300);
  await openBtcSession(page, operator.id);
  await page.goto(`/btc/events/force-dev/registrations/${registration.displayCode}`);
  await page.getByRole("button", { name: "Hoàn tác ghi nhận tham dự" }).click();
  await page.getByLabel("Lý do hoàn tác").fill(reason);
  await page.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(page.getByRole("status", { name: "Đã hoàn tác tham dự" })).toBeFocused();
  expect((await admin.query(
    "SELECT reason, registration_version FROM audit_entries WHERE action = 'undo_check_in' AND registration_id = $1",
    [registration.id],
  )).rows[0]).toEqual({ reason, registration_version: 3 });
});

test("360px và 640px (zoom 200%): khu vực xác nhận check-in trên S06 không tràn ngang", async ({ page }) => {
  const operator = await principal({ "force-dev": ["read", "check_in"] });
  const r1 = await seedRegistration(
    "force-dev",
    "Nguyễn Thị Minh Châu Tên Rất Dài Để Kiểm Tra Khung Hẹp Check-in",
    "minhchau.verylongcheckin@student.example.edu.vn",
    "registered",
  );

  await openBtcSession(page, operator.id);

  for (const viewport of [{ width: 360, height: 780 }, { width: 640, height: 720 }]) {
    await page.setViewportSize(viewport);
    await page.goto(`/btc/events/force-dev/registrations/${r1.displayCode}`);
    const btn = page.getByRole("button", { name: "Xác nhận check-in" });
    await expect(btn).toBeVisible();
    const box = await btn.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }

  // Xác nhận ở 360px và kiểm tra trạng thái Đã tham dự + thông báo thành công cũng không tràn ngang.
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  await expect(page.getByRole("status", { name: "Đã ghi nhận tham dự" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
