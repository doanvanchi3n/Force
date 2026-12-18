---
title: Force — Ghi chú Phát hành (Release Notes)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Release Notes — Force Core Dev MVP

- **Phiên bản đề xuất:** `0.1.0-rc` (theo `package.json`: `"version": "0.1.0"` — **phiên bản chính thức chờ nhóm và client thống nhất**, chưa tạo Git tag phát hành)
- **Ngày tổng hợp:** `2026-12-18` (core source baseline `main` `c8be2ce`; delivery verification is documented for branch `docs/final-delivery-handoff`)
- **Phạm vi & Tương thích:** Core Dev MVP chạy dữ liệu giả trên Node.js `24.23.0` (`.nvmrc`), npm `10.8.2`, PostgreSQL `16.16-alpine`, Mailpit `v1.21`.

## 1. Tính năng mới (Features — US-01 → US-11)

- **Cổng Sinh viên (Student Portal):**
  - **US-01:** Xem thông tin chi tiết sự kiện (`/events/[eventCode]`), lịch kèm múi giờ `Asia/Ho_Chi_Minh (UTC+07:00)`, địa điểm và trạng thái mở/đóng đăng ký từ server.
  - **US-02:** Đăng ký tham dự (`/events/[eventCode]/register`) với chuẩn hóa tên/email, kiểm tra trùng `(event, normalizedEmail)` và idempotency `requestKey`.
  - **US-03:** Xem biên nhận kết quả và bàn giao mã riêng 256-bit (`OwnerHandoff`) với xác nhận đã lưu mã ngoài tab.
  - **US-04:** Tra cứu hồ sơ riêng (`/events/[eventCode]/lookup` → `/events/[eventCode]/registration`) qua phiên cookie `HttpOnly` 8 giờ cố định và nút đăng xuất thu hồi phiên.
  - **US-05:** Hủy đăng ký một lần có xác nhận dialog và đối soát khi mất kết nối.
- **Khu Ban tổ chức (BTC Workspace):**
  - **US-06 (D-09…D-14):** Đăng nhập không mật khẩu bằng email + mã OTP 6 số qua Mailpit (`/btc/login`), phân quyền Ban tổ chức / Cộng tác viên theo từng sự kiện, tạo sự kiện (`/btc/events/new`) và quản lý người dùng (`/btc/users`).
  - **US-07:** Tìm kiếm theo tên/email/mã, lọc trạng thái và xem chi tiết hồ sơ giữ bộ lọc URL (`/btc/events/[eventCode]/registrations`).
  - **US-08:** Check-in một lần (`/registrations/[displayCode]`) với khóa hàng PostgreSQL `FOR UPDATE` chống ghi đè đồng thời và đối soát `requestKey`.
  - **US-09:** Hoàn tác check-in có lý do bắt buộc (1–300 ký tự) và lưu vết audit đầy đủ.
  - **US-10:** Báo cáo tổng hợp số liệu theo BR-12 (`/btc/events/[eventCode]/report`).
  - **US-11:** Xem trước và tải tệp CSV UTF-8 4 cột từ cùng snapshot `REPEATABLE READ READ ONLY`, có chống CSV formula injection.

## 2. Cải tiến kỹ thuật & Kiểm chứng (Improvements & QA)

- Tách quyền DB rõ ràng giữa `force_admin` (chạy migration `001`–`007`) và `force_app` (ứng dụng runtime).
- Tách biệt hoàn toàn dữ liệu `force_dev` (volume bền vững) và `force_test` (tmpfs).
- Bảo vệ CSRF (`Origin`/`Host`), rate limiting ở các endpoint nhạy cảm và ẩn PII trong log kỹ thuật.
- Bổ sung GitHub Actions CI (`.github/workflows/ci.yml`) chạy `lint`, `typecheck`, `120` Unit, `86` Integration (PostgreSQL), `build`, `check-doc-links.py` và `60` E2E Chromium.

## 3. Sửa lỗi (Bug Fixes)

- Đồng bộ hồ sơ kiểm toán, tài liệu pha hiện tại và danh sách lỗi thực tế (`DEF-01` đã xử lý).
- Khắc phục 3 điểm trễ fixture/assertion sau migration `007` & US-09 trong `tests/integration/btc-check-in.test.ts` và `tests/e2e/btc-check-in.spec.ts`, đồng thời cách ly phiên `btc_sessions` trong `tests/e2e/btc-registrations.spec.ts` (`DEF-02` đã xử lý).
- Sửa lỗi hiển thị badge trạng thái trong `src/ui/BtcEvent.tsx` khi thực hiện check-in rồi hoàn tác liên tiếp trên cùng trang chi tiết S06 mà không reload (`DEF-06` đã xử lý, xác minh bởi `tests/uat/uat-acceptance.spec.ts`).

## 4. Giới hạn đã biết (Known Limitations)

- Chỉ sử dụng **dữ liệu hư cấu** và hộp thư thử **Mailpit** (`127.0.0.1:8025`); chưa tích hợp dịch vụ gửi email thật, mã QR thật hay camera quét vé.
- Mất mã riêng của sinh viên hiện **chưa hỗ trợ cấp lại tự động** (theo D-08, `OQ-06` đang mở).
- **Automated UAT:** ma trận ghi nhận `15/15` scenario mappings hoàn tất; Playwright runner xác minh `4/4` test groups. Mappings không phải 15 test cases hoặc 15 passed tests độc lập. **Human UAT** được ghi nhận là **Not Performed / Deferred** theo quyết định D-15 (`2026-12-18`). Chưa mở production công khai với dữ liệu sinh viên thật (`OQ-01…10`).

## 5. Release Readiness Checklist (Phạm vi `0.1.0-rc` Core Dev)

| Hạng mục kiểm tra | Trạng thái | Bằng chứng |
| --- | --- | --- |
| **Version Consistency** | **Ready (`0.1.0-rc` proposed)** | `package.json` (`0.1.0`), `.nvmrc` (`24.23.0`), `compose.yaml` (`postgres:16.16-alpine`, `mailpit:v1.21`) |
| **Production Build & Migrations** | **Verified** | `npm run build` (28 routes) & migrations `001`–`007` idempotent |
| **Automated QA & CI** | **Verified** | Local QA recorded: `120` Unit, `86` Integration, `60` Core E2E; Automated UAT runner `4/4` groups (15 scenario mappings). CI push `#50327233350` and PR `#50327245334` passed on `7919875`. Current workflow action upgrade still awaits CI confirmation on its resulting commit. |
| **Security Configuration** | **Verified (Dev)** | `Origin/Host` CSRF, `HttpOnly` cookie, OTP hash + `btcLimiter`, role tách `force_admin`/`force_app`, CSV neutralization |
| **Backup, Restore & Rollback** | **Documented** | `deployment-guide.md` (`pg_dump`/`pg_restore` + rollback container) |
| **Human UAT & Release Tag** | **Deferred / Pending Approval** | Automated UAT: **15 scenario mappings completed; 4/4 test groups passed** · Human UAT: **Not Performed / Deferred** (D-15). Chờ nhóm chốt tag nếu phát hành chính thức |

## 6. Cài đặt & Triển khai

Xem chi tiết quy trình cài đặt, biến môi trường, migration và chạy demo tại [Deployment Guide](deployment-guide.md) và [README.md](../../README.md).
