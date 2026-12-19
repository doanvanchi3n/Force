---
title: Force — Bản nháp Release Notes, Test Execution & Defect Log (Core Dev)
status: draft
scope: force-core-2026-11-27
updated: 2026-12-18
tags: [force, release, qa, defect-log]
---

# Bản nháp Release Notes, Báo cáo kiểm thử & Defect Log (`#65`)

> [!IMPORTANT]
> Đây là **bản nháp phục vụ kiểm tra cuối kỳ (`#65 Verify & Release`)** cho phiên bản **Core Dev dùng dữ liệu hư cấu** (`force-core-2026-11-27`, nền `c8be2ce` + các bản vá trên nhánh `docs/syllabus-alignment-ba-qa`). **Chưa phải bản phát hành pilot hay nghiệm thu từ VSC.**

---

## 1. Release Notes (Draft — Core Dev `v0.1.0-dev`)

### Điểm nổi bật đã triển khai (11/11 User Story — `E-01…E-03`)
1. **Luồng người tham dự (`E-01`, `US-01…05`):**
   - Xem chi tiết sự kiện công khai (`/events/{eventCode}`) với lịch hiển thị múi giờ `Asia/Ho_Chi_Minh (UTC+07:00)` và khóa đăng ký phía server (`409 REGISTRATION_CLOSED`).
   - Gửi đăng ký tên + email chuẩn hóa (`BR-02`), chống trùng `(event, normalizedEmail)` kể cả hồ sơ đã hủy (`BR-03`), giữ `requestKey` + secret 256-bit trong `sessionStorage` tab để đối soát khi timeout/503/mất phản hồi (`US-02`).
   - Handoff mã riêng `<registrationId>.<accessSecret>`, tra cứu tại `/events/{eventCode}/lookup` đổi cookie `force_owner` HttpOnly/SameSite=Strict 8 giờ (`US-03/04`), đọc trạng thái hiện tại ở `/events/{eventCode}/registration` và xác nhận hủy một lần với khóa lạc quan `expectedVersion` (`US-05`).
2. **Không gian Ban tổ chức & Đối chiếu tại cửa (`E-02`, `US-06…09`):**
   - Đăng nhập bằng **email + OTP 6 số** qua hộp thư thử Mailpit (`D-09…12`), quản lý Ban tổ chức/Cộng tác viên và phân quyền theo sự kiện (`/btc/users`), tạo sự kiện mới (`/btc/events/new`, `D-14`).
   - Tìm kiếm (tên/email/mã, thoát `%`/`_`), lọc 3 trạng thái giữ nguyên bộ lọc trên URL (`/btc/events/{eventCode}/registrations`) và mở chi tiết S06 bằng chuột/bàn phím mà không tự động check-in (`US-07`).
   - Check-in đúng một lần (`US-08`) khóa hàng `FOR UPDATE` chống race đa máy và đua song phương với lệnh hủy `US-05`, giữ `requestKey` đối soát khi 503/mất phản hồi.
   - Hoàn tác check-in (`US-09`) với quyền `undo_check_in` riêng, lý do 1–300 Unicode code point bắt buộc, ghi audit `actor / occurred_at / reason / registration_version` và giữ nguyên lịch sử check-in cũ.
3. **Tổng hợp & Xuất báo cáo (`E-03`, `US-10…11`):**
   - Trang Báo cáo S07 (`/btc/events/{eventCode}/report`) hiển thị 5 thẻ số liệu `BR-12` (`total`, `active`, `checked`, `cancelled`, `attendanceRatePercent`) và bảng đối chiếu đọc cùng snapshot, xử lý mẫu số `0` kèm nhãn `"Không có đăng ký còn hiệu lực"` (`US-10`).
   - Xem trước và tải tệp CSV UTF-8 có BOM, 4 cột core (gồm hồ sơ đã hủy) từ cùng snapshot `REPEATABLE READ READ ONLY` và vô hiệu hóa công thức bảng tính (`=`, `+`, `-`, `@`, `\t`, `\r` kể cả sau khoảng trắng) đồng nhất giữa preview và tệp tải về (`US-11`).

### Giới hạn đã biết (Known Limitations — Không che giấu)
- Chỉ chạy môi trường dev loopback (`127.0.0.1:3000`) với dữ liệu hư cấu và Mailpit cục bộ; chưa có email/QR/camera/MSSV/waitlist thật.
- `OQ-01…10` vẫn đang mở; chưa có client approval hoặc pilot dữ liệu thật.
- Các bản vá hồi quy trên nhánh `docs/syllabus-alignment-ba-qa` cần được chạy lại trọn bộ integration + E2E trên máy có Docker PostgreSQL 16 (`_test`).

---

## 2. Tổng hợp Test Execution Report (Tính đến 18/12/2026)

### Số liệu đã chạy trực tiếp trong phiên kiểm toán (không cần Docker DB)
- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 lỗi).
- `npm test` (`vitest run tests/unit`): **PASS** — **7/7 file, 120/120 unit tests** (`db-setup`: 10, `btc-access`: 28, `export`: 9, `registration`: 28, `owner-access`: 36, `summary`: 8, `create-limiter`: 1).
- `python scripts/check-doc-links.py`: **PASS** (0 liên kết nội bộ bị hỏng).
- `git diff --check`: **PASS** (0 lỗi whitespace).
- *Lưu ý:* `npm run test:integration` và `npm run test:e2e` **chưa chạy trực tiếp trong phiên kiểm toán này** do môi trường thực thi không có dịch vụ `docker compose` / PostgreSQL `_test` (`127.0.0.1:55433`).

### Số liệu lịch sử ghi nhận từ các PR trước trên `_test` (tham chiếu trước khi vá)
- **US-01/02 (`#44`, 01/12):** 39 unit, 20 integration, 14 E2E — PASS.
- **US-03/04 (`#44`, 02/12):** 60 unit, 33 integration, 32 E2E — PASS.
- **US-05 (`#57`, 04/12):** 75 unit, 47 integration, 37 E2E — PASS.
- **US-06 (`#59`, 04/12):** 80 unit, 51 integration, 41 E2E — PASS.
- **US-07 (`#60`, 10/12):** 98 unit, 68 integration, 50 E2E — PASS.
- **US-08 (`#61`, 11/12):** 101 unit, 75 integration, 55 E2E — PASS.
- **US-09 (`#62`, 11/12):** 103 unit PASS; integration/E2E bị block lúc làm spec do thiếu Docker, sau đó bổ sung code test và merge vào `main`.
- **US-11 (`#64`, 12/12 trên nền `908a6bd` + `feat/us-11-export-dev`):** 120/120 unit PASS; `btc-export.test.ts` PASS 3/3 (tổng suite integration `85/86` do lỗi ở `btc-check-in.test.ts:550`); `btc-export.spec.ts` PASS 2/2 (tổng suite E2E `57/60` do 2 lỗi ngoài US-11: `btc-check-in.spec.ts:123` và `btc-registrations.spec.ts:69`).

---

## 3. Defect Log tổng hợp (Lịch sử Review & Lỗi kiểm toán thực tế)

| ID | Nguồn / Commit phát hiện | Mức độ | Mô tả lỗi & Tác động AC | Trạng thái xử lý |
| --- | --- | --- | --- | --- |
| **DEF-01** | `spec-us-01-02` (`B1`–`B9`, `E1`, `V1`–`V3`) | Medium | Nhánh 4xx xóa pending kể cả `403/STATE_CONFLICT`; parser nhận ký tự NUL; race đóng nhận giữa SELECT và INSERT; guard `_test` chạy sau migrate. | **Closed** — Đã vá trước PR `#44` (`6435ae9`). |
| **DEF-02** | `spec-us-03-04` (`BH-01`–`08`, `EC-01`–`04`, `VG-01/02`) | Medium | GET 401 xóa cookie mới ở tab khác; S04/handoff thiếu mounted guard; `owner_sessions` mở quyền `INSERT` rộng; focus lúc logout gọi lại GET. | **Closed** — Đã vá trước PR `#44` (`6435ae9`). |
| **DEF-03** | PR `#62` (`0c5137e`) tại `src/ui/BtcEvent.tsx:682-700` | High (AC-08.2) | Khi hồ sơ đã `checked`, giao diện US-09 thay thế hoàn toàn nút disabled `"Xác nhận check-in"` và thông báo `"không cộng lặp"` bằng nút undo, làm sai `AC-08.2` và fail `tests/e2e/btc-check-in.spec.ts:123-124`. | **Fixed in branch** (`docs/syllabus-alignment-ba-qa`) — Giữ cả khối check-in disabled + lý do không cộng lặp và khối undo riêng; **chờ chạy lại E2E trên `_test`**. |
| **DEF-04** | PR `#62` (`0c5137e`) tại `tests/integration/btc-check-in.test.ts:547-550` | Medium | Test nâng cấp 006+007 gọi `row_to_json(audit_entries)` trước/sau khi chạy `007_undo_check_in.sql` (thêm cột `reason`, `registration_version`), làm fail assertion `85/86` trên `main`. | **Fixed in branch** (`docs/syllabus-alignment-ba-qa`) — So sánh chính xác các cột gốc và kiểm `reason IS NULL AND registration_version IS NULL`; **chờ chạy lại trên `_test`**. |
| **DEF-05** | `tests/e2e/btc-registrations.spec.ts:69` & `btc-export.spec.ts` trên `c8be2ce` | Low / Flaky | Đăng nhập qua OTP HTTP trong các suite sau `btc-access.spec.ts` làm tổng lượt vượt ngưỡng `btcLimiter` (30 lượt/phút), gây `429` khi chạy toàn bộ E2E tuần tự. | **Fixed in branch** (`docs/syllabus-alignment-ba-qa`) — Dùng helper tạo phiên DB `_test` tương tự `btc-check-in.spec.ts`; giữ `btc-access.spec.ts` kiểm OTP thật. |
| **DEF-06** | `US-10` trên `c8be2ce` | Medium (Coverage gap) | `US-10` (S07 summary) mới có unit + integration test, chưa có ca Playwright E2E kiểm DOM 5 `StatCard`, nhãn mẫu số 0, lỗi `503` ẩn số liệu và `360px`/`640px`. | **Fixed in branch** (`docs/syllabus-alignment-ba-qa`) — Bổ sung `tests/e2e/btc-summary.spec.ts`; **chờ chạy lại trên `_test`**. |
| **DEF-07** | `docs/` so với `c8be2ce` | Medium (Doc drift) | `README.md`, `current-sprint-or-phase.md`, `acceptance-criteria.md`, `screen-specs.md`, `data-and-api-contracts.md` bị tụt sau các PR `#59`–`#64`. | **Fixed in branch** (`docs/syllabus-alignment-ba-qa`). |
