import { randomBytes, randomUUID } from "node:crypto";
import { readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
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
  throw new Error("E2E US-11 chỉ chạy trên DB _test riêng.");
}
if (process.env.MAIL_TRANSPORT !== "file") {
  throw new Error("E2E US-11 cần MAIL_TRANSPORT=file để đọc mã OTP.");
}

const outbox = process.env.MAIL_OUTBOX_DIR ?? "test-results/mail-outbox";
const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
let seq = 0;

test.beforeEach(async () => {
  await rm(outbox, { recursive: true, force: true });
  await admin.query(
    "TRUNCATE btc_sessions, btc_login_codes, event_memberships, btc_principals, owner_sessions, audit_entries, command_receipts, registrations RESTART IDENTITY",
  );
  await admin.query("UPDATE events SET accepting_registrations = true WHERE public_code = 'force-dev'");
});

test.afterAll(async () => {
  await admin.end();
});

async function principal(events: Record<string, string[]>, role = "member", name = "BTC Báo cáo") {
  const email = `btc-e2e-export-${++seq}@example.com`;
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
  return email;
}

async function codeFor(email: string) {
  let found = "";
  await expect
    .poll(
      async () => {
        const files = (await readdir(outbox).catch(() => [] as string[])).sort();
        for (const file of files.reverse()) {
          const message = JSON.parse(await readFile(join(outbox, file), "utf8"));
          if (message.to === email) {
            found = message.subject.match(/(\d{6})$/)[1];
            return true;
          }
        }
        return false;
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  return found;
}

async function login(page: Page, email: string) {
  await page.goto("/btc/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi mã đăng nhập" }).click();
  await page.getByLabel("Mã xác nhận").fill(await codeFor(email));
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/btc$/);
}

async function seedRegistration(name: string, email: string, status: "registered" | "checked" | "cancelled") {
  const secretHash = randomBytes(32).toString("hex");
  const checkedAt = status === "checked" ? new Date().toISOString() : null;
  await admin.query(
    `INSERT INTO registrations(event_id, name, normalized_email, access_secret_hash, status, checked_at)
     SELECT id, $1, $2, $3, $4, $5 FROM events WHERE public_code = 'force-dev'`,
    [name, email.trim().toLowerCase(), secretHash, status, checkedAt],
  );
}

test("AC-11.1 & AC-11.2: tải đúng snapshot đã preview không query lại ngầm, vô hiệu hóa công thức và cập nhật khi làm mới", async ({
  page,
}) => {
  await seedRegistration('  =SUM(A1), "Lan"', "+lan@example.test", "registered");
  await seedRegistration("Trần Quốc Bảo", "bao@example.test", "checked");
  await seedRegistration("Lê Thị Cúc", "cuc@example.test", "cancelled");

  const email = await principal({ "force-dev": ["read", "report", "export"] });
  await login(page, email);

  let exportCalls = 0;
  page.on("request", (req) => {
    if (req.url().includes("/api/btc/events/force-dev/exports") && req.method() === "POST") {
      exportCalls++;
    }
  });

  await page.goto("/btc/events/force-dev/report");
  const csvPre = page.getByLabel("Nội dung CSV sẽ tải");
  await expect(csvPre).toContainText("FORCE-001");
  await expect(csvPre).toContainText("Đã hủy");
  await expect(csvPre).toContainText(`"'  =SUM(A1), ""Lan"""`);
  const previewBeforeMutation = (await csvPre.textContent()) ?? "";
  expect(exportCalls).toBe(1);

  // Đổi dữ liệu DB ngầm sau khi đã preview
  await seedRegistration(`Người mới ${randomUUID().slice(0, 6)}`, "new@example.test", "registered");

  // Bấm tải ngay: KHÔNG gọi lại API, tệp tải về khớp 100% preview cũ
  const [download1] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Tải tệp CSV" }).click(),
  ]);
  expect(exportCalls).toBe(1);
  const path1 = await download1.path();
  const downloaded1 = (await readFile(path1!, "utf8")).replace(/^\uFEFF/, "");
  expect(downloaded1).toBe(previewBeforeMutation);

  // Bấm làm mới xem trước: gọi snapshot mới và tải đúng 4 bản ghi
  await page.getByRole("button", { name: "Làm mới xem trước" }).click();
  await expect(csvPre).toContainText("FORCE-004");
  expect(exportCalls).toBe(2);
  const previewAfterRefresh = (await csvPre.textContent()) ?? "";

  const [download2] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Tải tệp CSV" }).click(),
  ]);
  expect(exportCalls).toBe(2);
  const path2 = await download2.path();
  const downloaded2 = (await readFile(path2!, "utf8")).replace(/^\uFEFF/, "");
  expect(downloaded2).toBe(previewAfterRefresh);
});

test("AC-11.3: danh sách rỗng chỉ xuất tiêu đề; thiếu quyền export bị khóa; lỗi 503 giữ preview; 360px không tràn", async ({
  page,
}) => {
  const exportEmail = await principal({ "force-dev": ["read", "report", "export"] });
  await login(page, exportEmail);
  await page.goto("/btc/events/force-dev/report");

  const csvPre = page.getByLabel("Nội dung CSV sẽ tải");
  await expect(page.locator(".btc-export-empty")).toContainText("0 bản ghi");
  await expect(csvPre).toHaveText('"Mã đăng ký","Họ và tên","Email","Trạng thái"');

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Tải tệp CSV" }).click(),
  ]);
  const emptyCsv = (await readFile((await download.path())!, "utf8")).replace(/^\uFEFF/, "");
  expect(emptyCsv).toBe('"Mã đăng ký","Họ và tên","Email","Trạng thái"');

  // Lỗi 503 khi làm mới phải giữ preview hiện có và cho thử lại
  await page.route("**/api/btc/events/force-dev/exports", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ code: "TEMPORARY_FAILURE", message: "Lỗi tạm thời", requestId: "req-1" }),
    }),
  );
  await page.getByRole("button", { name: "Làm mới xem trước" }).click();
  await expect(page.locator(".btc-export-notice")).toContainText("chưa được làm mới");
  await expect(csvPre).toHaveText('"Mã đăng ký","Họ và tên","Email","Trạng thái"');
  await page.unroute("**/api/btc/events/force-dev/exports");

  // Kiểm tra 360px không tràn ngang và vẫn thấy tiêu đề cột Trạng thái
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.locator(".btc-export-table th").nth(3)).toBeVisible();
  const overflow360 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow360).toBe(false);

  // Tài khoản chỉ có report, không có export -> nút tải disabled
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/btc\/login/);
  const reportOnlyEmail = await principal({ "force-dev": ["read", "report"] });
  await login(page, reportOnlyEmail);
  await page.goto("/btc/events/force-dev/report");
  await expect(page.getByRole("button", { name: "Tải tệp CSV" })).toBeDisabled();
  await expect(page.getByText("Bạn chưa có quyền Xuất dữ liệu")).toBeVisible();
});
