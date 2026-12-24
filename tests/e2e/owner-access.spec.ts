import { randomBytes, randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";
const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("E2E owner chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
test.beforeEach(async () => {
  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations=true WHERE public_code='force-dev'");
});
test.afterAll(async () => { await admin.end(); });
async function create(page: Page, email = "ban@example.test") {
  const secret = randomBytes(32).toString("hex");
  const response = await page.request.post("/api/events/force-dev/registrations", { headers: { Origin: "http://127.0.0.1:3100" }, data: { name: "Ban Thu", email, requestKey: randomUUID(), accessSecret: secret } });
  expect(response.status()).toBe(201); const receipt = (await response.json()).data;
  return `${receipt.registrationId}.${secret}`;
}
async function open(page: Page, code: string) {
  await page.goto("/events/force-dev/lookup");
  await page.getByLabel("Mã truy cập riêng", { exact: false }).fill(code);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
  await expect(page).toHaveURL(/\/registration$/);
  await expect(page.getByText("FORCE-001", { exact: true })).toBeVisible();
}
test("create → giữ/copy mã qua reload → xác nhận đã lưu → S03 và reload, cookie không lộ JS", async ({ page, context }) => {
  await page.goto("/events/force-dev/register"); await page.getByLabel("Tên của bạn").fill("Ban Thu"); await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.locator(".poster-form")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeFocused();
  const code = await page.getByLabel("Mã truy cập riêng của bạn").inputValue();
  expect(code).toMatch(/^1\.[0-9a-f]{64}$/);
  await expect(page.getByRole("button", { name: "Đã lưu, xem hồ sơ" })).toBeDisabled();
  await page.reload(); await expect(page.getByLabel("Mã truy cập riêng của bạn")).toHaveValue(code);
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => { throw new Error("Denied"); } } }));
  await page.getByRole("button", { name: "Sao chép mã riêng" }).click();
  await expect(page.getByRole("status").filter({ hasText: "sao chép thủ công" })).toBeVisible();
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (value: string) => { if (value !== (document.getElementById("private-code") as HTMLTextAreaElement).value) throw new Error("Wrong code"); document.body.dataset.copied = "true"; } } }));
  await page.getByRole("button", { name: "Sao chép mã riêng" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã sao chép mã." })).toBeVisible();
  expect(await page.locator("body").getAttribute("data-copied")).toBe("true");
  await page.getByLabel("Tôi đã lưu mã riêng ngoài tab này").check();
  let fail = true;
  await page.route("**/api/events/force-dev/owner-access", async (route) => { if (fail) { fail = false; await route.fulfill({ status: 503, json: { code: "TEMPORARY_FAILURE" } }); } else await route.continue(); });
  await page.getByRole("button", { name: "Đã lưu, xem hồ sơ" }).click(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toBeFocused();
  await expect(page.getByLabel("Mã truy cập riêng của bạn")).toHaveValue(code);
  expect(await page.evaluate(() => !!sessionStorage.getItem("force:handoff:force-dev"))).toBe(true);
  await page.getByRole("button", { name: "Đã lưu, xem hồ sơ" }).click();
  await expect(page).toHaveURL(/\/registration$/); await expect(page.getByText("FORCE-001", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await page.evaluate(() => sessionStorage.getItem("force:handoff:force-dev"))).toBeNull();
  expect(await page.evaluate(() => document.cookie)).not.toContain("force_owner");
  const cookie = (await context.cookies()).find((item) => item.name === "force_owner")!;
  expect(cookie.httpOnly).toBe(true); expect(cookie.sameSite).toBe("Strict");
  await page.reload(); await expect(page.getByText("Đã đăng ký", { exact: true })).toBeVisible();
  for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
});
test("S04 trống/sai giữ mã, summary focus và link trường bằng bàn phím; ID/email/mã hiển thị không cấp quyền", async ({ page }) => {
  await create(page); await page.goto("/events/force-dev"); await page.getByRole("link", { name: "Tìm lại hồ sơ riêng" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toBeFocused();
  await page.getByRole("link", { name: "Nhập đầy đủ mã truy cập riêng đã lưu khi đăng ký." }).click(); await expect(page.getByLabel("Mã truy cập riêng")).toBeFocused();
  for (const code of ["1", "FORCE-001", "ban@example.test", `999.${"ab".repeat(32)}`]) {
    await page.getByLabel("Mã truy cập riêng").fill(code); await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
    await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toBeFocused(); await expect(page.getByLabel("Mã truy cập riêng")).toHaveValue(code);
    await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0); await expect(page).toHaveURL(/\/lookup(?:#accessCode)?$/);
  }
  await page.goto("/events/force-dev/registration?registrationId=1");
  await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Phiên truy cập thiếu"); await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
});
test("S03 lấy checked/cancelled hiện tại, không dựng mốc hủy hoặc ghi thêm", async ({ page }) => {
  const code = await create(page);
  await admin.query("UPDATE registrations SET status='checked', version=2, checked_at='2026-12-02T03:00:00Z'");
  await open(page, code); await expect(page.getByText("Đã tham dự", { exact: true })).toBeVisible(); await expect(page.getByText("Thời điểm tham dự", { exact: true })).toBeVisible();
  await admin.query("UPDATE registrations SET status='cancelled', version=3, checked_at=NULL");
  await page.getByRole("button", { name: "Đọc lại trạng thái" }).click(); await expect(page.getByText("Đã hủy", { exact: true })).toBeVisible();
  await expect(page.getByText("Thời điểm tham dự", { exact: true })).toHaveCount(0); await expect(page.getByText("Thời điểm hủy", { exact: true })).toHaveCount(0);
  expect((await admin.query("SELECT version FROM registrations")).rows[0].version).toBe(3);
  expect((await admin.query("SELECT count(*) FROM audit_entries")).rows[0].count).toBe("1");
});
test("phiên hết hạn xóa nội dung riêng; logout thu hồi và mã dùng lại trên thiết bị khác", async ({ page, browser }) => {
  const code = await create(page); await open(page, code);
  await admin.query("UPDATE owner_sessions SET created_at=clock_timestamp()-interval '9 hours', expires_at=clock_timestamp()-interval '1 hour'");
  await page.getByRole("button", { name: "Đọc lại trạng thái" }).click();
  await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toBeFocused(); await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
  await open(page, code); await page.getByRole("button", { name: "Đăng xuất phiên này" }).click();
  await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Đã đăng xuất và thu hồi"); await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
  await page.reload(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Phiên truy cập thiếu");
  const another = await browser.newContext({ baseURL: "http://127.0.0.1:3100" }); const anotherPage = await another.newPage();
  try { await open(anotherPage, code); await expect(anotherPage.getByText("Đã đăng ký", { exact: true })).toBeVisible(); }
  finally { await another.close(); }
});
test("S04 lỗi mạng/429 không báo mở xong, giữ mã và disabled khi chờ; retry không ghi Registration/audit/receipt", async ({ page }) => {
  const code = await create(page); await page.goto("/events/force-dev/lookup"); await page.getByLabel("Mã truy cập riêng").fill(code);
  let calls = 0;
  await page.route("**/api/events/force-dev/owner-access", async (route) => { calls++; if (calls === 1) await route.abort("failed"); else if (calls === 2) await route.fulfill({ status: 429, headers: { "Retry-After": "1" }, json: { code: "RATE_LIMITED" } }); else await route.continue(); });
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Chưa xác định kết quả"); await expect(page.getByLabel("Mã truy cập riêng")).toHaveValue(code);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click(); await expect(page.getByRole("button", { name: "Mở hồ sơ", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Mở hồ sơ", exact: true })).toBeEnabled({ timeout: 3_000 });
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click(); await expect(page).toHaveURL(/\/registration$/);
  for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
});
test("S04 pending/double click chỉ một request; mất phản hồi sau exchange và retry vẫn an toàn", async ({ page }) => {
  const code = await create(page); await page.goto("/events/force-dev/lookup"); await page.getByLabel("Mã truy cập riêng").fill(code);
  let attempts = 0; let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/events/force-dev/owner-access", async (route) => { attempts++; if (attempts === 1) { await route.fetch(); await gate; await route.abort("failed"); } else await route.continue(); });
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).dblclick(); await expect(page.getByRole("button", { name: "Đang mở quyền…" })).toBeDisabled(); expect(attempts).toBe(1);
  release(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Chưa xác định kết quả"); await expect(page.getByLabel("Mã truy cập riêng")).toHaveValue(code);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click(); await expect(page).toHaveURL(/\/registration$/);
  expect(attempts).toBe(2); expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("1");
});
test("S03 DB503/xóa cookie không hiện dữ liệu cũ và có hướng thử lại", async ({ page, context }) => {
  const code = await create(page); await open(page, code);
  await page.route("**/api/events/force-dev/registration", (route) => route.fulfill({ status: 503, json: { code: "TEMPORARY_FAILURE" } }));
  await page.getByRole("button", { name: "Đọc lại trạng thái" }).click(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Chưa tải được hồ sơ"); await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
  await page.unroute("**/api/events/force-dev/registration"); await page.getByRole("button", { name: "Đọc lại trạng thái" }).click(); await expect(page.getByText("FORCE-001", { exact: true })).toBeVisible();
  await context.clearCookies(); await page.getByRole("button", { name: "Đọc lại trạng thái" }).click(); await expect(page.getByRole("alert", { name: /Chưa mở được hồ sơ|Cần mở lại quyền truy cập|Chưa có kết quả mới/ })).toContainText("Phiên truy cập thiếu"); await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
});
test("S04/S03 và handoff dùng bàn phím, reflow360/640 không tràn", async ({ page }) => {
  const code = await create(page);
  for (const width of [360, 640]) {
    await page.setViewportSize({ width, height: 900 }); await page.goto("/events/force-dev/lookup");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await page.getByLabel("Mã truy cập riêng").focus(); await page.keyboard.type(code); await page.keyboard.press("Tab"); await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/registration$/); await expect(page.getByText("FORCE-001", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/owner-${width}.png`, fullPage: true });
    await page.goto("/events/force-dev/lookup"); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.goto("/events/force-dev/register"); await page.getByLabel("Tên của bạn").fill("Ban Hai"); await page.getByLabel("Email", { exact: false }).fill("hai@example.test"); await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByLabel("Mã truy cập riêng của bạn")).toBeVisible();
  for (const width of [360, 640]) { await page.setViewportSize({ width, height: 900 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); }
});
test("lỗi giữ handoff không bỏ pending; reload/replay vẫn bàn giao đúng mã gốc", async ({ page }) => {
  await page.goto("/events/force-dev/register");
  await page.evaluate(() => { const original = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key.startsWith("force:handoff:")) throw new Error("Full storage"); return original.call(this, key, value); }; });
  await page.getByLabel("Tên của bạn").fill("Ban Thu"); await page.getByLabel("Email", { exact: false }).fill("ban@example.test"); await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: "Chưa xác định kết quả" })).toBeFocused();
  const command = await page.evaluate(() => JSON.parse(sessionStorage.getItem("force:pending:force-dev")!));
  expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("1");
  await page.reload(); await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
  await expect(page.getByLabel("Mã truy cập riêng của bạn")).toHaveValue(`1.${command.accessSecret}`);
  expect(await page.evaluate(() => sessionStorage.getItem("force:pending:force-dev"))).toBeNull();
  for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
});
test("S03 focus khi DELETE logout đang chờ không đọc lại hoặc hiện hồ sơ sau thu hồi", async ({ page }) => {
  let reads = 0;
  await page.route("**/api/events/force-dev/registration", async (route) => {
    reads++;
    await route.fulfill({ json: { data: { registrationId: "7", displayCode: "FORCE-007", eventCode: "force-dev", status: "registered", version: 1, createdAt: "2026-12-02T00:00:00.000Z", checkedAt: null }, requestId: "fixture" } });
  });
  let release!: () => void; let pendingLogout = false;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/events/force-dev/owner-access", async (route) => {
    expect(route.request().method()).toBe("DELETE"); pendingLogout = true;
    await held; await route.fulfill({ json: { data: { authenticated: false }, requestId: "fixture" } });
  });
  await page.goto("/events/force-dev/registration"); await expect(page.getByText("FORCE-007", { exact: true })).toBeVisible();
  const before = reads;
  await page.getByRole("button", { name: "Đăng xuất phiên này" }).click(); await expect.poll(() => pendingLogout).toBe(true);
  try {
    await page.evaluate(async () => {
      const originalFetch = window.fetch;
      const startedReads: Promise<unknown>[] = [];
      window.fetch = (...args) => {
        const response = originalFetch(...args);
        if (String(args[0]).endsWith("/registration")) startedReads.push(response.then((result) => result.clone().text()));
        return response;
      };
      try {
        window.dispatchEvent(new Event("focus"));
        await Promise.all(startedReads);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      } finally { window.fetch = originalFetch; }
    });
  } finally { release(); }
  await expect(page.getByRole("alert", { name: "Cần mở lại quyền truy cập" })).toContainText("Đã đăng xuất và thu hồi");
  await expect(page.getByText("FORCE-007", { exact: true })).toHaveCount(0);
  expect(reads).toBe(before);
  await page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("pageshow")); });
  await expect(page.getByRole("alert", { name: "Cần mở lại quyền truy cập" })).toContainText("Đã đăng xuất và thu hồi");
  await expect(page.getByText("FORCE-007", { exact: true })).toHaveCount(0);
  expect(reads).toBe(before);
});
test("S03 logout lỗi vẫn cho thử lại và chỉ báo thu hồi sau DELETE thành công", async ({ page }) => {
  await page.route("**/api/events/force-dev/registration", (route) => route.fulfill({ json: { data: { registrationId: "7", displayCode: "FORCE-007", eventCode: "force-dev", status: "registered", version: 1, createdAt: "2026-12-02T00:00:00.000Z", checkedAt: null }, requestId: "fixture" } }));
  let attempts = 0;
  await page.route("**/api/events/force-dev/owner-access", async (route) => {
    attempts++;
    await route.fulfill({ status: attempts === 1 ? 503 : 200, json: attempts === 1 ? { code: "TEMPORARY_FAILURE", requestId: "fixture" } : { data: { authenticated: false }, requestId: "fixture" } });
  });
  await page.goto("/events/force-dev/registration"); await expect(page.getByText("FORCE-007", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất phiên này" }).click();
  await expect(page.getByRole("alert", { name: "Chưa có kết quả mới" })).toContainText("Chưa xác định kết quả đăng xuất");
  await expect(page.getByRole("button", { name: "Đăng xuất phiên này" })).toBeEnabled(); await expect(page.getByText("FORCE-007", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Đăng xuất phiên này" }).click();
  await expect(page.getByRole("alert", { name: "Cần mở lại quyền truy cập" })).toContainText("Đã đăng xuất và thu hồi");
  await expect(page.getByText("FORCE-007", { exact: true })).toHaveCount(0); expect(attempts).toBe(2);
});

for (const surface of ["lookup", "handoff"] as const) {
  test(`${surface}: POST mở quyền đến muộn không kéo người dùng về S03 hoặc xóa handoff`, async ({ page }) => {
    let code: string;
    if (surface === "lookup") { code = await create(page); await page.goto("/events/force-dev/lookup"); await page.getByLabel("Mã truy cập riêng", { exact: false }).fill(code); }
    else {
      await page.goto("/events/force-dev/register"); await page.getByLabel("Tên của bạn").fill("Ban Thu"); await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
      await page.getByRole("button", { name: "Gửi đăng ký" }).click();
      code = await page.getByLabel("Mã truy cập riêng của bạn").inputValue();
      await page.getByLabel("Tôi đã lưu mã riêng ngoài tab này").check();
    }
    let release!: () => void; let pending = false;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/events/force-dev/owner-access", async (route) => { const response = await route.fetch(); pending = true; await gate; await route.fulfill({ response }); });
    await page.getByRole("button", { name: surface === "lookup" ? "Mở hồ sơ" : "Đã lưu, xem hồ sơ", exact: true }).click();
    await expect.poll(() => pending).toBe(true);
    await page.getByRole("link", { name: surface === "lookup" ? "← Thông tin sự kiện" : "Về thông tin sự kiện", exact: true }).click();
    await expect(page).toHaveURL(/\/events\/force-dev$/);
    const completed = page.waitForResponse((response) => response.url().endsWith("/owner-access") && response.request().method() === "POST");
    release(); await completed;
    // Cho continuation sau fetch/JSON và React hoàn tất trước assertion âm.
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page).toHaveURL(/\/events\/force-dev$/);
    if (surface === "handoff") {
      expect(await page.evaluate(() => !!sessionStorage.getItem("force:handoff:force-dev"))).toBe(true);
      await page.goto("/events/force-dev/register"); await expect(page.getByLabel("Mã truy cập riêng của bạn")).toHaveValue(code);
    }
  });
}

test("GET401 cũ không xóa cookie exchange mới ở tab khác", async ({ page, context }) => {
  const code = await create(page);
  let release!: () => void; let pending = false;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/events/force-dev/registration", async (route) => { const response = await route.fetch(); expect(response.status()).toBe(401); pending = true; await gate; await route.fulfill({ response }); });
  await page.goto("/events/force-dev/registration"); await expect.poll(() => pending).toBe(true);
  const another = await context.newPage();
  try {
    await open(another, code);
    const token = (await context.cookies()).find((cookie) => cookie.name === "force_owner")!.value;
    release(); await expect(page.getByRole("alert", { name: "Cần mở lại quyền truy cập" })).toBeVisible();
    expect((await context.cookies()).find((cookie) => cookie.name === "force_owner")?.value).toBe(token);
    await another.reload(); await expect(another.getByText("FORCE-001", { exact: true })).toBeVisible();
  } finally { release(); await another.close(); }
});

test("logout200 rỗng/HTML/sai envelope không xác nhận thu hồi, vẫn cho retry", async ({ page }) => {
  const code = await create(page); await open(page, code);
  const invalid = [
    { contentType: "application/json", body: "" },
    { contentType: "text/html", body: "<html>ok</html>" },
    { contentType: "application/json", body: JSON.stringify({ data: { authenticated: true }, requestId: "fixture" }) },
    { contentType: "application/json", body: JSON.stringify({ data: { authenticated: false } }) },
  ];
  let attempts = 0;
  await page.route("**/api/events/force-dev/owner-access", async (route) => { if (attempts < invalid.length) await route.fulfill({ status: 200, ...invalid[attempts++] }); else await route.continue(); });
  for (let index = 0; index < invalid.length; index++) {
    await page.getByRole("button", { name: "Đăng xuất phiên này" }).click();
    await expect(page.getByRole("alert", { name: "Chưa có kết quả mới" })).toContainText("Chưa xác định kết quả đăng xuất");
    await expect(page.getByRole("button", { name: "Đăng xuất phiên này" })).toBeEnabled();
    await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Đăng xuất phiên này" }).click();
  await expect(page.getByRole("alert", { name: "Cần mở lại quyền truy cập" })).toContainText("Đã đăng xuất và thu hồi");
});

test("S03 từ chối status array, không biến dữ liệu sai thành Đã đăng ký", async ({ page }) => {
  await page.route("**/api/events/force-dev/registration", (route) => route.fulfill({ json: { data: { registrationId: "7", displayCode: "FORCE-007", eventCode: "force-dev", status: ["cancelled"], createdAt: "2026-12-02T00:00:00.000Z", checkedAt: null }, requestId: "fixture" } }));
  await page.goto("/events/force-dev/registration");
  await expect(page.getByRole("alert", { name: "Chưa có kết quả mới" })).toContainText("Chưa tải được hồ sơ");
  await expect(page.getByText("FORCE-007", { exact: true })).toHaveCount(0); await expect(page.getByText("Đã đăng ký", { exact: true })).toHaveCount(0);
});

test("S04 giữ trọn mã bigint tối đa có khoảng trắng ngoài trước khi parser trim", async ({ page }) => {
  const code = ` 9223372036854775807.${"ab".repeat(32)} `;
  let sent = "";
  await page.route("**/api/events/force-dev/owner-access", async (route) => { sent = route.request().postDataJSON().accessCode; await route.fulfill({ status: 401, json: { code: "NOT_AUTHENTICATED", requestId: "fixture" } }); });
  await page.goto("/events/force-dev/lookup"); await page.getByLabel("Mã truy cập riêng", { exact: false }).focus(); await page.keyboard.insertText(code);
  await expect(page.getByLabel("Mã truy cập riêng", { exact: false })).toHaveValue(code);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
  await expect.poll(() => sent).toBe(code);
});

test("quay tab tự đọc state mới và bỏ nội dung khi hết quyền, không cần bấm refresh", async ({ page }) => {
  const code = await create(page); await open(page, code);
  for (const eventName of ["focus", "pageshow", "visibilitychange"]) {
    await admin.query("UPDATE registrations SET status='checked', checked_at=clock_timestamp()");
    await page.evaluate((name) => { (name === "visibilitychange" ? document : window).dispatchEvent(new Event(name)); }, eventName);
    await expect(page.getByText("Đã tham dự", { exact: true })).toBeVisible();
    await admin.query("UPDATE registrations SET status='registered', checked_at=NULL");
    await page.evaluate((name) => { (name === "visibilitychange" ? document : window).dispatchEvent(new Event(name)); }, eventName);
    await expect(page.getByText("Đã đăng ký", { exact: true })).toBeVisible();
  }
  await admin.query("UPDATE owner_sessions SET created_at=clock_timestamp()-interval '9 hours', expires_at=clock_timestamp()-interval '1 hour'");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByRole("alert", { name: "Cần mở lại quyền truy cập" })).toContainText("Phiên truy cập thiếu");
  await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
});
