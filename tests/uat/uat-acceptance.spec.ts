import { createHash, randomBytes } from "node:crypto";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) {
  throw new Error("UAT E2E chỉ chạy trên DB _test riêng.");
}
if (process.env.MAIL_TRANSPORT !== "file") throw new Error("UAT E2E cần MAIL_TRANSPORT=file.");

const outbox = process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox";
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
let seq = 0;

test.beforeEach(async () => {
  await rm(outbox, { recursive: true, force: true });
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("DELETE FROM events WHERE public_code <> 'force-dev'");
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
});

test.afterAll(async () => {
  await admin.end();
});

async function createPrincipal(events: Record<string, string[]>, role: "admin" | "member", name: string, email?: string) {
  const addr = email ?? `uat-${role}-${++seq}@example.com`;
  const { rows: [row] } = await admin.query(
    "INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id",
    [addr, name, role],
  );
  for (const [code, permissions] of Object.entries(events)) {
    await admin.query(
      "INSERT INTO event_memberships(principal_id, event_id, permissions) SELECT $1, id, $3 FROM events WHERE public_code = $2",
      [row.id, code, permissions],
    );
  }
  return { id: String(row.id), email: addr };
}

async function openBtcSession(page: Page, principalId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await admin.query("INSERT INTO btc_sessions(token_hash, principal_id) VALUES ($1, $2)", [tokenHash, principalId]);
  await page.context().addCookies([
    { name: "force_btc", value: token, url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Strict" },
  ]);
}

async function codeFor(email: string) {
  let found = "";
  await expect.poll(async () => {
    const files = (await readdir(outbox).catch(() => [] as string[])).sort();
    for (const file of files.reverse()) {
      const message = JSON.parse(await readFile(join(outbox, file), "utf8"));
      if (message.to === email) {
        found = message.subject.match(/(\d{6})$/)[1];
        return true;
      }
    }
    return false;
  }, { timeout: 10_000 }).toBe(true);
  return found;
}

async function seedRegistration(name: string, email: string, status: "registered" | "checked" | "cancelled" = "registered") {
  const secretHash = randomBytes(32).toString("hex");
  const { rows: [row] } = await admin.query(
    `INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash, status, version, checked_at)
     SELECT id, $1, $2, $3, $4, CASE WHEN $4 = 'registered' THEN 1 ELSE 2 END, CASE WHEN $4 = 'checked' THEN clock_timestamp() ELSE NULL END
     FROM events WHERE public_code = 'force-dev'
     RETURNING id, display_code`,
    [name, email.toLowerCase(), secretHash, status],
  );
  return { id: String(row.id), displayCode: row.display_code as string };
}

test("UAT-ST-01..05: Luồng Student đầy đủ từ xem sự kiện, đăng ký, giữ mã, tra cứu đến hủy", async ({ page, browser }) => {
  // UAT-ST-01: Mobile 360px & Desktop 1280px
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/events/force-dev");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("body")).toContainText("Asia/Ho_Chi_Minh");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("link", { name: /Đăng ký/i }).click();
  await expect(page).toHaveURL(/\/events\/force-dev\/register$/);

  // UAT-ST-02: Validation giữ tên hợp lệ khi email sai, sau đó đăng ký thành công
  await page.locator("#name").fill("Sinh Viên UAT");
  await page.locator("#email").fill("email-sai");
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();
  await expect(page.getByRole("alert", { name: "Kiểm tra lại thông tin" })).toBeVisible();
  await expect(page.locator("#name")).toHaveValue("Sinh Viên UAT");

  await page.locator("#email").fill("uat.student@example.test");
  await page.getByRole("button", { name: "Gửi đăng ký" }).click();

  // UAT-ST-03: Sao chép/giữ mã riêng 256-bit, xác nhận lưu ngoài tab và mở S03
  const secretField = page.locator("#private-code");
  await expect(secretField).toBeVisible();
  const accessCode = await secretField.inputValue();
  expect(accessCode).toMatch(/^\d+\.[0-9a-f]{64}$/);
  await page.locator("input[type='checkbox']").check();
  await page.getByRole("button", { name: "Đã lưu, xem hồ sơ" }).click();
  await expect(page).toHaveURL(/\/events\/force-dev\/registration$/);
  await expect(page.locator("body")).toContainText("Đã đăng ký");

  // UAT-ST-04: Tra cứu lại từ trình duyệt ẩn danh mới; nhập sai mã không lộ PII
  const incognito = await browser.newContext();
  const page2 = await incognito.newPage();
  await page2.goto("/events/force-dev/lookup");
  await page2.locator("#accessCode").fill("999.0000");
  await page2.getByRole("button", { name: "Mở hồ sơ" }).click();
  await expect(page2.getByRole("alert", { name: "Chưa mở được hồ sơ" })).toBeVisible();
  await expect(page2.locator("body")).not.toContainText("uat.student@example.test");

  await page2.locator("#accessCode").fill(accessCode);
  await page2.getByRole("button", { name: "Mở hồ sơ" }).click();
  await expect(page2).toHaveURL(/\/events\/force-dev\/registration$/);
  await expect(page2.locator("body")).toContainText("FORCE-001");
  await expect(page2.locator("body")).toContainText("Đã đăng ký");

  // UAT-ST-05: Hủy đăng ký -> Escape giữ nguyên -> Xác nhận hủy -> Đã hủy
  await page2.getByRole("button", { name: "Hủy đăng ký" }).click();
  await expect(page2.getByRole("dialog", { name: "Hủy đăng ký này?" })).toBeVisible();
  await page2.keyboard.press("Escape");
  await expect(page2.getByRole("dialog")).toHaveCount(0);
  await expect(page2.locator("body")).toContainText("Đã đăng ký");

  await page2.getByRole("button", { name: "Hủy đăng ký" }).click();
  await page2.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page2.locator(".badge")).toHaveText("Đã hủy");
  expect((await admin.query("SELECT status FROM registrations WHERE normalized_email = 'uat.student@example.test'")).rows[0].status).toBe("cancelled");
  await incognito.close();
});

test("UAT-EO-01..04: Luồng Event Organizer (OTP, tìm/lọc giữ filter, báo cáo BR-12, xuất CSV)", async ({ page }) => {
  const eo = await createPrincipal({ "force-dev": ["read", "report", "export"] }, "member", "Ban Tổ Chức UAT", "eo.uat@example.com");
  await seedRegistration("Nguyễn Văn An", "an.eo@example.test", "registered");
  await seedRegistration("Trần Thị Bình", "binh.eo@example.test", "checked");
  await seedRegistration("Lê Văn Cường", "cuong.eo@example.test", "cancelled");

  // UAT-EO-01: Đăng nhập OTP thực tế qua Mail outbox
  await page.goto("/btc/login");
  await page.getByLabel("Email").fill(eo.email);
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await expect(page.getByLabel("Mã xác nhận")).toBeFocused();
  await page.getByLabel("Mã xác nhận").fill(await codeFor(eo.email));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);

  // UAT-EO-02: Tìm kiếm, lọc trạng thái, vào chi tiết và quay lại giữ nguyên filter
  await page.goto("/btc/events/force-dev/registrations");
  await page.getByLabel("Tìm người đăng ký").fill("binh.eo@example.test");
  await page.getByLabel("Tìm người đăng ký").press("Enter");
  await page.getByRole("button", { name: "Đã tham dự" }).click();
  await expect(page).toHaveURL(/q=binh\.eo%40example\.test&status=checked$/);
  await page.locator(".btc-table tbody tr a").first().click();
  await expect(page).toHaveURL(/\/registrations\/FORCE-/);
  await page.getByRole("link", { name: /Quay lại danh sách/i }).click();
  await expect(page).toHaveURL(/q=binh\.eo%40example\.test&status=checked$/);

  // UAT-EO-03 & UAT-EO-04: Báo cáo tổng hợp (1 reg, 1 chk, 1 can -> 3 tổng, 2 hiệu lực, 50%) & tải CSV
  await page.goto("/btc/events/force-dev/report");
  await expect(page.locator(".btc-export-panel table tbody tr")).toHaveCount(3);
  await expect(page.locator("body")).toContainText("50%");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải tệp CSV" }).click();
  const download = await downloadPromise;
  const csvStream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of csvStream!) chunks.push(Buffer.from(chunk));
  const csvText = Buffer.concat(chunks).toString("utf8");
  expect(csvText).toContain("Mã đăng ký");
  expect(csvText).toContain("binh.eo@example.test");
  expect(csvText).toContain("cuong.eo@example.test");
});

test("UAT-AD-01..03: Luồng Administrator (tạo sự kiện, thêm Cộng tác viên, khóa tài khoản)", async ({ page, browser }) => {
  const adminUser = await createPrincipal({}, "admin", "Quản Trị UAT", "admin.uat@example.com");
  await openBtcSession(page, adminUser.id);

  // UAT-AD-01: Tạo sự kiện mới -> mở được trang công khai
  await page.goto("/btc/events/new");
  await page.getByLabel("Tên sự kiện").fill("Sự kiện UAT 2026");
  await page.getByLabel("Mô tả").fill("Mô tả sự kiện thử nghiệm UAT");
  await page.getByLabel("Bắt đầu").fill("2026-12-25T09:00");
  await page.getByLabel("Kết thúc").fill("2026-12-25T11:30");
  await page.getByLabel("Địa điểm").fill("Hội trường A");
  await page.getByRole("button", { name: "Tạo sự kiện" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/su-kien-uat-2026$/);

  await page.goto("/events/su-kien-uat-2026");
  await expect(page.getByRole("heading", { level: 1, name: "Sự kiện UAT 2026" })).toBeVisible();

  // UAT-AD-02: Thêm Cộng tác viên & phân quyền
  await page.goto("/btc/users");
  await page.getByRole("button", { name: "+ Thêm người dùng" }).click();
  await page.locator("#btc-user-email").fill("collab.uat@example.com");
  await page.locator("#btc-user-name").fill("Cộng Tác Viên UAT");
  const eventRow = page.locator("#btc-user-events li", { hasText: "Sự kiện UAT 2026" });
  await eventRow.locator("input[type='checkbox']").first().check();
  await eventRow.getByLabel("Ghi nhận tham dự").check();
  await page.locator(".btc-user-editor").getByRole("button", { name: "Thêm người dùng" }).click();
  await expect(page.locator(".btc-user-list")).toContainText("collab.uat@example.com");

  // UAT-AD-03: Khóa tài khoản đang có phiên -> phiên bị từ chối
  const { rows: [collabRow] } = await admin.query("SELECT id FROM btc_principals WHERE email = 'collab.uat@example.com'");
  const collabCtx = await browser.newContext();
  const collabPage = await collabCtx.newPage();
  await openBtcSession(collabPage, String(collabRow.id));
  await collabPage.goto("/btc");
  await expect(collabPage.locator("body")).toContainText("Sự kiện UAT 2026");

  // Admin khóa tài khoản
  await page.locator(".btc-user-list li", { hasText: "collab.uat@example.com" }).getByRole("button", { name: /Sửa/ }).click();
  await page.locator("#btc-user-disabled").check();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.locator(".btc-user-list li", { hasText: "collab.uat@example.com" })).toContainText("Đã khóa");

  await collabPage.reload();
  await expect(collabPage).toHaveURL(/\/btc\/login\?reason=expired$/);
  await collabCtx.close();
});

test("UAT-CO-01..03: Luồng Collaborator (scope sự kiện, check-in 1 lần, hoàn tác có lý do)", async ({ page }) => {
  const collab = await createPrincipal({ "force-dev": ["read", "check_in", "undo_check_in"] }, "member", "Cộng Tác Viên UAT", "co.uat@example.com");
  const reg = await seedRegistration("Phạm UAT", "pham.uat@example.test", "registered");

  // UAT-CO-01: Đăng nhập OTP, chỉ thấy sự kiện được giao, bị chặn /btc/users & /btc/events/new
  await page.goto("/btc/login");
  await page.getByLabel("Email").fill(collab.email);
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await page.getByLabel("Mã xác nhận").fill(await codeFor(collab.email));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);

  await page.goto("/btc/users");
  await expect(page.locator("body")).toContainText("Chỉ dành cho Ban tổ chức");
  await page.goto("/btc/events/new");
  await expect(page.locator("body")).toContainText("Chỉ Ban tổ chức được tạo sự kiện");

  // UAT-CO-02: Check-in một lần
  await page.goto(`/btc/events/force-dev/registrations/${reg.displayCode}`);
  await page.getByRole("button", { name: "Xác nhận check-in" }).click();
  await expect(page.locator(".btc-detail-card .btc-status.checked")).toHaveText("Đã tham dự");

  // UAT-CO-03: Hoàn tác check-in có lý do hợp lệ & lưu audit
  await page.getByRole("button", { name: "Hoàn tác ghi nhận tham dự" }).click();
  const undoDialog = page.getByRole("dialog", { name: "Hoàn tác ghi nhận tham dự?" });
  await expect(undoDialog).toBeVisible();
  await undoDialog.getByLabel("Lý do hoàn tác").fill("Kiểm thử UAT hoàn tác check-in nhầm");
  await undoDialog.getByRole("button", { name: "Xác nhận hoàn tác" }).click();
  await expect(page.getByRole("status", { name: "Đã hoàn tác tham dự" })).toBeVisible();
  await expect(page.locator(".btc-detail-card .btc-status")).toHaveText("Đã đăng ký");

  const audits = (await admin.query("SELECT action, reason FROM audit_entries WHERE registration_id = $1 ORDER BY id ASC", [reg.id])).rows;
  expect(audits.map((a) => a.action)).toEqual(["check_in", "undo_check_in"]);
  expect(audits[1].reason).toBe("Kiểm thử UAT hoàn tác check-in nhầm");
});

