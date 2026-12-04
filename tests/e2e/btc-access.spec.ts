import { createHash, randomBytes } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";
const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("E2E BTC chỉ chạy trên DB _test riêng.");
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
test.beforeEach(async () => {
  await admin.query("TRUNCATE btc_sessions, event_memberships, btc_principals RESTART IDENTITY");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other','Sự kiện B hư cấu',description,starts_at,ends_at,timezone,'Phòng B bí mật' FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});
test.afterAll(async () => { await admin.end(); });
async function principal(events: Record<string, string[]>, role = "member") {
  const secret = randomBytes(32).toString("hex");
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(display_name, role, access_secret_hash) VALUES ('BTC Thử', $2, $1) RETURNING id", [createHash("sha256").update(secret).digest("hex"), role]);
  for (const [code, permissions] of Object.entries(events)) await admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$3 FROM events WHERE public_code=$2", [row.id, code, permissions]);
  return `${row.id}.${secret}`;
}
async function login(page: Page, code: string) {
  await page.goto("/btc/login");
  await page.getByLabel("Mã truy cập BTC", { exact: false }).fill(code);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);
}
test("khu BTC không lồng header/footer công khai; trang người tham dự vẫn giữ", async ({ page }) => {
  await page.goto("/btc/login");
  await expect(page.locator(".site-header")).toHaveCount(0);
  await expect(page.locator("footer")).toHaveCount(0);
  await expect(page.locator("main#main")).toHaveCount(1);
  await page.getByRole("link", { name: "← Về trang sự kiện cho người tham dự" }).click();
  await expect(page.locator(".site-header")).toBeVisible();
  await page.getByRole("link", { name: "Ban tổ chức" }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
});
test("AC-06.1: đăng nhập → chỉ thấy event được phân công → workspace kèm quyền; cookie không đọc được bằng JS", async ({ page }) => {
  await login(page, await principal({ "force-dev": ["read", "check_in"] }));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào BTC Thử");
  await expect(page.locator(".btc-account")).toContainText("Thành viên BTC");
  const links = page.locator(".btc-event-grid h3 a");
  await expect(links).toHaveCount(1);
  await expect(page.getByText("Sự kiện B hư cấu")).toHaveCount(0);
  await expect(page.getByText("Ghi nhận tham dự")).toBeVisible();
  expect(await page.evaluate(() => document.cookie)).not.toContain("force_btc");
  await links.first().click();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Một buổi kết nối, nhiều ý tưởng mới");
  await expect(page.getByLabel("Quyền được cấp")).toContainText("Xem danh sách");
  await expect(page.getByText("Số liệu tổng quan cần quyền")).toBeVisible();
  await expect(page.getByRole("link", { name: "Tổng quan" })).toHaveAttribute("aria-current", "page");
});
test("AC-06.3: đổi URL sang event B → không quyền, không hiện dữ liệu B", async ({ page }) => {
  await login(page, await principal({ "force-dev": ["read"] }));
  for (const code of ["force-other", "khong-ton-tai"]) {
    await page.goto(`/btc/events/${code}`);
    await expect(page.getByRole("alert", { name: "Không có quyền với sự kiện này" })).toBeFocused();
    await expect(page.getByText(/Sự kiện B|Phòng B/)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Về danh sách sự kiện" })).toBeVisible();
  }
});
test("AC-06.2: chưa đăng nhập và sau đăng xuất đều dẫn đăng nhập, không còn dữ liệu", async ({ page }) => {
  await page.goto("/btc/events/force-dev");
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
  await expect(page.getByRole("heading", { name: "Cần đăng nhập BTC" })).toBeVisible();
  await expect(page.getByText("Phòng sinh hoạt CLB giả lập", { exact: false })).toHaveCount(0);
  await login(page, await principal({ "force-dev": ["read"] }));
  await page.goto("/btc/login");
  await expect(page).toHaveURL(/\/btc$/);
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=logged_out$/);
  await expect(page.getByRole("heading", { name: "Đã đăng xuất" })).toBeVisible();
  await expect(page.locator(".btc-event-grid")).toHaveCount(0);
  await page.goto("/btc");
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
  await expect(page.getByLabel("Mã truy cập BTC", { exact: false })).toBeVisible();
});
test("mã sai định dạng/sai mã báo lỗi có focus; tài khoản chưa phân công hiện trạng thái rỗng", async ({ page }) => {
  await page.goto("/btc/login");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert", { name: "Chưa đăng nhập được" })).toBeFocused();
  await expect(page.getByLabel("Mã truy cập BTC", { exact: false })).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Mã truy cập BTC", { exact: false }).fill(`1.${"0".repeat(64)}`);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert", { name: "Chưa đăng nhập được" })).toContainText("Kiểm tra mã BTC");
  await expect(page).toHaveURL(/\/btc\/login$/);
  await login(page, await principal({}));
  await expect(page.getByRole("heading", { name: "Chưa được phân công sự kiện" })).toBeVisible();
});
test("D-10: quản trị thấy mọi sự kiện, bấm vào xem tổng quan có số liệu", async ({ page }) => {
  await login(page, await principal({}, "admin"));
  await expect(page.locator(".btc-account")).toContainText("Quản trị BTC");
  const total = Number((await admin.query("SELECT count(*) FROM events")).rows[0].count);
  await expect(page.locator(".btc-event-grid h3 a")).toHaveCount(total);
  await page.locator(".btc-event-grid a[href=\"/btc/events/force-other\"]").click();
  await expect(page).toHaveURL(/\/btc\/events\/force-other$/);
  const stats = page.getByRole("list", { name: "Số liệu sự kiện" });
  await expect(stats).toContainText("Tổng bản ghi");
  await expect(stats).not.toHaveAttribute("aria-busy", "true");
  await expect(page.getByLabel("Quyền được cấp")).toContainText("Xuất dữ liệu");
});
