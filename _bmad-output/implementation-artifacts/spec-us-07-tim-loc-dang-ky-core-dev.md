---
title: 'US-07 — Tìm đúng người trước khi ghi nhận (core dev)'
type: 'feature'
created: '2026-12-10'
status: 'in-progress'
route: 'dispatch'
baseline_commit: 'c5dc5daad78bdeec12e5d323824db392129f2922'
review_loop_iteration: 0
context:
  - 'docs/01-product/acceptance-criteria.md'
  - 'docs/02-architecture/data-and-api-contracts.md'
  - 'docs/02-architecture/module-boundaries.md'
  - 'docs/03-ui-ux/screen-specs.md'
  - 'docs/05-execution/btc-guide.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Nhánh `feat/us-07-search-dev` (base commit `c5dc5da`) đã có danh sách và lọc cơ bản ở tab Người đăng ký từ D-13 (`AC-07.1`/`AC-07.2`), nhưng chưa có luồng chọn người bằng chuột/bàn phím, trang chi tiết dùng chung thực thể `Registration`, giữ ngữ cảnh bộ lọc khi quay lại, và kiểm chứng đầy đủ cho `AC-07.1`–`07.3` (bao gồm lỗi giữ dữ liệu cũ chưa làm mới và cạnh tranh truy vấn).

**Approach:** Hoàn thiện xuyên tầng (UI / Application / Domain / API / PostgreSQL store) cho US-07 trên nền `US-06` guard (`authorizeBtc` / `checkOwnerRequest`): giữ nguyên contract danh sách D-13, bổ sung endpoint và sub-route chi tiết hồ sơ theo `displayCode` (`/btc/events/[eventCode]/registrations/[displayCode]`) giữ query `q` và `status` trên URL khi mở và quay lại danh sách.

## Boundaries & Constraints

**Always:**
- Mọi endpoint và use case của US-07 phải đi qua kiểm tra phiên BTC (`force_btc`) và quyền `read` trên đúng `eventCode` tại server (`authorizeBtc` + `checkOwnerRequest`).
- Dùng chung thực thể `Registration` (`registrations` JOIN `events`) cho danh sách, tìm kiếm, lọc trạng thái và chi tiết người được chọn; không lộ `access_secret_hash` hoặc `event_id`.
- Phân biệt rõ `empty` (`eventTotal === 0`) và `no-match` (`eventTotal > 0 && registrations.length === 0`); không tạo hàng giả.
- Lỗi tải khi còn quyền giữ dữ liệu cũ kèm nhãn rõ ràng "chưa làm mới" và nút thử lại; `401`/`403` bỏ dữ liệu ngay.
- Chọn hoặc mở chi tiết người đăng ký không tự động check-in và không làm thay đổi trạng thái/version.

**Never:**
- Không tạo migration mới hoặc sửa `001`–`005` / `scripts/migrate.mjs` (bảng `registrations` và quyền `SELECT` của `force_app` đã đủ).
- Không sửa contract `BtcRegistrationRow` hiện có của danh sách D-13 để tránh phá tương thích ngược (không thêm `version`/`event_id` vào list DTO).
- Không tự thêm check-in/undo (thuộc US-08/09), MSSV, QR, waitlist, email thật, hay đóng OQ.
- Không đụng DB `dev` hoặc server cũ khi kiểm thử; chỉ chạy integration/E2E tuần tự trên DB `_test`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
| --- | --- | --- | --- |
| Tìm/lọc hợp lệ | `q` (tên/email/mã ≤80 ký tự, có `%`/`_`) + `status` (`registered`/`checked`/`cancelled`) | Chỉ trả bản ghi thuộc `eventCode` khớp điều kiện, tối đa 500 dòng mới nhất | Giá trị `status` lạ bị bỏ qua (`null`); không khớp → `matched: 0` |
| Event rỗng vs không khớp | `eventTotal === 0` vs `eventTotal > 0 && matched === 0` | Hiện "Chưa có ai đăng ký" khác "Không có người phù hợp" + nút "Bỏ lọc" | Không tạo hàng giả |
| Mở chi tiết hợp lệ | `GET .../registrations/FORCE-001` có phiên + quyền `read` đúng event | Trả `BtcRegistrationDetail` (`registrationId`, `displayCode`, `eventCode`, `name`, `email`, `status`, `version`, `createdAt`, `checkedAt`) | Không auto check-in; DB giữ nguyên `status`/`version` |
| Sai mã / khác event / mất quyền | `displayCode` sai định dạng, thuộc event khác, hoặc user thiếu quyền / hết phiên | `422` nếu mã sai định dạng; `404` nếu không có trong event; `401` nếu hết phiên; `403` nếu sai event/thiếu quyền | Không lộ dữ liệu event khác hay `access_secret_hash` |
| Lỗi tải / cạnh tranh | Mạng lỗi hoặc `503` sau khi đã có danh sách/chi tiết; gõ/đổi lọc liên tiếp | Giữ kết quả cũ kèm nhãn chưa làm mới + nút "Thử lại"; `AbortController` hủy request cũ tránh race | Nếu `401`/`403`, xóa dữ liệu và xử lý chuyển đăng nhập / báo không quyền |

</frozen-after-approval>

## Code Map

- `src/contracts/btc-access.ts` -- Khai báo `BtcRegistrationRow`, `BtcRegistrationList`, `BtcRegistrationQuery`; bổ sung `BtcRegistrationDetail`.
- `src/domain/btc-access.ts` -- Giữ `parseBtcRegistrationQuery`; thêm `parseBtcDisplayCode`.
- `src/application/btc-access.ts` -- Giữ `authorizeBtc`, `listBtcRegistrations`; mở rộng `BtcAccessStore` với `registrationDetail` và thêm `getBtcRegistrationDetail`.
- `src/infrastructure/btc-access.ts` -- Giữ `PostgresBtcAccessStore.registrations`; thêm `registrationDetail(eventCode, displayCode)`.
- `src/infrastructure/btc-guard.ts` -- Giữ guard dùng chung `authorizeBtcRequest`.
- `app/api/btc/events/[eventCode]/registrations/route.ts` -- Endpoint `GET` danh sách/tìm/lọc hiện có.
- `app/api/btc/events/[eventCode]/registrations/[displayCode]/route.ts` -- Endpoint `GET` chi tiết một hồ sơ thuộc event.
- `src/ui/BtcSession.tsx` -- Hook `useBtcResource` (`keepOnError`, `AbortController`, xử lý 401/403).
- `src/ui/BtcEvent.tsx` -- `RegistrationList` (tìm, lọc, chọn bằng chuột/bàn phím giữ URL, lỗi giữ dữ liệu cũ) và `BtcRegistrationDetailView`.
- `app/btc/events/[eventCode]/registrations/[displayCode]/page.tsx` -- Trang chi tiết trong `BtcEventLayout`.
- `app/globals.css` -- Style hàng bấm/chọn, focus-visible, card chi tiết và responsive 360px/640px.

## Tasks & Acceptance

**Execution:**
- [x] `src/contracts/btc-access.ts` -- Thêm type `BtcRegistrationDetail` -- Dùng chung thực thể `Registration` cho trang chi tiết mà không phá contract list D-13.
- [x] `src/domain/btc-access.ts` -- Thêm `parseBtcDisplayCode` chuẩn hóa `FORCE-<số>` -- Chặn input sai định dạng sớm bằng 422 `VALIDATION`.
- [x] `src/application/btc-access.ts` -- Thêm `registrationDetail` vào `BtcAccessStore` và use case `getBtcRegistrationDetail` -- Bảo đảm mọi đọc chi tiết đều qua `authorizeBtc(..., "read")` và trả 404 khi không có trong event.
- [x] `src/infrastructure/btc-access.ts` -- Triển khai `PostgresBtcAccessStore.registrationDetail` -- Truy vấn `registrations JOIN events` theo `public_code` và `display_code`, không lấy `access_secret_hash`.
- [x] `app/api/btc/events/[eventCode]/registrations/[displayCode]/route.ts` -- Tạo route `GET` gọi `checkOwnerRequest` + `getBtcRegistrationDetail` -- Phục vụ trang chi tiết và bảo vệ API trực tiếp.
- [x] `src/ui/BtcSession.tsx` -- Tinh chỉnh `useBtcResource` (`keepOnError`, phân biệt trạng thái chưa làm mới khi lỗi đổi filter/refresh) -- Bảo đảm AC-07.3 khi mất mạng/503 và xử lý race.
- [x] `src/ui/BtcEvent.tsx` -- Bổ sung chọn người bằng chuột/bàn phím (Link/button mở chi tiết giữ `q` & `status` trên URL), submit tìm kiếm tức thì bằng Enter, và `BtcRegistrationDetailView` với nút `"← Quay lại danh sách"` giữ nguyên filter -- Đạt AC-07.1/07.2/07.3 và giữ nguyên bảng cho US-08.
- [x] `app/btc/events/[eventCode]/registrations/[displayCode]/page.tsx` -- Tạo route trang chi tiết trong `BtcEventLayout` -- Giữ tab Người đăng ký active và hỗ trợ back/reload.
- [x] `app/globals.css` -- Thêm style cho cột/nút xem chi tiết, card chi tiết hồ sơ và thông báo chưa làm mới -- Đạt desktop, 360px và zoom 200%.
- [x] `tests/unit/btc-access.test.ts` -- Bổ sung unit test cho `parseBtcDisplayCode`, `getBtcRegistrationDetail` (`401`/`403`/`404`/ok) -- Kiểm chứng I/O & Edge-Case Matrix ở tầng unit.
- [x] `tests/integration/btc-registrations.test.ts` -- Viết integration test DB `_test` cho tìm/lọc, scope event, endpoint detail, `401`/`403`/`404`/`422`, không lộ secret -- Kiểm chứng DB/API thật.
- [x] `tests/e2e/btc-registrations.spec.ts` -- Viết E2E test Playwright (AC-07.1/07.2/07.3, keyboard Enter/Tab, giữ filter khi vào chi tiết rồi quay lại, không auto check-in, lỗi giữ dữ liệu cũ chưa làm mới + retry, cạnh tranh gõ/lọc nhanh, 360px/640px) -- Kiểm chứng đầu cuối trên production server.

**Acceptance Criteria:**
- Given tài khoản BTC có quyền `read` sự kiện A, when tìm theo tên/email/mã kết hợp lọc trạng thái trên danh sách hoặc gọi API trực tiếp, then chỉ bản ghi khớp thuộc sự kiện A được trả về với đủ tên, email, mã và trạng thái; event B hoặc thiếu quyền bị chặn `403`/`401`.
- Given sự kiện chưa có hồ sơ hoặc tìm/lọc không có kết quả, when xem danh sách, then hiển thị rõ hai trạng thái `empty` và `no-match` kèm nút "Bỏ lọc" ở `no-match` và không tạo hàng giả.
- Given danh sách đang hiển thị kết quả, when người dùng chọn một người bằng chuột hoặc bàn phím để mở chi tiết rồi quay lại danh sách, then không có mutation check-in nào xảy ra và từ khóa cùng bộ lọc trạng thái được giữ nguyên; nếu tải thất bại khi đang có dữ liệu thì giữ thông tin cũ kèm nhãn chưa làm mới và nút thử lại.

## Implementation Notes

- Phạm vi hoàn tất trên nhánh `feat/us-07-search-dev` (baseline `c5dc5da`): triển khai xuyên tầng trên **dữ liệu hư cấu** cho môi trường **core dev**, không tạo migration mới, không sửa `BtcRegistrationRow` của D-13, không tự động check-in hay thêm chức năng US-08/09.
- Kiểm soát truy cập & dữ liệu: `GET /api/btc/events/[eventCode]/registrations/[displayCode]` đi qua `checkOwnerRequest` và `getBtcRegistrationDetail` (`authorizeBtc(..., "read")` → `parseBtcDisplayCode` → `registrationDetail`), chỉ trả về `BtcRegistrationDetail` từ `registrations JOIN events`, không lộ `access_secret_hash` hay `event_id`.
- UI & resilience: `RegistrationList` giữ `q` và `status` trên URL qua danh sách ↔ chi tiết (`← Quay lại danh sách` và Back trình duyệt); `useBtcResource(..., { keepOnError: true })` dùng `AbortController` chống race khi gõ/lọc liên tiếp, giữ dữ liệu cũ kèm nhãn `"chưa làm mới"` và nút `"Thử lại"` khi lỗi tạm thời/503, và xóa dữ liệu ngay khi `401`/`403`.
- Điểm còn mở để reviewer khác owner kiểm tra: đối chiếu diff không chạm phần khóa/migration, rà lại hành vi keyboard/screen-reader và 360px/640px trên trình duyệt thực tế nếu cần, kiểm tra lại tiêu chí chấp nhận `AC-07.1`–`07.3` trước khi merge; các OQ (`OQ-02`, `OQ-07`, v.v.) vẫn giữ nguyên trạng thái mở.

## Spec Change Log

- 2026-12-10: Hoàn tất kiểm chứng toàn bộ suite cho core dev dữ liệu hư cấu và cập nhật trạng thái thực thi/kiểm thử trong `spec-us-07-tim-loc-dang-ky-core-dev.md` (không sửa `<frozen-after-approval>`).

## Review Triage Log

- Chờ reviewer độc lập (khác owner) kiểm tra diff và bằng chứng trước khi merge nhánh `feat/us-07-search-dev`.

## Verification

**Commands (chạy ngày 2026-12-10 trên nhánh `feat/us-07-search-dev`, DB `_test` với dữ liệu hư cấu):**
- `npm run lint` -- PASS (0 lỗi)
- `npm run typecheck` -- PASS (0 lỗi)
- `npm test` -- PASS (5 test files, 98/98 unit tests; gồm `tests/unit/btc-access.test.ts` 23 tests)
- `npm run test:integration` -- PASS trên DB `_test` (5 test files, 68/68 integration tests; gồm `tests/integration/btc-registrations.test.ts` 3 tests; chạy ngoài sandbox do kết nối PostgreSQL cổng `55433`)
- `npm run build` -- PASS (Next.js 16.4.6 webpack production build)
- `npm run test:e2e` -- PASS trên DB `_test` (50/50 Playwright E2E tests trong 55.9s; gồm `tests/e2e/btc-registrations.spec.ts` 4 tests; chạy ngoài sandbox do webServer kết nối PostgreSQL cổng `55433`)
