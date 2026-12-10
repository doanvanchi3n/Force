import { randomBytes } from "node:crypto";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";

const appUrl = new URL(process.env.DATABASE_URL!);
const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) {
  throw new Error("E2E US-07 chỉ chạy trên DB _test riêng.");
}
if (process.env.MAIL_TRANSPORT !== "file") throw new Error("E2E US-07 cần MAIL_TRANSPORT=file để đọc mã OTP.");

const outbox = process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox";
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
let seq = 0;

test.beforeEach(async () => {
  await rm(outbox, { recursive: true, force: true });
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other','Sự kiện B hư cấu',description,starts_at,ends_at,timezone,'Phòng B bí mật' FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});

test.afterAll(async () => {
  await admin.end();
});

async function principal(events: Record<string, string[]>, role = "member", name = "BTC Thử") {
  const email = `btc${++seq}@example.com`;
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id", [email, name, role]);
  for (const [code, permissions] of Object.entries(events)) {
    await admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$3 FROM events WHERE public_code=$2", [row.id, code, permissions]);
  }
  return email;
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

async function login(page: Page, email: string) {
  await page.goto("/btc/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await expect(page.getByLabel("Mã xác nhận")).toBeFocused();
  await page.getByLabel("Mã xác nhận").fill(await codeFor(email));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);
}

test("AC-07.1 & AC-07.2: phân biệt rỗng và không khớp; tìm bằng Enter, lọc trạng thái và bỏ lọc", async ({ page }) => {
  const email = await principal({ "force-dev": ["read"] });
  await login(page, email);

  await page.goto("/btc/events/force-dev/registrations");
  await expect(page.getByRole("heading", { name: "Chưa có ai đăng ký" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Bỏ lọc" })).toHaveCount(0);
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(0);

  const r1 = await seedRegistration("force-dev", "Nguyễn Ngọc Lan", "lan@example.test", "registered");
  const r2 = await seedRegistration("force-dev", "Trần 100%_Minh", "minh_100%@example.test", "checked");
  await seedRegistration("force-dev", "Lê Hủy", "huy@example.test", "cancelled");
  await seedRegistration("force-other", "Người Sự Kiện B", "secretb@example.test", "registered");

  await page.reload();
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(3);
  await expect(page.getByText("Người Sự Kiện B")).toHaveCount(0);

  const search = page.getByLabel("Tìm người đăng ký");
  await search.fill("khong-ton-tai");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=khong-ton-tai/);
  await expect(page.getByRole("heading", { name: "Không có người phù hợp" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Bỏ lọc" })).toBeVisible();

  await page.getByRole("button", { name: "Bỏ lọc" }).click();
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(3);

  await search.fill("100%_");
  await search.press("Enter");
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".btc-table")).toContainText(r2.displayCode);
  await expect(page.locator(".btc-table")).toContainText("minh_100%@example.test");

  await page.getByRole("button", { name: "Đã đăng ký" }).click();
  await expect(page.getByRole("heading", { name: "Không có người phù hợp" })).toBeVisible();
  await page.getByRole("button", { name: "Bỏ lọc" }).click();

  await search.fill(r1.displayCode.toLowerCase());
  await search.press("Enter");
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".btc-table")).toContainText("Nguyễn Ngọc Lan");
});

test("AC-07.3: chọn bằng bàn phím và chuột giữ ngữ cảnh bộ lọc khi quay lại, không auto check-in, xử lý 404/422/403", async ({ page }) => {
  const email = await principal({ "force-dev": ["read"] });
  await login(page, email);

  const r1 = await seedRegistration("force-dev", "Nguyễn Ngọc Lan", "lan@example.test", "registered");
  const r2 = await seedRegistration("force-dev", "Phạm Gia Bảo", "bao@example.test", "registered");
  await seedRegistration("force-dev", "Vũ Mai", "mai@example.test", "checked");
  const other = await seedRegistration("force-other", "Khách Event B", "khachb@example.test", "registered");

  await page.goto("/btc/events/force-dev/registrations");
  const search = page.getByLabel("Tìm người đăng ký");
  await search.fill("example.test");
  await search.press("Enter");
  await page.getByRole("button", { name: "Đã đăng ký" }).click();
  await expect(page).toHaveURL(/q=example\.test/);
  await expect(page).toHaveURL(/status=registered/);
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(2);

  // Điều hướng bằng bàn phím: Tab tới link Chi tiết đầu tiên rồi Enter.
  const firstDetailLink = page.getByRole("link", { name: new RegExp(`Xem chi tiết.*${r2.displayCode}`) });
  await firstDetailLink.focus();
  await expect(firstDetailLink).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(new RegExp(`/btc/events/force-dev/registrations/${r2.displayCode}\\?q=example\\.test&status=registered$`));
  await expect(page.getByRole("heading", { level: 2, name: "Phạm Gia Bảo" })).toBeVisible();
  await expect(page.locator(".btc-detail-card")).toContainText("bao@example.test");
  await expect(page.locator(".btc-detail-card")).toContainText("Đã đăng ký");
  await expect(page.getByRole("button", { name: /Check-in/i })).toHaveCount(0);

  // Không tự động check-in khi mở chi tiết.
  const [dbRow] = (await admin.query("SELECT status, version, checked_at FROM registrations WHERE id = $1", [r2.id])).rows;
  expect(dbRow).toEqual({ status: "registered", version: 1, checked_at: null });
  expect((await admin.query("SELECT count(*) FROM audit_entries")).rows[0].count).toBe("0");

  // Quay lại bằng nút trong trang vẫn giữ nguyên bộ lọc.
  await page.getByRole("link", { name: "← Quay lại danh sách" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev\/registrations\?q=example\.test&status=registered$/);
  await expect(page.getByLabel("Tìm người đăng ký")).toHaveValue("example.test");
  await expect(page.getByRole("button", { name: "Đã đăng ký" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(2);

  // Mở bằng chuột lên hàng (tên người đăng ký) và quay lại bằng nút Back của trình duyệt.
  await page.locator(".btc-table tbody tr", { hasText: r1.displayCode }).getByText("Nguyễn Ngọc Lan").click();
  await expect(page).toHaveURL(new RegExp(`/btc/events/force-dev/registrations/${r1.displayCode}\\?q=example\\.test&status=registered$`));
  await page.goBack();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev\/registrations\?q=example\.test&status=registered$/);
  await expect(page.getByLabel("Tìm người đăng ký")).toHaveValue("example.test");

  // 404 và 422 và 403 trên sub-route chi tiết.
  await page.goto("/btc/events/force-dev/registrations/FORCE-999");
  await expect(page.getByRole("heading", { name: "Không tìm thấy người đăng ký" })).toBeVisible();
  await expect(page.getByRole("link", { name: "← Quay lại danh sách" })).toBeVisible();

  await page.goto("/btc/events/force-dev/registrations/FORCE-abc");
  await expect(page.getByRole("heading", { name: "Mã đăng ký không hợp lệ" })).toBeVisible();

  await page.goto(`/btc/events/force-other/registrations/${other.displayCode}`);
  await expect(page.getByRole("alert", { name: "Không có quyền với sự kiện này" })).toBeVisible();
  await expect(page.getByText("Khách Event B")).toHaveCount(0);
});

test("AC-07.3: cạnh tranh gõ/lọc nhanh; lỗi giữ dữ liệu cũ chưa làm mới + thử lại; 401 xóa dữ liệu", async ({ page }) => {
  const email = await principal({ "force-dev": ["read"] });
  await login(page, email);

  const r1 = await seedRegistration("force-dev", "Nguyễn Lan", "lan@example.test", "registered");
  const r2 = await seedRegistration("force-dev", "Trần Tuấn", "tuan@example.test", "checked");

  await page.goto("/btc/events/force-dev/registrations");
  await expect(page.locator(".btc-table tbody tr")).toHaveCount(2);

  // Cạnh tranh: request chậm (q=Lan) phát trước, chuyển ngay sang lọc Đã tham dự (nhanh).
  let releaseSlow!: () => void;
  let markSlowStarted!: () => void;
  const slowGate = new Promise<void>((resolve) => { releaseSlow = resolve; });
  const slowStarted = new Promise<void>((resolve) => { markSlowStarted = resolve; });
  await page.route("**/api/btc/events/force-dev/registrations?*", async (route) => {
    const url = route.request().url();
    if (url.includes("q=Lan") && !url.includes("status=checked")) {
      markSlowStarted();
      await slowGate;
    }
    await route.continue().catch(() => undefined);
  });

  await page.getByLabel("Tìm người đăng ký").fill("Lan");
  await page.getByLabel("Tìm người đăng ký").press("Enter");
  await slowStarted;
  await page.getByRole("button", { name: "Đã tham dự" }).click();
  await page.getByLabel("Tìm người đăng ký").fill("");
  await page.getByLabel("Tìm người đăng ký").press("Enter");

  await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);
  await expect(page.locator(".btc-table")).toContainText("Trần Tuấn");
  releaseSlow();
  await page.unroute("**/api/btc/events/force-dev/registrations?*");
  await expect(page.locator(".btc-table")).toContainText("Trần Tuấn");
  await expect(page.locator(".btc-table")).not.toContainText("Nguyễn Lan");

  // Lỗi 503 sau khi đã có danh sách → giữ kết quả cũ kèm nhãn chưa làm mới + Thử lại.
  let failList = true;
  await page.route("**/api/btc/events/force-dev/registrations*", async (route) => {
    if (failList) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Lỗi tạm thời", requestId: "r1" }) });
      return;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "Đã đăng ký" }).click();
  await expect(page.getByRole("status").filter({ hasText: /chưa làm mới/i }).first()).toBeVisible();
  await expect(page.locator(".btc-table")).toContainText("Trần Tuấn");

  failList = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.locator(".btc-table")).toContainText("Nguyễn Lan");
  await expect(page.locator(".btc-table")).not.toContainText("Trần Tuấn");
  await page.unroute("**/api/btc/events/force-dev/registrations*");

  // Lỗi 503 trên trang chi tiết sau khi đã tải → giữ chi tiết cũ + chưa làm mới + Thử lại; 401 → xóa dữ liệu và về login.
  await page.locator(".btc-table tbody tr", { hasText: r1.displayCode }).getByRole("link", { name: /Xem chi tiết/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Nguyễn Lan" })).toBeVisible();

  let detailStatus = 503;
  await page.route(`**/api/btc/events/force-dev/registrations/${r1.displayCode}`, async (route) => {
    if (detailStatus === 503) {
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Lỗi tạm thời", requestId: "r2" }) });
      return;
    }
    if (detailStatus === 401) {
      await route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ code: "NOT_AUTHENTICATED", message: "Hết phiên", requestId: "r3" }) });
      return;
    }
    await route.continue();
  });

  await page.getByRole("button", { name: "Làm mới" }).click();
  await expect(page.getByRole("status").filter({ hasText: /chưa làm mới/i })).toBeVisible();
  await expect(page.locator(".btc-detail-card")).toContainText("Nguyễn Lan");

  detailStatus = 200;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("status").filter({ hasText: /chưa làm mới/i })).toHaveCount(0);
  await expect(page.locator(".btc-detail-card")).toContainText(r1.displayCode);

  detailStatus = 401;
  await page.getByRole("button", { name: "Làm mới" }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
  await expect(page.locator(".btc-detail-card")).toHaveCount(0);
  expect(r2.displayCode).toBeTruthy();
});

test("360px và 640px (zoom 200%): danh sách và chi tiết không tràn ngang", async ({ page }) => {
  const email = await principal({ "force-dev": ["read"] });
  await login(page, email);
  const r1 = await seedRegistration("force-dev", "Nguyễn Thị Minh Châu Rất Dài Để Kiểm Tra Xuống Dòng", "minhchau.verylongemail@student.example.edu.vn", "checked");

  for (const viewport of [{ width: 360, height: 780 }, { width: 640, height: 720 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/btc/events/force-dev/registrations");
    await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);
    const listOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(listOverflow).toBe(false);

    await page.getByRole("link", { name: new RegExp(r1.displayCode) }).click();
    await expect(page.locator(".btc-detail-card")).toContainText(r1.displayCode);
    const detailOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(detailOverflow).toBe(false);
  }
});
