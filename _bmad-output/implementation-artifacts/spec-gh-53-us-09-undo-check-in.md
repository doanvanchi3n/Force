---
title: 'US-09 — Hoàn tác check-in có dấu vết (Issue #53)'
type: 'feature'
created: '2026-12-11'
status: 'in-progress'
route: 'dispatch'
baseline_commit: '41f4ada87b61fad3b951e8d0292a8534bf95792f'
review_loop_iteration: 0
context:
  - 'docs/01-product/acceptance-criteria.md'
  - 'docs/02-architecture/data-and-api-contracts.md'
  - 'docs/02-architecture/module-boundaries.md'
  - 'docs/03-ui-ux/screen-specs.md'
  - 'docs/05-execution/decision-log.md'
  - 'docs/05-execution/btc-guide.md'
---

<frozen-after-approval reason="ý định từ Issue #53; chỉ sửa khi người dùng duyệt lại">

## Intent

**Problem:** BTC có thể check-in nhưng chưa thể sửa một lượt ghi nhận nhầm; danh sách khi đó sai và thiếu dấu vết giải thích.

**Approach:** Trong core dev với dữ liệu hư cấu, cho BTC có quyền riêng hoàn tác hồ sơ `checked` về `registered` sau khi nhập lý do. Lưu actor, thời điểm, lý do, trạng thái trước/sau và version sau mutation cùng transaction; giữ nguyên audit check-in đã có.

## Boundaries & Constraints

**Always:** Kiểm tra phiên và `undo_check_in` trên đúng event ở server; chỉ hoàn tác `checked` với `expectedVersion` hiện tại; lý do sau trim dài 1–300 code point; tăng version; đặt `checked_at` về null; mutation, audit và receipt nguyên tử. API/DTO đã được người yêu cầu duyệt: `POST /api/btc/events/{eventCode}/undo-check-in`, body `{ registrationId, expectedVersion, requestKey, reason }`, kết quả `{ registrationId, displayCode, status: "registered", version, checkedAt: null }`; command `undo_check_in`, receipt BTC-scope, fingerprint gồm lý do trim, replay cùng payload trả kết quả gốc và payload khác cùng key conflict. Migration additive `007_undo_check_in.sql` đã được người yêu cầu duyệt: thêm `audit_entries.reason` và `audit_entries.registration_version` nullable cho audit cũ, bắt buộc reason 1–300 code point sau trim và version dương sau mutation khi `action='undo_check_in'`; mở rộng CHECK action/command (registered đã được cho phép), tái dùng BTC-scope unique key và quyền cột `force_app` hiện tại. OQ-07 vẫn chặn dùng thật; phạm vi này chỉ dùng fixture.

**Never:** Sửa migration `001`–`006`, xóa/sửa audit check-in cũ, dùng quyền `read` để undo, tin quyền từ client, mở rộng sang hủy/khôi phục hồ sơ `cancelled`, dùng dữ liệu thật hoặc coi đây là pilot. Thay đổi `registration_version` audit được người yêu cầu xác nhận ngày 11/12/2026.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|
| Undo hợp lệ | Có quyền; `checked`; version khớp; lý do hợp lệ | `registered`, version +1, `checked_at` null; audit mới ghi actor/thời điểm/lý do/checked→registered/version sau mutation; receipt trong cùng transaction | Thành công chỉ sau commit |
| Lý do sai | Rỗng sau trim hoặc >300 code point | Dialog giữ nguyên; lỗi gắn trường và focus; không mutation | `422 VALIDATION` |
| Quyền/trạng thái/version sai | Thiếu quyền; không còn `checked`; version cũ; request lặp | Không đổi trạng thái ngoài replay hợp lệ; không thêm audit trùng | `401`/`403`/`409 STATE_CONFLICT` |
| Audit/receipt lỗi | Lỗi ghi bất kỳ phần nào của transaction | Rollback Registration, audit và receipt | `503 TEMPORARY_FAILURE`; UI không báo thành công |
| Hiển thị lý do | Lý do chứa ký tự HTML/script/công thức | Render như văn bản thuần; không thực thi hay chuyển thành markup | Không dùng HTML injection |

</frozen-after-approval>

## Code Map

- `app/api/btc/events/[eventCode]/check-in/route.ts` — mẫu route POST, guard và logging an toàn.
- `src/infrastructure/btc-guard.ts::authorizeBtcRequest` — kiểm tra phiên, event và permission; `undo_check_in` đã là permission hợp lệ.
- `src/contracts/btc-access.ts`, `src/domain/btc-access.ts` — DTO/parser check-in làm mẫu; chưa có DTO/parser undo.
- `src/application/btc-access.ts::checkInBtcRegistrationWithAuth` — kiểm quyền, parse, fingerprint và truyền principal server-side.
- `src/infrastructure/btc-access.ts::PostgresBtcAccessStore.checkIn` — mẫu transaction, receipt, khóa hàng, audit; không thay đổi logic check-in cũ.
- `db/migrations/002_registration.sql`, `006_check_in.sql` — trạng thái/version, audit/receipt và BTC scope; không sửa migration đã áp dụng. `scripts/migrate.mjs` hiện cấp `UPDATE(status, version, checked_at)` và `INSERT` audit/receipt.
- `src/ui/BtcEvent.tsx::RegistrationDetail` — S06 hiện có check-in; hoàn tác cần dùng permission và trạng thái hiện tại, không tạo màn hình/bảng mới.
- `src/ui/OwnRegistration.tsx` và `tests/e2e/cancel.spec.ts` — mẫu native dialog, focus, Escape và trả focus.
- `tests/unit/btc-access.test.ts`, `tests/integration/btc-check-in.test.ts`, `tests/e2e/btc-check-in.spec.ts` — mẫu parser/permission, PostgreSQL transaction/race/rollback và E2E S06.
- File mới: `app/api/btc/events/[eventCode]/undo-check-in/route.ts`, `db/migrations/007_undo_check_in.sql`; unit/integration/E2E bổ sung trong test BTC hiện có. API/DTO/receipt và migration được người yêu cầu duyệt; reviewer chéo chưa được chỉ định.

## Tasks & Acceptance

**Execution:**
- [x] Người yêu cầu xác nhận spec, contract API/DTO/receipt, migration và cho phép triển khai theo Code Map.
- [x] Thêm parser/use case/store/route undo theo contract đã duyệt; giữ check-in US-08 nguyên trạng.
- [x] Thêm dialog S06 và cập nhật đúng docs sở hữu sau khi UX/contract được duyệt.
- [x] Thêm unit, DB/API integration và E2E cho các cạnh nêu trong ma trận.

**Acceptance Criteria:**
- Given hồ sơ checked và principal có quyền undo, when BTC nhập lý do hợp lệ và xác nhận, then hồ sơ thành registered/version+1, checkedAt null, audit mới ghi đầy đủ actor/thời điểm/lý do/trạng thái trước-sau/version sau mutation và audit check-in cũ còn nguyên.
- Given lý do trống sau trim hoặc dài hơn 300 code point, when gửi, then dialog vẫn mở, focus lỗi gắn trường và DB không đổi; Escape đóng dialog mà không mutation và trả focus.
- Given thiếu quyền, hồ sơ không checked, version đã đổi hoặc request lặp, when gọi trực tiếp API, then server từ chối hoặc replay đúng receipt; không có mutation/audit trùng.
- Given audit/receipt lỗi, when transaction chạy, then toàn bộ thay đổi rollback và UI không báo thành công; lý do hiển thị như văn bản thuần.

## Implementation Notes

Người dùng xác nhận spec và ủy quyền triển khai ngày 11/12/2026. Chưa có reviewer chéo được chỉ định; không merge hoặc đánh dấu Done trước review.

## Spec Change Log

- 11/12/2026: Người yêu cầu xác nhận thêm `audit_entries.registration_version`, ghi version sau mutation; audit legacy giữ NULL.
## Review Triage Log

## Verification

**Commands và kết quả trong phiên triển khai:**
- `npm run lint` — PASS.
- `npm run typecheck` — PASS.
- `npm test` — PASS, 103/103 unit tests.
- `npm run build` — PASS.
- `npm run db:test:setup` — BLOCKED: PostgreSQL test DB `_test` không kết nối được tại `127.0.0.1:55433` (`ECONNREFUSED`); Docker daemon không chạy.
- `npm run test:integration` — BLOCKED tại DB setup: 6 test files / 80 tests không kết nối được `127.0.0.1:55433` (`ECONNREFUSED`); không chạy trên DB khác.
- `npm run test:e2e` — BLOCKED: `config.webServer` timeout 30 giây do DB không khả dụng, không tới bước chạy browser specs. Thử `npm run test:e2e -- --list` cũng gặp timeout tương tự.
- `py -3 scripts/check-doc-links.py` — PASS, 30 Markdown files / 137 local file links / 0 broken.
- `git diff --check` — PASS.
