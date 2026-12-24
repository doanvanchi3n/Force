import { test, expect } from "@playwright/test";
import pg from "pg";
const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("E2E chỉ được phép chạy khi cả app/admin cùng trỏ DB _test.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
test.beforeEach(async () => {
  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations=true WHERE public_code='force-dev'");
});
test.afterAll(async () => { await admin.end(); });
test("S01 có dữ liệu và404 thật; S02 sửa lỗi bằng bàn phím rồi lưu", async ({ page, request }) => {
  await page.goto("/events/force-dev");
  await expect(page.locator(".poster-event")).toBeVisible();
  await expect(page.getByText("Asia/Ho_Chi_Minh (UTC+07:00)")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByRole("link", { name: "Đăng ký tham gia" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.locator(".poster-form")).toBeVisible();
  await expect(page.getByLabel("Tên của bạn")).toHaveAttribute("required", "");
  await expect(page.getByLabel("Email", { exact: false })).toHaveAttribute("required", "");
  await expect(page.locator("form")).toHaveAttribute("novalidate", "");
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: /Kiểm tra lại thông tin|Chưa xác định kết quả/ })).toBeFocused();
  await page.getByRole("link", { name: "Nhập tên từ 2 đến 80 ký tự." }).click();
  await expect(page.getByLabel("Tên của bạn")).toBeFocused();
  await page.keyboard.type("  Ban Thu  ");
  await page.keyboard.press("Tab");
  await page.keyboard.type("BAN@EXAMPLE.TEST");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeFocused();
  await expect(page.getByText("FORCE-001", { exact: true })).toBeVisible();
  await expect(page.getByText("Đã đăng ký", { exact: true })).toBeVisible();
  const missing = await request.get("/events/missing");
  expect(missing.status()).toBe(404);
  const missingApi = await request.get("/api/events/missing"); expect(missingApi.status()).toBe(404);
});
test("đóng nhận chặn UI, deep link form và POST", async ({ page, request }) => {
  await admin.query("UPDATE events SET accepting_registrations=false WHERE public_code='force-dev'");
  await page.goto("/events/force-dev");
  await expect(page.getByRole("button", { name: "Đã ngừng nhận đăng ký" })).toBeDisabled();
  await page.goto("/events/force-dev/register");
  await expect(page.getByRole("button", { name: "Gửi đăng ký" })).toBeDisabled();
  const response = await request.post("/api/events/force-dev/registrations", { data: { name: "Ban Thu", email: "a@example.test", requestKey: crypto.randomUUID(), accessSecret: "ab".repeat(32) } });
  expect(response.status()).toBe(409);
  expect((await response.json()).code).toBe("REGISTRATION_CLOSED");
});
test("mobile360, tương đương zoom200% và không tràn nội dung", async ({ page }) => {
  for (const width of [360, 640]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/events/force-dev");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole("link", { name: "Đăng ký tham gia" }).click();
    await expect(page.getByRole("heading", { name: "Hẹn bạn tại sự kiện" })).toBeFocused({ timeout: 15_000 });
    await expect(page.getByLabel("Email", { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/form-${width}.png`, fullPage: true });
  }
  await page.screenshot({ path: "test-results/mobile-form.png", fullPage: true });
});
test("offline trước gửi giữ form, không queue; mất phản hồi sau commit replay cùng key/secret", async ({ page, context }) => {
  await page.goto("/events/force-dev/register");
  await page.getByLabel("Tên của bạn").fill("Ban Thu");
  await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: /Kiểm tra lại thông tin|Chưa xác định kết quả/ })).toContainText("Chưa gửi đăng ký");
  await expect(page.getByLabel("Tên của bạn")).toHaveValue("Ban Thu");
  expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("0");
  await context.setOffline(false);
  let lost = true;
  let limited = true;
  const bodies: string[] = [];
  await page.route("**/api/events/force-dev/registrations", async (route) => {
    bodies.push(route.request().postData()!);
    if (lost) { lost = false; await route.fetch(); await route.abort("failed"); }
    else if (limited) { limited = false; await route.fulfill({ status: 429, headers: { "Content-Type": "application/json", "Retry-After": "1" }, body: JSON.stringify({ code: "RATE_LIMITED", message: "Chờ thử lại", requestId: crypto.randomUUID() }) }); }
    else await route.continue();
  });
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: /Kiểm tra lại thông tin|Chưa xác định kết quả/ })).toContainText("Chưa xác định kết quả");
  await expect(page.getByLabel("Tên của bạn")).toBeDisabled();
  expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("1");
  await admin.query("UPDATE events SET accepting_registrations=false WHERE public_code='force-dev'");
  await page.reload();
  await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
  await expect(page.getByRole("alert", { name: /Kiểm tra lại thông tin|Chưa xác định kết quả/ })).toContainText("Hệ thống đang nhận nhiều lượt");
  expect(await page.evaluate(() => sessionStorage.length)).toBe(1);
  await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
  await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeVisible();
  expect(bodies).toHaveLength(3); expect(bodies.every((body) => body === bodies[0])).toBe(true);
  for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
  expect(await page.evaluate(() => sessionStorage.getItem("force:pending:force-dev"))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("force:handoff:force-dev"))).toBeTruthy();
});
test("timeout giữ lượt; double click chỉ một request; duplicate không lộ hồ sơ cũ", async ({ page }) => {
  await page.goto("/events/force-dev/register");
  await page.getByLabel("Tên của bạn").fill("Ban Thu");
  await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
  let attempts = 0;
  await page.route("**/api/events/force-dev/registrations", async (route) => {
    attempts++;
    if (attempts === 1) await new Promise((resolve) => setTimeout(resolve, 9_000));
    await route.continue().catch(() => {});
  });
  await page.getByRole("button", { name: "Gửi đăng ký" }).dblclick();
  await expect(page.getByRole("alert", { name: /Kiểm tra lại thông tin|Chưa xác định kết quả/ })).toContainText("Chưa xác định kết quả", { timeout: 12_000 });
  expect(attempts).toBe(1);
  await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
  await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeVisible();
  await page.getByLabel("Tôi đã lưu mã riêng ngoài tab này").check();
  await page.getByRole("button", { name: "Đã lưu, xem hồ sơ" }).click();
  await expect(page).toHaveURL(/\/registration$/);
  await page.goto("/events/force-dev/register");
  await page.getByLabel("Tên của bạn").fill("Nguoi Khac");
  await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: /Kiểm tra lại thông tin|Chưa xác định kết quả/ })).toContainText("Không thể tạo đăng ký mới");
  await expect(page.getByText("FORCE-001", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Tên của bạn")).toHaveValue("Nguoi Khac");
});
test("DB lỗi trả API503 và UI an toàn, không fixture fallback", async ({ page, request }) => {
  await admin.query("REVOKE SELECT ON events FROM force_app");
  try {
    const response = await request.get("/api/events/force-dev");
    expect(response.status()).toBe(503);
    expect(await response.json()).toMatchObject({ code: "TEMPORARY_FAILURE" });
    await page.goto("/events/force-dev");
    await expect(page.getByRole("heading", { name: "Chưa tải được sự kiện" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Đăng ký tham gia" })).toHaveCount(0);
  } finally { await admin.query("GRANT SELECT ON events TO force_app"); }
});
test("lượt lưu bị hỏng chặn lượt mới để tránh bỏ qua kết quả chưa xác định", async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("force:pending:force-dev", "invalid-json"));
  await page.goto("/events/force-dev/register");
  await expect(page.getByRole("alert", { name: "Kiểm tra lại thông tin" })).toContainText("Không đọc được lượt gửi");
  await expect(page.getByRole("button", { name: "Gửi đăng ký" })).toBeDisabled();
  expect((await admin.query("SELECT count(*) FROM registrations")).rows[0].count).toBe("0");
});

for (const [status, code] of [[403, "FORBIDDEN"], [409, "STATE_CONFLICT"]] as const) {
  test(`mất phản hồi commit rồi ${code} vẫn giữ command để retry`, async ({ page }) => {
    await page.goto("/events/force-dev/register");
    await page.getByLabel("Tên của bạn").fill("Ban Thu");
    await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
    const bodies: string[] = [];
    await page.route("**/api/events/force-dev/registrations", async (route) => {
      bodies.push(route.request().postData()!);
      if (bodies.length === 1) { await route.fetch(); await route.abort("failed"); }
      else if (bodies.length === 2) await route.fulfill({ status, json: { code, message: "Chưa thể xử lý", requestId: crypto.randomUUID() } });
      else await route.continue();
    });
    await page.getByRole("button", { name: "Gửi đăng ký" }).click();
    await expect(page.getByRole("alert", { name: "Chưa xác định kết quả" })).toBeVisible();
    const pending = await page.evaluate(() => sessionStorage.getItem("force:pending:force-dev"));
    expect(pending).toBeTruthy();
    await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
    await expect(page.getByRole("alert", { name: "Chưa xác định kết quả" })).toBeVisible();
    expect(await page.evaluate((saved) => sessionStorage.getItem("force:pending:force-dev") === saved, pending)).toBe(true);
    await expect(page.getByLabel("Tên của bạn")).toBeDisabled();
    await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
    await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeVisible();
    expect(bodies).toHaveLength(3); expect(bodies.every((body) => body === bodies[0])).toBe(true);
  });
}

for (const [label, data] of [["null", null], ["thiếu trường", { registrationId: "1", status: "registered" }]] as const) {
  test(`HTTP200 receipt ${label} giữ pending và báo chưa xác định`, async ({ page }) => {
    await page.goto("/events/force-dev/register");
    await page.getByLabel("Tên của bạn").fill("Ban Thu");
    await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
    const bodies: string[] = [];
    await page.route("**/api/events/force-dev/registrations", async (route) => {
      bodies.push(route.request().postData()!);
      if (bodies.length === 1) { await route.fetch(); await route.fulfill({ status: 200, json: { data, requestId: crypto.randomUUID() } }); }
      else await route.continue();
    });
    await page.getByRole("button", { name: "Gửi đăng ký" }).click();
    await expect(page.getByRole("alert", { name: "Chưa xác định kết quả" })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.length)).toBe(1);
    await expect(page.getByLabel("Email", { exact: false })).toBeDisabled();
    await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
    await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeVisible();
    expect(bodies).toHaveLength(2); expect(bodies.every((body) => body === bodies[0])).toBe(true);
  });
}

test("POST503 với JSON hợp lệ giữ storage, khóa sửa và đối soát nguyên command", async ({ page }) => {
  await page.goto("/events/force-dev/register");
  await page.getByLabel("Tên của bạn").fill("Ban Thu");
  await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
  const bodies: string[] = [];
  await page.route("**/api/events/force-dev/registrations", async (route) => {
    bodies.push(route.request().postData()!);
    if (bodies.length === 1) { await route.fetch(); await route.fulfill({ status: 503, json: { code: "TEMPORARY_FAILURE", message: "Tạm thời không thể xử lý", requestId: crypto.randomUUID() } }); }
    else await route.continue();
  });
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: "Chưa xác định kết quả" })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(1);
  await expect(page.getByLabel("Tên của bạn")).toBeDisabled();
  await expect(page.getByLabel("Email", { exact: false })).toBeDisabled();
  await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
  await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeVisible();
  expect(bodies).toHaveLength(2); expect(bodies.every((body) => body === bodies[0])).toBe(true);
});

test("rời form khi201 đang giữ không xóa pending; quay lại replay được", async ({ page }) => {
  await page.goto("/events/force-dev/register");
  await page.getByLabel("Tên của bạn").fill("Ban Thu");
  await page.getByLabel("Email", { exact: false }).fill("ban@example.test");
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let committed = false;
  let delivered = false;
  const bodies: string[] = [];
  await page.route("**/api/events/force-dev/registrations", async (route) => {
    bodies.push(route.request().postData()!);
    if (bodies.length === 1) {
      const response = await route.fetch(); committed = true;
      await held;
      await route.fulfill({ response }); delivered = true;
    } else await route.continue();
  });
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect.poll(() => committed).toBe(true);
  const pending = await page.evaluate(() => sessionStorage.getItem("force:pending:force-dev"));
  await page.getByRole("link", { name: "← Thông tin sự kiện" }).click();
  await expect(page.getByRole("heading", { name: "Hẹn gặp bạn ở đây" })).toBeVisible();
  release();
  await expect.poll(() => delivered).toBe(true);
  expect(await page.evaluate((saved) => sessionStorage.getItem("force:pending:force-dev") === saved, pending)).toBe(true);
  await page.getByRole("link", { name: "Đăng ký tham gia" }).click();
  await page.getByRole("button", { name: "Đối soát cùng lượt gửi" }).click();
  await expect(page.getByRole("heading", { name: "Đăng ký đã được ghi nhận" })).toBeVisible();
  expect(bodies).toHaveLength(2); expect(bodies.every((body) => body === bodies[0])).toBe(true);
  for (const table of ["registrations", "audit_entries", "command_receipts"]) expect((await admin.query(`SELECT count(*) FROM ${table}`)).rows[0].count).toBe("1");
});

test("điều hướng RSC đang giữ có pending status rồi hoàn tất và giữ404 thật", async ({ page, request }) => {
  await page.goto("/events/force-dev");
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/events/force-dev/register?*", async (route) => {
    if (route.request().headers().rsc === "1") await held;
    await route.continue();
  });
  const navigation = page.getByRole("link", { name: "Đăng ký tham gia" }).click();
  try { await expect(page.getByRole("status").filter({ hasText: "Đang tải trang…" })).toBeVisible(); }
  finally { release(); }
  await navigation;
  await expect(page.getByRole("heading", { name: "Hẹn bạn tại sự kiện" })).toBeVisible();
  expect((await request.get("/events/missing")).status()).toBe(404);
});
