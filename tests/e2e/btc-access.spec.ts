import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { test, expect, type Page } from "@playwright/test";
import pg from "pg";
const appUrl = new URL(process.env.DATABASE_URL!); const adminUrl = new URL(process.env.MIGRATION_DATABASE_URL!);
if (process.env.TEST_DATABASE !== "true" || !adminUrl.pathname.endsWith("_test") || appUrl.host !== adminUrl.host || appUrl.pathname !== adminUrl.pathname) throw new Error("E2E BTC chỉ chạy trên DB _test riêng.");
if (process.env.MAIL_TRANSPORT !== "file") throw new Error("E2E BTC cần MAIL_TRANSPORT=file để đọc mã OTP.");
const outbox = process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox";
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
let seq = 0;
test.beforeEach(async () => {
  await rm(outbox, { recursive: true, force: true });
  await admin.query("TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals RESTART IDENTITY");
  await admin.query("INSERT INTO events(public_code,name,description,starts_at,ends_at,timezone,location) SELECT 'force-other','Sự kiện B hư cấu',description,starts_at,ends_at,timezone,'Phòng B bí mật' FROM events WHERE public_code='force-dev' ON CONFLICT DO NOTHING");
});
test.afterAll(async () => { await admin.end(); });
async function principal(events: Record<string, string[]>, role = "member", name = "BTC Thử") {
  const email = `btc${++seq}@example.com`;
  const { rows: [row] } = await admin.query("INSERT INTO btc_principals(email, display_name, role) VALUES ($1, $2, $3) RETURNING id", [email, name, role]);
  for (const [code, permissions] of Object.entries(events)) await admin.query("INSERT INTO event_memberships(principal_id,event_id,permissions) SELECT $1,id,$3 FROM events WHERE public_code=$2", [row.id, code, permissions]);
  return email;
}
/** Mã mới nhất gửi tới email trong hộp thư file của E2E. */
async function codeFor(email: string) {
  let found = "";
  await expect.poll(async () => {
    const files = (await readdir(outbox).catch(() => [] as string[])).sort();
    for (const file of files.reverse()) {
      const message = JSON.parse(await readFile(join(outbox, file), "utf8"));
      if (message.to === email) { found = message.subject.match(/(\d{6})$/)[1]; return true; }
    }
    return false;
  }, { timeout: 10_000 }).toBe(true);
  return found;
}
async function requestCode(page: Page, email: string) {
  await page.goto("/btc/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await expect(page.getByLabel("Mã xác nhận")).toBeFocused();
}
async function login(page: Page, email: string) {
  await requestCode(page, email);
  await page.getByLabel("Mã xác nhận").fill(await codeFor(email));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);
}
test("khu BTC không lồng header/footer công khai; trang người tham dự vẫn giữ", async ({ page }) => {
  await page.goto("/btc/login");
  await expect(page.locator(".btc-login-form")).toBeVisible();
  await expect(page.locator(".site-header")).toHaveCount(0);
  await expect(page.locator("footer")).toHaveCount(0);
  await expect(page.locator("main#main")).toHaveCount(1);
  await page.getByRole("link", { name: "← Về trang sự kiện cho người tham dự" }).click();
  await expect(page.locator(".site-header")).toBeVisible();
  await page.getByRole("link", { name: "Ban tổ chức" }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
});
test("AC-06.1: email → OTP → chỉ thấy event được phân công → workspace kèm quyền; cookie không đọc được bằng JS", async ({ page }) => {
  const email = await principal({ "force-dev": ["read", "check_in"] });
  await login(page, email);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Chào BTC Thử");
  await expect(page.locator(".btc-account")).toContainText("Cộng tác viên");
  await expect(page.getByRole("link", { name: "Người dùng" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "+ Tạo sự kiện" })).toHaveCount(0);
  const links = page.locator(".btc-event-grid h3 a");
  await expect(links).toHaveCount(1);
  await expect(page.getByText("Sự kiện B hư cấu")).toHaveCount(0);
  await expect(page.locator(".btc-event-perm")).toHaveCount(0);
  expect(await page.evaluate(() => document.cookie)).not.toContain("force_btc");
  await links.first().click();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev$/);
  await expect(page.getByLabel("Quyền được cấp")).toContainText("Xem danh sách");
  await expect(page.getByLabel("Quyền được cấp")).toContainText("Ghi nhận tham dự: được cấp");
  await expect(page.getByText("Số liệu tổng quan cần quyền")).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Mục của sự kiện" });
  await expect(tabs.getByRole("link", { name: "Tổng quan" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Về sự kiện" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lịch và địa điểm" })).toBeVisible();
  await page.goto("/btc/users");
  await expect(page.getByRole("heading", { name: "Chỉ dành cho Ban tổ chức" })).toBeVisible();
  await expect(page.locator(".btc-user-list")).toHaveCount(0);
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
  await login(page, await principal({ "force-dev": ["read"] }));
  await page.goto("/btc/login");
  await expect(page).toHaveURL(/\/btc$/);
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/btc\/login\?reason=logged_out$/);
  await expect(page.getByRole("heading", { name: "Đã đăng xuất" })).toBeVisible();
  await expect(page.locator(".btc-event-grid")).toHaveCount(0);
  await page.goto("/btc");
  await expect(page).toHaveURL(/\/btc\/login\?reason=expired$/);
  await expect(page.getByLabel("Email")).toBeVisible();
});
test("OTP: email sai định dạng/mã sai báo lỗi có focus; email lạ vẫn qua bước mã; đổi email; gửi lại có đếm ngược", async ({ page }) => {
  await page.goto("/btc/login");
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await expect(page.getByRole("alert", { name: "Chưa đăng nhập được" })).toBeFocused();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await requestCode(page, "nguoi-la@example.com");
  await expect(page.getByText("nguoi-la@example.com")).toBeVisible();
  await expect(page.getByRole("button", { name: /Gửi lại mã sau \d+ giây/ })).toBeDisabled();
  await page.getByLabel("Mã xác nhận").fill("123456");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert", { name: "Chưa đăng nhập được" })).toContainText("Mã không đúng hoặc đã hết hạn");
  await expect(page).toHaveURL(/\/btc\/login$/);
  await page.getByRole("button", { name: "Đổi email" }).click();
  const email = await principal({});
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await page.getByLabel("Mã xác nhận").fill("12");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByLabel("Mã xác nhận")).toHaveAttribute("aria-invalid", "true");
  await page.getByLabel("Mã xác nhận").fill(await codeFor(email));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);
  await expect(page.getByRole("heading", { name: "Chưa được phân công sự kiện" })).toBeVisible();
});
test("D-10: quản trị thấy mọi sự kiện, bấm vào xem tổng quan có số liệu", async ({ page }) => {
  await login(page, await principal({}, "admin", "Quản trị Thử"));
  await expect(page.locator(".btc-account")).toContainText("Ban tổ chức");
  const total = Number((await admin.query("SELECT count(*) FROM events")).rows[0].count);
  await expect(page.locator(".btc-event-grid h3 a")).toHaveCount(total);
  await page.locator(".btc-event-grid a[href=\"/btc/events/force-other\"]").click();
  await expect(page).toHaveURL(/\/btc\/events\/force-other$/);
  const stats = page.getByRole("list", { name: "Số liệu sự kiện" });
  await expect(stats).toContainText("Tổng đăng ký");
  await expect(stats).not.toHaveAttribute("aria-busy", "true");
  await expect(page.getByLabel("Quyền được cấp")).toContainText("Xuất dữ liệu");
});
test("D-13: vào sự kiện có tab Người đăng ký (tìm, lọc, giữ bộ lọc trên URL) và Ban tổ chức", async ({ page }) => {
  const email = await principal({ "force-dev": ["read"] }, "member", "Trực cửa");
  await principal({}, "admin", "Quản trị Thử");
  const { rows } = await admin.query("SELECT r.display_code, r.name FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.public_code='force-dev' ORDER BY r.created_at DESC, r.id DESC");
  await login(page, email);
  await page.goto("/btc/events/force-dev");
  const tabs = page.getByRole("navigation", { name: "Mục của sự kiện" });
  await tabs.getByRole("link", { name: "Người đăng ký" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev\/registrations$/);
  await expect(tabs.getByRole("link", { name: "Người đăng ký" })).toHaveAttribute("aria-current", "page");
  if (rows.length) {
    await expect(page.locator(".btc-table tbody tr")).toHaveCount(Math.min(rows.length, 500));
    await page.getByLabel("Tìm người đăng ký").fill(rows[0].display_code);
    await expect(page).toHaveURL(new RegExp(`q=${rows[0].display_code}`));
    await expect(page.locator(".btc-table tbody tr")).toHaveCount(1);
    await expect(page.locator(".btc-table")).toContainText(rows[0].name);
  } else {
    await expect(page.getByRole("heading", { name: "Chưa có ai đăng ký" })).toBeVisible();
  }
  await page.getByLabel("Tìm người đăng ký").fill("khong-co-ai-ten-nay");
  await expect(page.getByRole("heading", { name: rows.length ? "Không có người phù hợp" : "Chưa có ai đăng ký" })).toBeVisible();
  if (rows.length) {
    await page.getByRole("button", { name: "Bỏ lọc" }).click();
    await expect(page.getByLabel("Tìm người đăng ký")).toHaveValue("");
    await page.getByRole("button", { name: "Đã hủy" }).click();
    await expect(page.getByRole("button", { name: "Đã hủy" })).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/status=cancelled/);
    await page.reload();
    await expect(page.getByRole("button", { name: "Đã hủy" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".btc-table tbody .btc-status.registered")).toHaveCount(0);
  }
  await tabs.getByRole("link", { name: "Ban tổ chức" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/force-dev\/team$/);
  const team = page.locator(".btc-team > li");
  await expect(team).toHaveCount(2);
  await expect(team.filter({ hasText: "Quản trị Thử" })).toContainText("Toàn quyền với sự kiện");
  await expect(team.filter({ hasText: "(bạn)" })).toContainText("Xem danh sách");
  await expect(page.getByRole("link", { name: "Phân công người dùng" })).toHaveCount(0);
});
test("D-12: quản trị thêm người dùng, phân công event + quyền; người đó đăng nhập OTP thấy đúng; khóa thì bị chặn", async ({ page, browser }) => {
  await login(page, await principal({}, "admin", "Quản trị Thử"));
  await page.getByRole("link", { name: "Người dùng" }).click();
  await expect(page).toHaveURL(/\/btc\/users$/);
  await expect(page.getByRole("link", { name: "Người dùng" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".btc-user-list li")).toHaveCount(1);
  await page.getByRole("button", { name: "+ Thêm người dùng" }).click();
  await page.getByRole("button", { name: "Thêm người dùng", exact: true }).click();
  await expect(page.getByRole("alert", { name: "Chưa lưu được" })).toBeFocused();
  await page.getByLabel("Email").fill("Minh.Anh@Example.com");
  await page.getByLabel("Họ tên hiển thị").fill("Trần Minh Anh");
  const otherName: string = (await admin.query("SELECT name FROM events WHERE public_code='force-other'")).rows[0].name;
  const otherEvent = page.locator('.btc-assign-list li[data-event="force-other"]');
  await otherEvent.getByRole("checkbox").first().check();
  await otherEvent.getByRole("checkbox", { name: "Xem báo cáo" }).check();
  await expect(otherEvent.getByRole("checkbox", { name: "Xem danh sách" })).toBeDisabled();
  await page.getByRole("button", { name: "Thêm người dùng", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Đã thêm Trần Minh Anh" })).toBeVisible();
  const row = page.locator(".btc-user-list li").filter({ hasText: "minh.anh@example.com" });
  await expect(row).toContainText(otherName);
  await expect(row).toContainText("Cộng tác viên");

  const member = await browser.newPage();
  await login(member, "minh.anh@example.com");
  await expect(member.locator(".btc-event-grid h3 a")).toHaveCount(1);
  await expect(member.locator(".btc-event-grid a[href=\"/btc/events/force-other\"]")).toBeVisible();

  await row.getByRole("button", { name: "Sửa Trần Minh Anh" }).click();
  await expect(page.getByLabel("Email")).toHaveAttribute("readonly", "");
  await page.getByLabel(/Khóa tài khoản/).check();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(row).toContainText("Đã khóa");
  await member.reload();
  await expect(member).toHaveURL(/\/btc\/login\?reason=expired$/);
  await member.close();

  const self = page.locator(".btc-user-list li").filter({ hasText: "(bạn)" });
  await self.getByRole("button").click();
  await expect(page.getByRole("radio", { name: /Cộng tác viên/ })).toBeDisabled();
  await expect(page.getByLabel(/Khóa tài khoản/)).toBeDisabled();
});
test("D-14: Ban tổ chức tạo sự kiện → vào Tổng quan; trang công khai nhận đăng ký; cộng tác viên không tạo được", async ({ page, browser }) => {
  await admin.query("DELETE FROM events WHERE public_code LIKE 'workshop-e2e-tao-su-kien%'");
  await login(page, await principal({}, "admin", "Ban Tổ Chức Thử"));
  await page.getByRole("link", { name: "+ Tạo sự kiện" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/new$/);
  await page.getByRole("button", { name: "Tạo sự kiện" }).click();
  await expect(page.getByRole("alert", { name: "Chưa tạo được sự kiện" })).toBeFocused();
  await expect(page.getByLabel("Tên sự kiện")).toHaveAttribute("aria-invalid", "true");
  const day = new Date(Date.now() + 10 * 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 10);
  await page.getByLabel("Tên sự kiện").fill("Workshop E2E: Tạo sự kiện");
  await page.getByLabel("Mô tả").fill("Buổi chia sẻ kinh nghiệm.\nDiễn giả: Khách mời CLB.");
  await page.getByLabel(/Bắt đầu/).fill(`${day}T18:00`);
  await page.getByLabel(/Kết thúc/).fill(`${day}T20:30`);
  await page.getByLabel("Địa điểm").fill("Hội trường A · Cơ sở chính");
  await page.getByRole("button", { name: "Tạo sự kiện" }).click();
  await expect(page).toHaveURL(/\/btc\/events\/workshop-e2e-tao-su-kien$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Workshop E2E: Tạo sự kiện");
  await expect(page.locator(".btc-event-head")).toContainText("18:00–20:30");
  await expect(page.locator(".btc-event-head")).toContainText("Đang nhận đăng ký");
  await expect(page.locator(".btc-description")).toContainText("Diễn giả: Khách mời CLB.");
  await page.goto("/events/workshop-e2e-tao-su-kien");
  await expect(page.getByRole("heading", { name: "Workshop E2E: Tạo sự kiện" })).toBeVisible();
  const member = await browser.newPage();
  await login(member, await principal({ "force-dev": ["read"] }));
  await member.goto("/btc/events/new");
  await expect(member.getByRole("alert").filter({ hasText: "Chỉ Ban tổ chức được tạo sự kiện" })).toBeVisible();
  await expect(member.getByLabel("Tên sự kiện")).toHaveCount(0);
  await member.close();
  await admin.query("DELETE FROM events WHERE public_code LIKE 'workshop-e2e-tao-su-kien%'");
});
