---
title: Force — Hướng dẫn khu Ban tổ chức (US-06) cho nhóm
status: active
updated: 2026-12-11
owner: TV04 (kimngan1805)
tags: [force, execution, handoff, btc]
---

# Khu Ban tổ chức: cách chạy, cách dùng, cách làm tiếp

Tài liệu cho bạn làm US-07…11 hoặc cần demo khu BTC. Quyết định gốc: D-09…D-14 trong
[decision log](decision-log.md); hợp đồng API chi tiết ở
[Data/API](../02-architecture/data-and-api-contracts.md); giao diện ở
[Screen specs](../03-ui-ux/screen-specs.md); bằng chứng AC ở
[Acceptance criteria](../01-product/acceptance-criteria.md). Lệnh môi trường chung vẫn theo
[README](../../README.md).

## 1. Lấy code và chạy lần đầu

Code US-06 ở nhánh `feat/us-06-btc-access-dev` (tách từ `feat/force-core-dev`, chưa merge).
Làm US-07 trở đi thì **tách nhánh mới từ nhánh này**, không push chung:

```bash
git fetch origin
git switch feat/us-06-btc-access-dev
git pull --ff-only
git switch -c feat/us-07-<ten-ban>
```

Chạy môi trường (thêm dịch vụ `mail` so với trước):

```bash
nvm use
npm ci
cp .env.example .env.local        # máy đã có .env.local: thêm 3 dòng SMTP_HOST, SMTP_PORT, MAIL_FROM từ .env.example
cp .env.test.example .env.test    # đã có: thêm MAIL_TRANSPORT=file, MAIL_OUTBOX_DIR=test-results/mail-outbox
docker compose up -d --wait db db-test mail
npm run db:migrate
npm run db:seed
npm run db:test:setup             # DB test cho integration/E2E
npm run db:btc:admin -- --email ban@example.com --name "Tên của bạn"
npm run db:demo                   # tùy chọn: thêm 2 sự kiện, ~100 đăng ký và 2 cộng tác viên mẫu
npm run dev
```

> DB dev cũ đã có bảng BTC từ bản “mã truy cập” trước ngày 04/12 thì migration 005 không
> tự đổi lại (migration không sửa bảng đã áp dụng). Dữ liệu dev là giả: chạy
> `docker compose down -v` rồi làm lại các lệnh trên. Lệnh này **xóa toàn bộ DB dev**.

## 2. Đăng nhập (email + mã OTP)

1. Mở `http://127.0.0.1:3000/btc/login`, nhập email đã tạo ở bước trên → **Gửi mã đăng nhập**.
2. Mở hộp thư thử Mailpit `http://127.0.0.1:8025`, mở mail “Mã đăng nhập Force: …”.
3. Nhập 6 số → vào `/btc`.

Quy tắc: mã sống 10 phút, dùng một lần, sai 5 lần thì hủy; gửi lại sau 60 giây. Email lạ
hoặc bị khóa vẫn thấy “đã gửi” nhưng không có mail (để không dò được ai là BTC). Phiên
8 giờ, cookie `force_btc` HttpOnly; đăng xuất thu hồi phiên. Không có mật khẩu.
Mail chỉ đi vào Mailpit cục bộ, không gửi ra Internet.

## 3. Vai trò và màn hình

| Vai trò (DB `role`) | Hiển thị | Làm được |
| --- | --- | --- |
| `admin` | **Ban tổ chức** | Tạo sự kiện, thấy mọi sự kiện với đủ 5 quyền, quản lý người dùng |
| `member` | **Cộng tác viên** | Chỉ sự kiện được phân công, với quyền được tick |

Năm quyền theo sự kiện: `read` (luôn có), `check_in`, `undo_check_in`, `report`, `export`.

| Đường dẫn | Nội dung |
| --- | --- |
| `/btc` | Danh sách sự kiện; Ban tổ chức có nút **+ Tạo sự kiện** |
| `/btc/events/new` | Form tạo sự kiện (giờ Việt Nam); tạo xong có trang công khai `/events/{mã}` |
| `/btc/events/{mã}` | Tab **Tổng quan**: số liệu (cần `report`), mô tả, lịch/địa điểm, quyền của bạn |
| `/btc/events/{mã}/registrations` | Tab **Người đăng ký** (S05): tìm tên/email/mã, lọc trạng thái, chọn người mở chi tiết, bộ lọc giữ trên URL |
| `/btc/events/{mã}/registrations/{mã-đối-chiếu}` | **Chi tiết & Check-in** (S06, US-07/08): đối chiếu thông tin (không tự check-in), xác nhận check-in đúng một lần và đối soát `requestKey` |
| `/btc/events/{mã}/registrations/{mã-đối-chiếu}` | **Hoàn tác US-09**: chỉ hiển thị cho quyền `undo_check_in`; dialog nhập lý do, hoàn tác checked về registered, giữ audit check-in cũ |
| `/btc/events/{mã}/team` | Tab **Ban tổ chức**: ai phụ trách sự kiện và quyền |
| `/btc/users` | Chỉ Ban tổ chức: thêm người theo email, vai trò, phân công sự kiện + quyền, khóa/mở |

Tab Báo cáo đang ghi “Sắp có”: chỗ để US-10/11 gắn vào (Check-in US-08 đã tích hợp vào luồng Người đăng ký S05→S06).

## 4. Làm story tiếp theo trên khu BTC

**Mọi API BTC mới phải đi qua guard dùng chung**, không tự đọc cookie hay tin role/event từ client (BR-09):

```ts
// app/api/btc/events/[eventCode]/check-in/route.ts (ví dụ cho US-08)
import { authorizeBtcRequest } from "../../../../../../src/infrastructure/btc-guard";
export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    const { principal, event } = await authorizeBtcRequest(request, (await context.params).eventCode, "check_in", true);
    // principal.principalId là người thao tác để ghi audit/receipt; event.eventCode đã được kiểm quyền.
  });
}
```

- Thứ tự guard: Origin/Host → phiên (401) → membership đúng event + quyền (403). Event không
  tồn tại, chưa được phân công và thiếu quyền trả **cùng một** lỗi 403.
- Tham số thứ tư `true` cho thao tác ghi (POST/PATCH/DELETE): bắt buộc Origin cùng site.
- Use case dạng thuần nằm ở `src/application/btc-access.ts` (`authorizeBtc`); store
  Postgres ở `src/infrastructure/btc-access.ts`.

**Giao diện**: tab mới đặt ở `app/btc/events/[eventCode]/<tab>/page.tsx` và trả về một
component trong `src/ui/BtcEvent.tsx`. Layout `app/btc/events/[eventCode]/layout.tsx` đã
xác minh phiên và giữ đầu trang/thanh tab khi đổi tab. Trong tab, lấy sự kiện và người đăng nhập
bằng `useWorkspace()`; gọi API bằng `useBtcResource(url, validator)` (401 tự về trang đăng nhập,
403 hiện thông báo không quyền). Thêm tab vào hàm `tabs(eventCode)` trong `BtcEvent.tsx` (bỏ dòng “Sắp có” tương ứng).

**Danh sách, chi tiết và check-in đã có sẵn** (`GET /api/btc/events/{mã}/registrations?q=&status=` và `GET /api/btc/events/{mã}/registrations/{displayCode}` cần `read`; `POST /api/btc/events/{mã}/check-in` cần `check_in` — US-07/08). US-09 (hoàn tác tham dự kèm lý do, quyền `undo_check_in`) sẽ gắn tiếp vào màn chi tiết S06 thay vì tạo bảng mới.

**DB**: `006_check_in.sql` đã mở BTC scope `(event_id, principal_id, command, request_key)` trên `command_receipts`, action `check_in` trên `audit_entries` và quyền `UPDATE (status, version, checked_at)` trên `registrations` cho `force_app`. Khi làm US-09 trở đi, thêm migration mới `007_…sql`, không sửa `001`–`006`. Cấp quyền cột cho `force_app` trong `scripts/migrate.mjs`, theo nguyên tắc chỉ cột cần thiết.

## 5. Test

```bash
npm test                     # unit
npm run test:integration     # DB _test, chạy tuần tự
npm run build                # dừng npm run dev trước
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:e2e
```

- Integration: gửi mã bị chặn bằng `vi.spyOn(mailer, "send")` để đọc mã OTP; helper `login(email)`
  và `principal(events, name, role)` ở đầu `tests/integration/btc-access.test.ts`.
- E2E: `MAIL_TRANSPORT=file` làm app ghi mail ra `test-results/mail-outbox/*.json`; helper
  `codeFor(email)` và `login(page, email)` ở đầu `tests/e2e/btc-access.spec.ts`.
  Máy dùng Chromium của Playwright thì bỏ biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.
- DB test có sẵn nhiều sự kiện từ test khác: đếm động, đừng giả định chỉ có `force-dev`.

Kết quả lần chạy cuối ngày 09/12/2026 ghi ở [AC](../01-product/acceptance-criteria.md) mục US-06.

## 6. Chưa làm / giới hạn

- Chưa sửa, xóa sự kiện; trang chủ vẫn chuyển tới `force-dev`, chưa có danh sách sự kiện công khai.
- Tìm kiếm chưa bỏ dấu (gõ “nguyen” không ra “Nguyễn”). Danh sách trả tối đa 500 dòng mới nhất.
- Chưa có trường diễn giả riêng (ghi trong mô tả).
- Mail thật, auth BTC cho pilot (OQ-02) và vai trò cụ thể tại cửa (OQ-07) vẫn mở; mọi thứ ở đây
  là core dev dữ liệu giả, chưa nghiệm thu client.

## 7. Lỗi hay gặp

| Triệu chứng | Cách xử lý |
| --- | --- |
| Bấm gửi mã mà Mailpit trống | `docker compose ps` xem `mail` chạy chưa; `.env.local` có `SMTP_PORT=1025`; đợi 60 giây nếu vừa gửi |
| “Chưa gửi được email” (503) | Mailpit tắt hoặc sai cổng SMTP |
| Đăng nhập xong vẫn “Chưa được phân công sự kiện” | Tài khoản là cộng tác viên chưa được phân công: vào `/btc/users` bằng tài khoản Ban tổ chức |
| Lỗi `permission denied` (42501) | Chưa chạy lại `npm run db:migrate` sau khi pull |
| Integration báo `ECONNREFUSED 55433` hoặc “Không tìm thấy sự kiện” | Docker chưa chạy, hoặc DB test (tmpfs) vừa bị xóa khi khởi động lại Docker: `docker compose up -d --wait db db-test mail` rồi `npm run db:test:setup` |
| Trang 503 sau `npm run build` | Build ghi đè `.next` của `npm run dev`: khởi động lại dev |
