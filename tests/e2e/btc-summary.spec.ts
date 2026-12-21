import { createHash, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (
  process.env.TEST_DATABASE !== "true" ||
  !adminUrl.pathname.endsWith("_test") ||
  appUrl.host !== adminUrl.host ||
  appUrl.pathname !== adminUrl.pathname
) {
  throw new Error("E2E US-10 chỉ chạy trên DB _test riêng.");
}

const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
let seq = 0;

test.beforeEach(async () => {
  await admin.query(
    "TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY",
  );
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
});

test.afterAll(async () => {
  await admin.end();
});

async function principal(events: Record<string, string[]>, role = "member", name = "BTC Tổng hợp") {
  const email = `btc-e2e-summary-${++seq}@example.com`;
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

async function openBtcSession(page: Page, principalId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await admin.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [tokenHash, principalId]);
  await page.context().addCookies([
    { name: "force_btc", value: token, url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Strict" },
  ]);
}

async function seedRegistration(name: string, email: string, status: "registered" | "checked" | "cancelled") {
  const secretHash = randomBytes(32).toString("hex");
  const checkedAt = status === "checked" ? new Date().toISOString() : null;
  await admin.query(
    `INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash, status, version, checked_at)
     SELECT id, $1, $2, $3, $4, CASE WHEN $4 = 'registered' THEN 1 ELSE 2 END, $5 FROM events WHERE public_code = 'force-dev'`,
    [name, email.trim().toLowerCase(), secretHash, status, checkedAt],
  );
}

test("AC-10.1 & AC-10.2: S07 hiển thị đúng 5 StatCard (2/1/1 -> 4/3/33%), ReportTable và 360px/640px không tràn", async ({ page }) => {
  await seedRegistration("Nguyễn An", "an@example.test", "registered");
  await seedRegistration("Trần Bình", "binh@example.test", "registered");
  await seedRegistration("Lê Chi", "chi@example.test", "checked");
  await seedRegistration("Phạm Dũng", "dung@example.test", "cancelled");

  const account = await principal({ "force-dev": ["read", "report"] });
  await openBtcSession(page, account.id);
  await page.goto("/btc/events/force-dev/report");

  const stats = page.getByRole("list", { name: "Số liệu tổng hợp sự kiện" });
  await expect(stats.locator(".btc-stat.total strong")).toHaveText("4");
  await expect(stats.locator(".btc-stat.active strong")).toHaveText("3");
  await expect(stats.locator(".btc-stat.checked strong")).toHaveText("1");
  await expect(stats.locator(".btc-stat.cancelled strong")).toHaveText("1");
  await expect(stats.locator(".btc-stat.rate strong")).toHaveText("33%");
  await expect(stats.locator(".btc-stat.rate")).toContainText("1/3 hồ sơ còn hiệu lực");
  await expect(page.getByText(/no-show/i)).toHaveCount(0);

  const table = page.locator(".btc-report-table");
  await expect(table).toContainText("Chờ check-in");
  await expect(table).toContainText("Đã tham dự");
  await expect(table).toContainText("Còn hiệu lực");
  await expect(table).toContainText("Đã hủy");
  await expect(table).toContainText("Tổng cộng");

  for (const viewport of [{ width: 360, height: 800 }, { width: 640, height: 720 }]) {
    await page.setViewportSize(viewport);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  }
});

test("AC-10.2 & AC-10.3: mẫu số 0 có nhãn rõ; 503 không giả số cũ/0; thiếu quyền report không rò số liệu", async ({ page }) => {
  await seedRegistration("Phạm Dũng", "dung@example.test", "cancelled");

  const reporter = await principal({ "force-dev": ["read", "report"] });
  await openBtcSession(page, reporter.id);
  await page.goto("/btc/events/force-dev/report");

  const stats = page.getByRole("list", { name: "Số liệu tổng hợp sự kiện" });
  await expect(stats.locator(".btc-stat.total strong")).toHaveText("1");
  await expect(stats.locator(".btc-stat.active strong")).toHaveText("0");
  await expect(stats.locator(".btc-stat.rate strong")).toHaveText("0%");
  await expect(stats.locator(".btc-stat.rate")).toContainText("Không có đăng ký còn hiệu lực");

  // Lỗi 503 khi bấm Làm mới số liệu: không giữ số cũ như mới cập nhật
  await page.route("**/api/btc/events/force-dev/summary", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Lỗi tạm", requestId: "sum-503" }),
    }),
  );
  await page.getByRole("button", { name: "Làm mới số liệu" }).click();
  await expect(page.locator(".btc-report-error")).toBeVisible();
  await expect(page.getByRole("list", { name: "Số liệu tổng hợp sự kiện" })).toHaveCount(0);
  await page.unroute("**/api/btc/events/force-dev/summary");

  // Thiếu quyền report (chỉ có read) -> không hiện StatCard/ReportTable
  const readOnly = await principal({ "force-dev": ["read"] });
  await openBtcSession(page, readOnly.id);
  await page.goto("/btc/events/force-dev/report");
  await expect(page.getByText("Số liệu báo cáo cần quyền")).toBeVisible();
  await expect(page.getByRole("list", { name: "Số liệu tổng hợp sự kiện" })).toHaveCount(0);
});
