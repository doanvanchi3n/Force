---
title: "US-06 — Vào đúng không gian BTC được phân công (core dev)"
status: implemented-dev
owner: TV04 (kimngan1805)
issue: "doanvanchi3n/Force#50"
branch: feat/us-06-btc-access-dev
---

# Spec US-06 — Quyền BTC core dev

Bản làm việc BMAD. Nguồn chuẩn vẫn là `docs/`; phần được chọn đã hợp nhất vào
AC, Data/API, Screen specs và Decision log (D-09…D-12).

## Intent

- Người dùng (TV04) chọn hướng 1 ngày 04/12/2026 (D-09): **phiên server + membership
  theo sự kiện**, dữ liệu hư cấu, chỉ dùng cho core dev.
- D-12 (cùng ngày): bỏ mã truy cập cấp sẵn, đăng nhập bằng **email + mã OTP 6 số gửi
  qua email** (dev: Mailpit), quản trị quản lý người dùng trong app tại `/btc/users`.
- Không tự xây hệ thống mật khẩu: không đăng ký tự do, không đặt/đổi/quên mật khẩu.
  OQ-02 (auth/mail thật) và OQ-07 (vai trò cụ thể) vẫn mở; pilot rà lại adapter.
- Đây là lớp quyền cho US-07…11: mọi route BTC dùng chung một guard server.
- Chốt luồng cùng TV04 (D-10): đăng nhập → danh sách sự kiện → bấm vào xem Tổng quan → sau này Danh sách/Check-in/Báo cáo. Hai vai trò: **quản trị BTC** (1–2 tài khoản) thấy mọi sự kiện với đủ quyền; **thành viên BTC** chỉ sự kiện được gán, giữ AC-06.3.

## Phạm vi

| Có | Không |
| --- | --- |
| Bảng principal BTC theo email, membership theo event, mã OTP, phiên BTC 8 giờ | Provider/SSO, mật khẩu, dịch vụ mail thật |
| Script tạo quản trị đầu tiên; trang Người dùng (thêm, vai trò, phân công, khóa) | Danh sách người tham dự (US-07), check-in/undo (US-08/09), báo cáo/xuất (US-10/11) |
| API đăng nhập/đăng xuất, danh sách event được phân công, workspace event | Toolbar đổi vai trò |
| Guard `authorizeBtc(request, eventCode, permission)` | Phân quyền chi tiết theo OQ-07 |
| Màn `/btc/login`, `/btc`, `/btc/events/{eventCode}` (+ `/registrations`, `/team` theo D-13), `/btc/users` | Pilot dữ liệu thật |

## Dữ liệu (migration `005_btc_access.sql`)

- `btc_principals`: id identity, email unique chữ thường ≤254, display_name 2–80, role admin/member
  (mặc định member), created_at, disabled_at.
- `btc_login_codes`: principal, code_hash SHA-256(`force-btc-otp:{principalId}:{code}`), hạn 10 phút,
  attempts 0–5, consumed_at. Mã mới hủy mã cũ; chờ 60 giây giữa hai lần gửi.
- `event_memberships`: PK (principal_id, event_id), permissions `text[]` không rỗng,
  bắt buộc có `read`, chỉ gồm read/check_in/undo_check_in/report/export.
- `btc_sessions`: token_hash PK, principal_id, created_at, expires_at mặc định +8h,
  revoked_at.
- App role `force_app`: principal SELECT/INSERT (email, tên, vai trò)/UPDATE (tên, vai trò, khóa);
  membership SELECT/INSERT/UPDATE quyền/DELETE; mã INSERT (principal, hash)/UPDATE (attempts,
  consumed_at); phiên INSERT (token_hash, principal_id)/UPDATE (revoked_at). Không xóa principal,
  không đổi email, không gia hạn mã/phiên. Quản trị đầu tiên: `npm run db:btc:admin`.
- Số migration 005 để chừa 004 cho US-05 (nhánh `feat/us-05-cancel-dev`).

## API

| Route | Quyền | Kết quả |
| --- | --- | --- |
| `POST /api/btc/login-code` `{ email }` | Origin+Host, giới hạn 30/phút | 200 `{ sent: true }` cho mọi email hợp lệ (chỉ BTC hoạt động nhận mail); 422; 429; 503 mail lỗi |
| `POST /api/btc/session` `{ email, code }` | Origin+Host, giới hạn 30/phút | 200 `{ authenticated: true }` + cookie `force_btc`; 422 sai định dạng; 401 mã sai/hết hạn/đã dùng/bị khóa; 429 |
| `DELETE /api/btc/session` | Origin+Host | Thu hồi phiên hiện tại, xóa cookie; 200 `{ authenticated: false }` |
| `GET /api/btc/events` | Phiên hợp lệ | `{ principal: { displayName }, events: [...] }` chỉ event có membership |
| `GET /api/btc/events/{eventCode}` | Phiên + `read` | `{ principal, event }` gồm quyền được cấp |
| `GET /api/btc/events/{eventCode}/summary` | Phiên + `report` | `{ total, registered, checked, cancelled }` |
| `GET /api/btc/events/{eventCode}/registrations`, `/team` | Phiên + `read` | Danh sách người đăng ký (tìm/lọc, ≤500) và ban tổ chức của sự kiện (D-13) |
| `POST /api/btc/events` | Phiên + role admin (Ban tổ chức) | Tạo sự kiện, 201 `{ eventCode }` (D-14) |
| `GET/POST /api/btc/users`, `PATCH /api/btc/users/{id}` | Phiên + vai trò admin | Danh sách/thêm/sửa người dùng; 422 trùng email, event lạ, tự khóa/hạ quyền, quản trị cuối |

- Không cookie/cookie sai/phiên hết hạn/thu hồi/principal bị khóa → 401
  `NOT_AUTHENTICATED` trước mọi truy vấn dữ liệu sự kiện.
- Event không tồn tại và event không được phân công trả **cùng** 403 `FORBIDDEN`,
  không lộ event có tồn tại hay không; thiếu quyền cụ thể cũng 403.
- Cookie `force_btc`: token 256 bit, HttpOnly, SameSite=Strict, Path=/, Max-Age
  28800, Secure trên HTTPS. DB chỉ giữ SHA-256; token/mã không vào JSON/URL/log.
- Đăng nhập mới thu hồi phiên BTC trước đó trên trình duyệt trong cùng transaction.

## UX (lấp khoảng trống ghi tại screen-specs)

- `/btc/login`: bước email → bước mã 6 số (one-time-code), gửi lại sau 60 giây, đổi email;
  lỗi trường + summary có focus, trạng thái đang gửi/xác minh, chờ khi 429; thành công sang `/btc`.
- `/btc/users` (chỉ quản trị): danh sách, form thêm/sửa trong trang, phân công sự kiện + chip quyền, khóa.
- Khu BTC tách khỏi header/footer người tham dự; AppShell sidebar 224px (design system) gồm Sự kiện,
  tab Tổng quan/Danh sách/Check-in/Báo cáo của sự kiện đang mở (tab chưa có hiện mờ kèm mã story),
  thẻ tài khoản kèm vai trò và Đăng xuất. Đăng nhập toàn màn hai cột.
- Luồng: đã có phiên mở `/btc/login` → vào thẳng `/btc`; 401 → tự về `/btc/login?reason=expired`;
  đăng xuất → `/btc/login?reason=logged_out`.
- `/btc`: loading “Đang xác minh phiên…”; 401 → bỏ dữ liệu, notice + nút đăng nhập;
  rỗng → “chưa được phân công sự kiện”; lưới thẻ sự kiện + quyền.
- `/btc/events/{eventCode}` (Tổng quan): 401 như trên; 403 → “không có quyền với sự kiện này”,
  không hiện dữ liệu; thành công → 4 thẻ số liệu (cần `report`), bento danh sách chờ US-07,
  lịch/địa điểm, quyền của bạn.
- Khi principal đổi hoặc phiên mất, UI xóa dữ liệu đang hiện và **không** tự gửi lại
  thao tác; story mutation sau phải gắn khóa chờ với principal.

## Kiểm chứng

- Unit: parse email/OTP/người dùng, gửi/xác minh OTP với store/mailer giả, guard, chỉ quản trị.
- Integration (DB `_test`): AC-06.1 chỉ trả event được phép; AC-06.2 không cookie,
  hết hạn, thu hồi, principal khóa; AC-06.3 đổi event A→B và event không tồn tại cùng
  403; OTP một lần/10 phút/5 lần sai/chờ 60 giây/email lạ; quản lý người dùng, quản trị cuối;
  Origin sai, rate limit, mail lỗi 503, privilege `force_app`, script quản trị đầu tiên.
- E2E (đọc mã từ hộp thư file): đăng nhập → danh sách → workspace; đổi URL sang event khác
  bị chặn; đăng xuất rồi quay lại bị yêu cầu đăng nhập; quản trị thêm/khóa thành viên.
