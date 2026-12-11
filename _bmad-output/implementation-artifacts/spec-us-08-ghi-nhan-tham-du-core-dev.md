---
title: 'US-08 — Ghi nhận tham dự đúng một lần (core dev)'
type: 'feature'
created: '2026-12-11'
status: 'in-review'
route: 'dispatch'
baseline_commit: '1920a276a445d534ab091fa15f540e0433b973ce'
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

**Problem:** Trên nền commit `1920a27` (`1920a276a445d534ab091fa15f540e0433b973ce`, sau khi merge US-06 `#50` và US-07 `#51`), khu Ban tổ chức đã có danh sách tìm/lọc S05 và chi tiết đối chiếu S06, nhưng chưa có nghiệp vụ xác nhận check-in đúng một lần (`AC-08.1`–`08.4`) chống đếm lặp, chống ghi đè khi cạnh tranh nhiều máy hoặc đua với sinh viên hủy (US-05), và đối soát an toàn khi lỗi mạng/timeout.

**Approach:** Triển khai xuyên tầng cho issue `#52` (`force-core-2026-11-27`, core dev dữ liệu giả): thêm migration `006_check_in.sql` mở scope BTC `(event_id, principal_id, command, request_key)` trên `command_receipts` và action `check_in` trên `audit_entries`, cấp quyền `UPDATE (status, version, checked_at)` cho `force_app`, mở endpoint `POST /api/btc/events/[eventCode]/check-in` qua `authorizeBtcRequest(..., "check_in", true)`, và tích hợp nút xác nhận kèm cơ chế đối soát `requestKey` trực tiếp vào màn chi tiết S06 của US-07 (bỏ mục placeholder `"Check-in · Sắp có"` trên thanh tab).

## Boundaries & Constraints

**Always:**
- Mọi request check-in phải đi qua `authorizeBtcRequest(request, eventCode, "check_in", true)` (Origin/Host → phiên `force_btc` `401` → quyền `check_in` trên đúng `eventCode` `403`); `principalId` ghi audit/receipt chỉ lấy từ guard server, không lấy từ body.
- Giữ mã lỗi `422 VALIDATION` theo chuẩn chung toàn repo cho mọi đầu vào không hợp lệ (sai JSON/Content-Type/kích thước hoặc sai định dạng `registrationId`, `expectedVersion`, `requestKey`).
- Trong transaction `checkIn` (`READ COMMITTED`): khóa tuần tự theo receipt scope cho retry cùng key, kiểm replay `command_receipts` trước khi so `status`/`version`, khóa hàng `registrations` bằng `FOR UPDATE` để tuần tự hóa với máy check-in khác và với lệnh hủy US-05, cập nhật `status = 'checked'`, `version = version + 1`, `checked_at = clock_timestamp()`, và dùng chính giá trị `checked_at` từ `UPDATE ... RETURNING` để ghi vào `audit_entries.occurred_at` (không gọi `clock_timestamp()` lần 2) cùng `command_receipts` trong một commit nguyên tử.
- Trên S05/S06: tìm, lọc hoặc mở trang chi tiết không tự động check-in; giữ nguyên query `?q=&status=` khi quay lại S05; khi timeout/mất phản hồi/`503` sau gửi phải giữ `requestKey` gắn với `principal.email` trong `sessionStorage` để đối soát thủ công, và xóa sạch mọi pending khi `401`, đăng xuất hoặc đổi người đăng nhập.
- Bỏ mục `"Check-in · Sắp có"` trên thanh tab sự kiện, đồng thời kiểm tra `tests/e2e/btc-access.spec.ts` và `tests/e2e/btc-registrations.spec.ts` để bảo đảm không làm vỡ E2E hồi quy.

**Never:**
- Không sửa các migration `001`–`005` đã áp dụng; không sửa cấu trúc `BtcRegistrationRow` hay `BtcRegistrationDetail` của US-06/07; không lưu hay lộ `access_secret_hash`, PII (`name`, `email`), cookie token trong receipt kết quả trả về hoặc log.
- Không cấp quyền `DELETE` trên `registrations`/`audit_entries`/`command_receipts` hay `UPDATE` các cột ngoài `(status, version, checked_at)` cho `force_app`.
- Không tự tạo hồ sơ mới khi không tìm thấy người; không lưu hàng đợi offline rồi báo đã đồng bộ; không thêm undo check-in (thuộc US-09), QR/camera thật, email thật hay đóng các OQ còn mở (`OQ-02`, `OQ-07`, `OQ-09`).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
| --- | --- | --- | --- |
| Check-in hợp lệ (`AC-08.1`) | BTC có quyền `check_in`, hồ sơ `registered`, `version === expectedVersion`, UUID `requestKey` mới | `200` `{ registrationId, displayCode, status: "checked", version: v+1, checkedAt }`; 1 `audit_entries` (`occurred_at = checked_at`, `actor_id = btc:<id>`) + 1 `command_receipts` | N/A |
| Replay cùng key & payload (`AC-08.4`) | Cùng `(eventId, principalId, "check_in", requestKey)` và khớp `fingerprint` (tuần tự hoặc đồng thời) | `200` trả đúng `BtcCheckInResult` gốc từ `command_receipts`, không tăng `version`, không thêm audit | Cùng key nhưng khác `registrationId` hoặc `expectedVersion` → `409 STATE_CONFLICT` |
| Trạng thái không hợp lệ / không tìm thấy (`AC-08.2`) | Hồ sơ đang `checked` hoặc `cancelled`, hoặc `registrationId` không thuộc sự kiện | Không cộng lặp tham dự, không tạo người mới | `checked`/`cancelled`/lệch `version` → `409 STATE_CONFLICT`; không có trong event → `404 NOT_FOUND` |
| Cạnh tranh 2 máy BTC hoặc BTC vs Owner Cancel (`AC-08.3`) | Hai request khác key cùng `expectedVersion: 1` (2 check-in hoặc 1 check-in + 1 cancel US-05) | Chỉ đúng 1 giao dịch thắng (`200`, `version: 2`); giao dịch còn lại đọc snapshot mới sau `FOR UPDATE` | Lượt thua nhận `409 STATE_CONFLICT`; UI tự đọc lại trạng thái hiện tại |
| Lỗi quyền / CSRF / input / mạng (`AC-08.4`, `AC-06.2`) | Không phiên, thiếu quyền `check_in`, Origin lạ, payload sai, DB lỗi hoặc mất phản hồi sau gửi | Không báo hoàn tất giả; dọn pending khi `401`/logout/đổi người đăng nhập | `401` / `403` / `422` / `503` (rollback toàn bộ khi lỗi ghi audit/receipt); UI giữ `requestKey` đối soát khi `503`/timeout |

</frozen-after-approval>

## Code Map

- `db/migrations/006_check_in.sql` -- Migration mới mở CHECK `audit_entries` (`check_in`, `checked`) và `command_receipts` (`check_in`, cho phép `access_secret_hash` NULL cho lệnh BTC, thêm `principal_id text` và unique `(event_id, principal_id, command, request_key)`).
- `scripts/migrate.mjs` -- Thay dòng 54 thành `REVOKE UPDATE ON registrations FROM force_app` + `GRANT UPDATE (status, version, checked_at) ON registrations TO force_app`.
- `src/contracts/btc-access.ts` -- Shared contract: thêm `BtcCheckInInput` và `BtcCheckInResult`; giữ nguyên toàn bộ DTO hiện có.
- `src/domain/btc-access.ts` -- Thêm `parseBtcCheckIn(input)` tái sử dụng `validRegistrationId` từ `src/domain/owner-access.ts`.
- `src/application/btc-access.ts` -- Thêm `BtcCheckInCommand`, `checkInFingerprint`, mở rộng `BtcAccessStore.checkIn`, thêm `checkInBtcRegistrationWithAuth` và `checkInBtcRegistration`.
- `src/infrastructure/btc-access.ts` -- Triển khai `PostgresBtcAccessStore.checkIn` với `pg_advisory_xact_lock`, kiểm replay trước `FOR UPDATE`, `UPDATE ... RETURNING display_code, version, checked_at` và truyền `updated.checked_at` vào `audit_entries.occurred_at`.
- `app/api/btc/events/[eventCode]/check-in/route.ts` -- Endpoint `POST` dùng `authorizeBtcRequest(request, eventCode, "check_in", true)`, `readJson`, `handle` và log an toàn.
- `src/ui/BtcSession.tsx` & `src/ui/BtcLoginForm.tsx` -- Thêm helper `clearPendingBtcMutations()` xóa mọi key `force:btc-check-in:*` khi `401`, logout và đăng nhập phiên mới.
- `src/ui/BtcEvent.tsx` & `app/globals.css` -- Tích hợp khu vực xác nhận/đối soát check-in vào `RegistrationDetail` (S06), bỏ `"Check-in · Sắp có"` khỏi `tabs(eventCode)`, giữ nguyên `RegistrationList` (S05) và URL filter.
- `tests/unit/btc-access.test.ts`, `tests/integration/btc-check-in.test.ts`, `tests/integration/cancel.test.ts`, `tests/e2e/btc-check-in.spec.ts` -- Bộ kiểm thử unit, integration DB `_test` (gồm cập nhật assertion cột bị cấm của `force_app` ở `cancel.test.ts` dòng 176) và E2E Playwright.
- `docs/01-product/acceptance-criteria.md`, `docs/02-architecture/data-and-api-contracts.md`, `docs/03-ui-ux/screen-specs.md`, `docs/05-execution/btc-guide.md`, `docs/05-execution/current-sprint-or-phase.md` -- Đồng bộ contract và bằng chứng thực thi US-08.

## Tasks & Acceptance

**Execution:**
- [x] `db/migrations/006_check_in.sql` & `scripts/migrate.mjs` -- Tạo migration `006_check_in.sql` cho `audit_entries`/`command_receipts` BTC scope và cấp quyền `UPDATE (status, version, checked_at)` cho `force_app` -- Đảm bảo lưu trữ nguyên tử, đúng đặc tả quyền tối thiểu và không phá dữ liệu `001`–`005`.
- [x] `src/contracts/btc-access.ts` & `src/domain/btc-access.ts` -- Bổ sung `BtcCheckInInput`, `BtcCheckInResult` và `parseBtcCheckIn` -- Khóa DTO dùng chung và chặn input sai bằng `422 VALIDATION`.
- [x] `src/application/btc-access.ts`, `src/infrastructure/btc-access.ts` & `app/api/btc/events/[eventCode]/check-in/route.ts` -- Triển khai use case, fingerprint, giao dịch `PostgresBtcAccessStore.checkIn` (dùng `checked_at` từ `RETURNING` cho `audit_entries.occurred_at`) và route `POST` qua `authorizeBtcRequest` -- Đạt `AC-08.1`–`08.4` và `BR-07/09/10/11` tại máy chủ.
- [x] `src/ui/BtcSession.tsx`, `src/ui/BtcLoginForm.tsx`, `src/ui/BtcEvent.tsx` & `app/globals.css` -- Tích hợp nút xác nhận check-in, trạng thái khóa, lưu/đối soát `requestKey` gắn `principal.email` và dọn pending khi `401`/đổi phiên vào S06; bỏ tab `"Check-in · Sắp có"` -- Đạt trải nghiệm S06, giữ bộ lọc S05 và responsive 360px/640px.
- [x] `tests/unit/btc-access.test.ts`, `tests/integration/btc-check-in.test.ts` & `tests/integration/cancel.test.ts` -- Viết unit test cho I/O Matrix và integration test trên DB `_test` (race 2 check-in, race check-in vs cancel US-05, replay `requestKey`, rollback audit/receipt, quyền API trực tiếp, migration `006` và quyền cột `force_app`) -- Chứng minh tính đúng đắn mức domain và PostgreSQL thật.
- [x] `tests/e2e/btc-check-in.spec.ts` -- Viết E2E Playwright cho luồng S05 → S06 check-in, không auto check-in, giữ filter, xung đột `409`, mất phản hồi/offline + đối soát qua reload, dọn pending khi `401`/đổi người đăng nhập, bàn phím và 360px/640px; kiểm tra hồi quy `btc-access.spec.ts` & `btc-registrations.spec.ts` -- Chứng minh hành vi đầu cuối trên production build.
- [x] `docs/01-product/acceptance-criteria.md`, `docs/02-architecture/data-and-api-contracts.md`, `docs/03-ui-ux/screen-specs.md`, `docs/05-execution/btc-guide.md` & `docs/05-execution/current-sprint-or-phase.md` -- Ghi contract và bằng chứng thực thi US-08, kiểm tra liên kết tài liệu -- Tuân thủ quy tắc nguồn chuẩn của repo.

**Acceptance Criteria:**
- Given tài khoản BTC có quyền `check_in` trên sự kiện và đang mở chi tiết S06 của một hồ sơ `registered`, when xác nhận check-in, then hồ sơ chuyển sang `checked` với `version + 1` và `checkedAt` UTC khớp chính xác `audit_entries.occurred_at`, đọc lại trên S06/S05/S03 đều thấy đã tham dự và quay lại S05 vẫn giữ nguyên bộ lọc URL.
- Given BTC tìm kiếm, lọc hoặc mở chi tiết S06, hoặc bấm lặp trên hồ sơ đã `checked`/`cancelled` hoặc mã không tồn tại, when xử lý, then việc chọn/mở không tự ghi nhận tham dự, số tham dự không tăng lặp và không tạo hồ sơ mới.
- Given hai máy BTC đồng thời check-in hoặc một máy BTC check-in đồng thời với chủ hồ sơ gửi hủy (US-05) từ cùng phiên bản `registered`, when máy chủ xử lý giao dịch, then chỉ đúng một chuyển trạng thái hợp lệ thành công và máy còn lại nhận `409 STATE_CONFLICT` kèm trạng thái mới để đối chiếu.
- Given lỗi mất mạng trước gửi, mất phản hồi/`503` sau gửi, hoặc hết phiên `401`/đổi người đăng nhập BTC, when thao tác trên S06, then UI không báo hoàn tất giả hay xếp hàng offline, giữ cùng `requestKey` để đối soát an toàn khi còn cùng phiên và xóa sạch pending khi `401`/logout/đổi tài khoản.

## Implementation Notes

- Triển khai trên nhánh `feat/us-08-check-in-dev` từ commit nền `1920a27` (`1920a276a445d534ab091fa15f540e0433b973ce`), phạm vi **core dev dữ liệu hư cấu**.
- DB & Quyền: `db/migrations/006_check_in.sql` mở rộng CHECK cho `audit_entries` (`check_in`, `checked`) và `command_receipts` (`check_in`, cột `principal_id text`, constraint `command_receipts_actor_scope_check` và `command_receipts_btc_scope_key`); `scripts/migrate.mjs` cấp `GRANT UPDATE (status, version, checked_at) ON registrations TO force_app`.
- Giao dịch & Cạnh tranh: `PostgresBtcAccessStore.checkIn` dùng `pg_advisory_xact_lock` theo BTC receipt scope, kiểm replay trước `FOR UPDATE`, khóa hàng `registrations` đồng bộ với lệnh hủy US-05, và truyền trực tiếp `checked_at` từ `UPDATE ... RETURNING` vào `audit_entries.occurred_at` để hai mốc thời gian khớp tuyệt đối tới từng microsecond.
- UI & Hồi quy: Tích hợp vùng xác nhận/đối soát check-in vào `RegistrationDetail` (S06), bỏ tab placeholder `"Check-in · Sắp có"`; `BtcLoginForm` giữ trang thông báo lý do khi có `?reason=expired|logged_out` (chỉ tự chuyển vào `/btc` khi mở `/btc/login` không có `reason`) và gọi `clearPendingBtcMutations()` để không rò pending sang phiên mới; helper `openBtcSession` trong `tests/e2e/btc-check-in.spec.ts` tạo phiên thật trong `btc_sessions` để không làm tràn hạn ngạch `btcLimiter` (30 OTP/phút) sang các suite E2E hồi quy US-06/07.
- Giới hạn mở: `OQ-02`, `OQ-07`, `OQ-09` vẫn mở; chưa có hoàn tác US-09, chưa nghiệm thu client.

## Spec Change Log

## Review Triage Log

## Verification

**Commands (chạy ngày 2026-12-11 trên nhánh `feat/us-08-check-in-dev`, DB `_test` với dữ liệu hư cấu):**
- `npm run lint` -- PASS (0 lỗi ESLint).
- `npm run typecheck` -- PASS (0 lỗi TypeScript).
- `npm test` -- PASS (5 test files, 101/101 unit tests; gồm `tests/unit/btc-access.test.ts` 26 tests).
- `npm run db:test:setup` & `npm run test:integration` -- PASS trên DB `_test` (6 test files, 75/75 integration tests trong 7.23s; gồm `tests/integration/btc-check-in.test.ts` 7 tests).
- `npm run build` -- PASS (Next.js 16.4.6 webpack production build).
- `npm run test:e2e` -- PASS trên DB `_test` với Google Chrome (55/55 Playwright E2E tests trong 59.8s; gồm `tests/e2e/btc-check-in.spec.ts` 5 tests cùng toàn bộ `btc-access`, `btc-registrations`, `cancel`, `owner-access`, `registration`).
- `uv run python scripts/check-doc-links.py` & `git diff --check` -- PASS (0 liên kết hỏng, 0 lỗi whitespace/diff).
