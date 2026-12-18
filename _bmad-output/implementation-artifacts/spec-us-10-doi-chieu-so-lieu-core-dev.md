---
title: 'US-10 — Đối chiếu số liệu với danh sách (Summary)'
type: feature
created: 2026-12-05
status: in-review
baseline_commit: 3b0ca7b
owner: DUCPHUC1612 (TV10)
issue: https://github.com/doanvanchi3n/Force/issues/54
route: dispatch
review_loop_iteration: 0
context:
  - '{project-root}/docs/01-product/acceptance-criteria.md'
  - '{project-root}/docs/02-architecture/data-and-api-contracts.md'
  - '{project-root}/docs/02-architecture/module-boundaries.md'
  - '{project-root}/docs/03-ui-ux/screen-specs.md'
---

## Intent

BTC có quyền `report` trên sự kiện xem được bảng số đếm tổng hợp (`registered`, `checked`, `cancelled`, `total`, `active`, tỷ lệ tham dự) tính từ **cùng một snapshot dữ liệu `registrations`** tại máy chủ, đảm bảo số liệu khớp với hồ sơ tham dự thực tế và minh bạch trong trường hợp mẫu số bằng 0. Chỉ core dev dữ liệu giả.

## Boundaries & Constraints

**Luôn:**
- BR-09: Kiểm tra phiên BTC và quyền `report` theo đúng `eventId` tại máy chủ; không dùng `DemoToolbar` hay route guard client làm bằng chứng phân quyền.
- BR-10: Đếm trực tiếp từ dữ liệu `registrations` trong cùng một snapshot DB nhất quán; không đếm theo số lần click hay sửa DB để khớp số.
- BR-12:
  - `total = registered + checked + cancelled`
  - `active = registered + checked`
  - `attendanceRatePercent = active > 0 ? Math.round((100 * checked) / active) : 0`
  - Khi `active === 0`: tỷ lệ `0%` kèm nhãn **"Không có đăng ký còn hiệu lực"**.
- BR-14: Không rò rỉ dữ liệu hay PII khi thiếu quyền hoặc lỗi tải.

**Không:**
- Không thêm waitlist, no-show, tự cấp điểm rèn luyện hoặc chứng nhận.
- Không gọi tỷ lệ tham dự là "tỷ lệ no-show".
- Không thực hiện mutation (INSERT/UPDATE/DELETE) trong luồng tổng hợp.
- Không hiển thị số `0` giả thay cho trạng thái lỗi tải, và không trình bày số liệu cũ như dữ liệu vừa cập nhật khi làm mới thất bại.

**Phụ thuộc chờ trước khi tích hợp:**
- Phụ thuộc **US-08** (và gián tiếp **US-06** auth BTC + `EventMembership` + **US-07**). Phần Domain thuần và Unit test có thể chuẩn bị trước trên nhánh; phần Auth/API/DB/E2E ghép sau khi US-06 & US-08 merge vào `main`.

## API (Kế thừa từ US-06 và giữ tương thích test US-06/US-08)

- `GET /api/btc/events/{eventCode}/summary` (đã triển khai tại `app/api/btc/events/[eventCode]/summary/route.ts`, bảo vệ bởi `authorizeBtc(..., "report")`):
  - Header: `Cache-Control: no-store, private`.
  - Thành công `200`: `{ data: { total, registered, checked, cancelled }, requestId }`.
  - Lỗi: `401 NOT_AUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `503 TEMPORARY_FAILURE`.
- Các chỉ số dẫn xuất theo `BR-12` (`active`, `attendanceRatePercent`, `hasActiveRegistrations`, `zeroDenominatorLabel`) được tính nhất quán bằng hàm thuần `computeEventSummary` tại `src/domain/summary.ts` từ đúng snapshot trả về của endpoint trên, tránh phá contract `{ total, registered, checked, cancelled }` đã khóa ở US-06/US-08.

## Dữ liệu

- **Chỉ đọc `registrations`**, không cần migration mới (nếu DB role `force_app` đã có quyền `SELECT` trên `registrations` và `events`).
- Dùng **một câu truy vấn tổng hợp nguyên tử** trên cùng snapshot:
  ```sql
  SELECT
    COUNT(*) FILTER (WHERE status = 'registered')::int AS registered,
    COUNT(*) FILTER (WHERE status = 'checked')::int AS checked,
    COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
    NOW() AT TIME ZONE 'UTC' AS snapshot_at
  FROM registrations
  WHERE event_id = $1;
  ```
- Đảm bảo cả 3 số đếm thuộc cùng một thời điểm nhất quán, thao tác lặp hoặc tải lại không làm số đếm lệch hồ sơ.

## UX (Surface S07)

- Thành phần: `StatCard` (tổng đăng ký, còn hiệu lực, đã check-in, đã hủy, tỷ lệ tham dự) và `ReportTable` (bảng đối chiếu chi tiết theo trạng thái).
- **5 trạng thái bắt buộc:**
  1. `Loading`: Hiển thị trạng thái đang tải số liệu; không hiện số `0` giả trước khi có phản hồi.
  2. `Empty` (`total === 0` hoặc `active === 0`): Hiển thị rõ `0` (không thay bằng dấu gạch `-`), tỷ lệ `0%` kèm nhãn **"Không có đăng ký còn hiệu lực"**.
  3. `Error`: Khi tải hoặc làm mới thất bại, hiển thị thông báo lỗi rõ ràng kèm nút thử lại; **không rò số liệu nếu mất quyền**, và **không trình bày số cũ như dữ liệu vừa cập nhật**.
  4. `Disabled`: Khóa nút "Làm mới" trong lúc đang tải hoặc khi mất quyền; nút sang luồng Xuất báo cáo (US-11) tách riêng theo quyền `export`.
  5. `Active`: Hiển thị đầy đủ các `StatCard`, `ReportTable` và mốc thời gian `snapshotAt` thực tế từ server.

## I/O & Edge-Case Matrix

| Tình huống | Kết quả kỳ vọng |
| --- | --- |
| `registered=2, checked=1, cancelled=1` | `total=4`, `active=3`, `attendanceRatePercent=33`, `zeroDenominatorLabel=null` |
| `registered=0, checked=0, cancelled=0` | `total=0`, `active=0`, `attendanceRatePercent=0`, `hasActiveRegistrations=false`, `zeroDenominatorLabel="Không có đăng ký còn hiệu lực"` |
| `registered=0, checked=0, cancelled=2` | `total=2`, `active=0`, `attendanceRatePercent=0`, `hasActiveRegistrations=false`, `zeroDenominatorLabel="Không có đăng ký còn hiệu lực"` |
| Làm tròn phần trăm (`checked=2, registered=1`) | `2/3 = 66.666...` $\rightarrow$ `67%` |
| Chưa đăng nhập / phiên hết hạn | `401`, không trả số liệu |
| BTC sự kiện A gọi summary sự kiện B | `403`, không rò số liệu |
| Lỗi DB khi làm mới | `503`, UI báo lỗi làm mới, không giả mạo dữ liệu mới |

## Code Map

- **Domain & Unit Test (`BR-12`):**
  - `src/domain/summary.ts` (`computeEventSummary`, `ZERO_ACTIVE_REGISTRATIONS_LABEL`)
  - `tests/unit/summary.test.ts`
- **API & Guard (kế thừa US-06 trên `main`):**
  - `app/api/btc/events/[eventCode]/summary/route.ts`
  - `src/application/btc-access.ts` (`getBtcSummary`), `src/infrastructure/btc-access.ts` (`summary`)
- **UI Surface S07 (`/btc/events/[eventCode]/report`):**
  - `src/ui/BtcReport.tsx` (`BtcReportView` — `StatCard`, `ReportTable`, 5 trạng thái, nút Làm mới)
  - `src/ui/BtcEvent.tsx` (kích hoạt tab `Báo cáo` dẫn tới `/btc/events/${eventCode}/report`)
  - `app/btc/events/[eventCode]/report/page.tsx`
  - `app/globals.css` (`.btc-report-head`, `.btc-stats-5`, `.btc-report-table`)
- **Integration Test:**
  - `tests/integration/btc-summary.test.ts`

## Phối hợp

- **Chờ:** US-06 (auth BTC + `EventMembership`) và US-08 (check-in) merge vào `main` để dùng đúng guard quyền `report` và dữ liệu `checked` thật.
- **Bàn giao tiếp cho:** US-11 (`phutrong0912` — Lấy đúng tệp báo cáo đã xem trước) dùng chung cấu trúc sự kiện/quyền đọc và đối chiếu cùng snapshot trên S07.
