---
title: 'US-05 — Chủ hồ sơ hủy đăng ký'
type: feature
created: 2026-12-04
status: in-review
baseline_commit: 6435ae9
owner: kimngan1805 (TV04)
issue: https://github.com/doanvanchi3n/Force/issues/49
route: dispatch
review_loop_iteration: 0
context:
  - '{project-root}/docs/01-product/acceptance-criteria.md'
  - '{project-root}/docs/02-architecture/data-and-api-contracts.md'
  - '{project-root}/docs/03-ui-ux/screen-specs.md'
---

## Intent

Sinh viên đã mở hồ sơ bằng phiên chủ hồ sơ (US-03/04) có thể xác nhận hủy đăng ký `registered` của chính mình. Hồ sơ chuyển một lần sang `cancelled`, không bị xóa, không tự cho đăng ký lại. Chỉ core dev dữ liệu giả.

## Boundaries & Constraints

**Luôn:** BR-05/06/10/11, AD-2/3/5; quyền là phiên `force_owner` hợp lệ của đúng hồ sơ và event; so `expectedVersion` và trạng thái trong cùng giao dịch với audit + receipt; replay cùng request key trả kết quả lượt gốc trước khi so state/version.

**Không:** hủy hộ, hủy bởi BTC, đăng ký lại, đôn chỗ, waitlist, email; không thêm cột thời điểm hủy; không sửa migration 001–003.

**Giả định dev chờ OQ-05 (chưa phải quyết định client):**
- Không áp hạn hủy (theo A-07 của decision log).
- Cờ ngừng nhận đăng ký không chặn hủy; cờ đó chỉ chặn lượt đăng ký mới.
- Hồ sơ đã hủy vẫn giữ unique event/email (A-04), nên cùng email không đăng ký lại được.

## API

- `POST /api/events/{eventCode}/registration/cancel`, body `{ expectedVersion, requestKey }`, cookie `force_owner`.
- Thành công 200 `{ data: { registrationId, status: "cancelled", version }, requestId }`; replay khớp trả đúng kết quả cũ.
- 401 phiên thiếu/sai/hết hạn/thu hồi/sai event; 403 Origin/Host sai; 422 body sai; 409 `STATE_CONFLICT` khi state ≠ registered, version lệch, hoặc cùng key khác payload.
- `GET /api/events/{eventCode}/registration` bổ sung `version` để client gửi `expectedVersion`.

## Dữ liệu

- Migration `004_cancel.sql`: mở CHECK `audit_entries.action` thêm `cancel`, `next_status` thêm `cancelled`; `command_receipts.command` thêm `cancel`. Không đổi dữ liệu cũ.
- App role thêm `UPDATE (status, version) ON registrations`; không DELETE, không UPDATE cột khác.
- Receipt hủy dùng scope event + `cancel` + hash secret của hồ sơ + request key, kiểm thêm `registration_id`.

## UX (S03)

- Chỉ `registered` mới thấy nút "Hủy đăng ký"; checked/cancelled không có nút.
- Dialog modal "Hủy đăng ký này?" nêu hậu quả, focus mặc định "Giữ đăng ký"; "Giữ đăng ký"/Escape đóng, không gửi request, trả focus nút mở.
- "Xác nhận hủy" giữ lượt (request key + version) trong `sessionStorage` trước khi gửi. Thành công → badge "Đã hủy", thông báo kết quả được focus.
- Timeout 8 giây/503/mất mạng → "Chưa xác định kết quả hủy", giữ lượt và chỉ cho "Đối soát lượt hủy" (gửi lại đúng key/version); không báo hủy xong.
- 409 → bỏ lượt, đọc lại trạng thái hiện tại và yêu cầu kiểm tra lại. 401 → nội dung riêng bị bỏ, hướng nhập lại mã.

## I/O & Edge-Case Matrix

| Tình huống | Kết quả |
| --- | --- |
| registered, version khớp, phiên đúng | cancelled, version+1, 1 audit `cancel`, 1 receipt |
| Cùng key + cùng version gửi lại / đồng thời | Cùng kết quả, không thêm audit/receipt |
| Cùng key, version khác | 409, không mutation |
| Key mới sau khi đã hủy, hoặc hồ sơ checked | 409, không mutation |
| Version cũ (máy khác đã đổi) | 409, không mutation |
| Nhiều key khác nhau đồng thời | Đúng một thắng |
| Lỗi ghi audit/receipt | Rollback cả trạng thái |
| Phiên sai/hết hạn/thu hồi/event khác | 401, không mutation |

## Code Map

- `db/migrations/004_cancel.sql`, `scripts/migrate.mjs` (grant).
- `src/domain/owner-access.ts` (`parseCancel`), `src/application/owner-access.ts` (`cancelOwnRegistration`), `src/infrastructure/owner-access.ts` (`cancel`, GET thêm version), `src/contracts/owner-access.ts`.
- `app/api/events/[eventCode]/registration/cancel/route.ts`.
- `src/ui/OwnRegistration.tsx`, `app/globals.css` (dialog).
- Test: `tests/unit/owner-access.test.ts`, `tests/integration/cancel.test.ts`, `tests/e2e/cancel.spec.ts`; cập nhật kỳ vọng GET có `version` trong test US-03/04.

## Phối hợp

CORE-T02 (#56) chưa chốt khi bắt đầu; số migration `004` và đường dẫn API cần owner tích hợp xác nhận. US-08 sẽ dùng cùng `status/version` và cần kiểm race hủy/check-in khi tích hợp.
