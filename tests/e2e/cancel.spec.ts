import { randomBytes, randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";
const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("E2E US-05 chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
test.beforeEach(async () => {
  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("UPDATE events SET accepting_registrations=true WHERE public_code='force-dev'");
});
test.afterAll(async () => { await admin.end(); });
async function openOwn(page: Page) {
  const secret = randomBytes(32).toString("hex");
  const response = await page.request.post("/api/events/force-dev/registrations", { headers: { Origin: "http://127.0.0.1:3100" }, data: { name: "Ban Thu", email: "ban@example.test", requestKey: randomUUID(), accessSecret: secret } });
  expect(response.status()).toBe(201);
  const { registrationId } = (await response.json()).data;
  await page.goto("/events/force-dev/lookup");
  await page.getByLabel("Mã truy cập riêng", { exact: false }).fill(`${registrationId}.${secret}`);
  await page.getByRole("button", { name: "Mở hồ sơ", exact: true }).click();
  await expect(page).toHaveURL(/\/registration$/);
  await expect(page.getByText("Đã đăng ký", { exact: true })).toBeVisible();
}
const state = async () => (await admin.query("SELECT status, version FROM registrations WHERE id=1")).rows[0];
const cancelAudits = async () => (await admin.query("SELECT count(*) FROM audit_entries WHERE action='cancel'")).rows[0].count;

test("AC-05.2/05.1: Escape và “Giữ đăng ký” không gửi gì, trả focus; xác nhận hủy → Đã hủy qua reload", async ({ page }) => {
  await openOwn(page);
  let cancelRequests = 0;
  page.on("request", (request) => { if (request.url().endsWith("/registration/cancel")) cancelRequests++; });
  const opener = page.getByRole("button", { name: "Hủy đăng ký", exact: true });
  const dialog = page.getByRole("dialog", { name: "Hủy đăng ký này?" });

  await opener.click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("FORCE-001");
  await expect(page.getByRole("button", { name: "Giữ đăng ký" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden(); await expect(opener).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await page.getByRole("button", { name: "Giữ đăng ký" }).click();
  await expect(dialog).toBeHidden(); await expect(opener).toBeFocused();
  expect(cancelRequests).toBe(0);
  expect(await state()).toEqual({ status: "registered", version: 1 });
  await expect(page.getByText("Đã đăng ký", { exact: true })).toBeVisible();

  await opener.click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã hủy đăng ký này" })).toBeFocused();
  await expect(page.locator(".badge")).toHaveText("Đã hủy");
  await expect(page.getByRole("button", { name: "Hủy đăng ký", exact: true })).toHaveCount(0);
  expect(cancelRequests).toBe(1);
  expect(await state()).toEqual({ status: "cancelled", version: 2 });
  expect(await page.evaluate(() => sessionStorage.getItem("force:cancel:force-dev"))).toBeNull();

  await page.reload();
  await expect(page.locator(".badge")).toHaveText("Đã hủy");
  await expect(page.getByText("không cho đăng ký lại tự động")).toBeVisible();
  await expect(page.getByRole("button", { name: "Hủy đăng ký", exact: true })).toHaveCount(0);
  expect(await cancelAudits()).toBe("1");
});

test("AC-05.3: máy khác đã đổi phiên bản → báo xung đột, đọc lại, không hủy; hủy lại sau đối chiếu thành công", async ({ page }) => {
  await openOwn(page);
  await admin.query("UPDATE registrations SET version=2 WHERE id=1");
  await page.getByRole("button", { name: "Hủy đăng ký", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  const alert = page.getByRole("alert", { name: "Chưa có kết quả mới" });
  await expect(alert).toBeFocused(); await expect(alert).toContainText("Trạng thái hồ sơ đã thay đổi");
  await expect(page.getByText("Đã hủy", { exact: true })).toHaveCount(0);
  expect(await state()).toEqual({ status: "registered", version: 2 });
  expect(await cancelAudits()).toBe("0");

  await page.getByRole("button", { name: "Hủy đăng ký", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.locator(".badge")).toHaveText("Đã hủy");
  expect(await state()).toEqual({ status: "cancelled", version: 3 });
});

test("AC-05.3/BR-11: mất phản hồi sau commit → chưa xác định, giữ lượt qua reload, đối soát cùng lượt không ghi thêm", async ({ page }) => {
  await openOwn(page);
  let dropped = false;
  await page.route("**/api/events/force-dev/registration/cancel", async (route) => {
    if (!dropped) { dropped = true; await route.fetch(); await route.abort("failed"); } else await route.continue();
  });
  await page.getByRole("button", { name: "Hủy đăng ký", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByRole("alert", { name: "Chưa có kết quả mới" })).toContainText("Chưa xác định kết quả hủy");
  await expect(page.getByRole("status").filter({ hasText: "Đã hủy đăng ký này" })).toHaveCount(0);
  expect(await state()).toEqual({ status: "cancelled", version: 2 });

  await page.reload();
  const reconcile = page.getByRole("button", { name: "Đối soát lượt hủy" });
  await expect(reconcile).toBeVisible();
  await reconcile.click();
  await expect(page.getByRole("status").filter({ hasText: "Đã hủy đăng ký này" })).toBeFocused();
  await expect(reconcile).toHaveCount(0);
  expect(await state()).toEqual({ status: "cancelled", version: 2 });
  expect(await cancelAudits()).toBe("1");
});

test("AC-05.3: lỗi 503 không báo hủy xong; hồ sơ đã tham dự không có nút hủy", async ({ page }) => {
  await openOwn(page);
  await page.route("**/api/events/force-dev/registration/cancel", (route) => route.fulfill({ status: 503, json: { code: "TEMPORARY_FAILURE", message: "x", requestId: "r" } }));
  await page.getByRole("button", { name: "Hủy đăng ký", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByRole("alert", { name: "Chưa có kết quả mới" })).toContainText("Chưa xác định kết quả hủy");
  await expect(page.locator(".badge")).toHaveText("Đã đăng ký");
  expect(await state()).toEqual({ status: "registered", version: 1 });
  await page.unroute("**/api/events/force-dev/registration/cancel");
  await page.getByRole("button", { name: "Đối soát lượt hủy" }).click();
  await expect(page.locator(".badge")).toHaveText("Đã hủy");

  await admin.query("TRUNCATE owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await page.evaluate(() => sessionStorage.clear());
  await openOwn(page);
  await admin.query("UPDATE registrations SET status='checked', version=2, checked_at=clock_timestamp() WHERE id=1");
  await page.getByRole("button", { name: "Đọc lại trạng thái" }).click();
  await expect(page.locator(".badge")).toHaveText("Đã tham dự");
  await expect(page.getByRole("button", { name: "Hủy đăng ký", exact: true })).toHaveCount(0);
  await expect(page.getByText("không hủy được")).toBeVisible();
});

test("360px: dialog hủy không tràn ngang và thao tác được bằng bàn phím", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openOwn(page);
  await page.getByRole("button", { name: "Hủy đăng ký", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Hủy đăng ký này?" });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Xác nhận hủy" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".badge")).toHaveText("Đã hủy");
});
