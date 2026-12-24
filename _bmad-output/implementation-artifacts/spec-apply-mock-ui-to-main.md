---
title: "Áp dụng giao diện mock cho sản phẩm chính"
type: feature
created: 2026-12-22
status: in-progress
route: dispatch
review_loop_iteration: 0
baseline_commit: c955a813a9c18837228c54ad62f199ecaaaf8f9b
context:
  - "{project-root}/docs/03-ui-ux/design-system.md"
  - "{project-root}/docs/03-ui-ux/screen-specs.md"
  - "{project-root}/docs/05-execution/feature-expansion-proposal.md"
  - "{project-root}/docs/04-engineering-rules/coding-and-testing-rules.md"
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Giao diện sản phẩm chính còn dùng bộ thị giác cũ, trong khi bản mock tại `/mock` đã có hướng poster mới nhưng chỉ chạy bằng dữ liệu trong bộ nhớ.

**Approach:** Áp dụng ngôn ngữ thị giác poster đã chọn ở D-16 cho các route sản phẩm hiện có và được API hỗ trợ: sự kiện công khai/đăng ký/truy cập hồ sơ và khu BTC. Giữ nguyên route, API, xác thực, dữ liệu và hành vi đang chạy thật.

**Scope decision:** Chỉ làm mới UI trên các route sản phẩm có API hiện tại; không tạo placeholder cho màn chỉ có trong `/mock`. Người dùng chọn phương án A ngày 22/12/2026.

## Boundaries & Constraints

**Always:** Dùng dữ liệu và trạng thái do API hiện có trả về. Giữ nội dung, hành động, quyền truy cập, lỗi, loading, focus bàn phím và khả năng dùng trên màn hình nhỏ theo contract hiện hành. Cập nhật UX contract sau khi chốt phạm vi.

**Never:** Không đưa `MockStoreProvider`, fixture, OTP giả, hành vi lưu RAM, trường hoặc tính năng chưa có API sang sản phẩm; không thêm route placeholder cho màn mock-only. Không đổi schema/API, phân quyền hoặc nghiệp vụ trong lát cắt UI này; không sửa các thay đổi Obsidian, `next-env.d.ts` hay định dạng sẵn có ngoài phạm vi.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Tải trang sự kiện | EventDto hợp lệ từ API | Hiển thị đúng dữ liệu thật với giao diện đã chốt; link tiếp tục tới đăng ký/tra cứu | NOT_FOUND vẫn là 404; lỗi tải giữ thông báo/thử lại hiện hành |
| Đăng ký và hồ sơ riêng | Thành công, validation, timeout, 401 | Giữ nguyên luồng và thông điệp; chỉ thay trình bày | Không giả thành công, không mất lượt đang giữ hoặc lộ dữ liệu riêng |
| Khu BTC | Admin/member, event được phép/không được phép | Khung và trạng thái giao diện nhất quán; nội dung theo response API | 401/403 không hiển thị dữ liệu không được cấp |

</frozen-after-approval>

## Code Map

- `app/layout.tsx`, `app/globals.css`, `src/ui/SiteFrame.tsx` — khung/font/token dùng chung; giữ skip link, metadata, điều hướng và redirect từ `/`.
- `app/events/[eventCode]/page.tsx`, `app/events/[eventCode]/register/page.tsx`, `app/events/[eventCode]/lookup/page.tsx`, `app/events/[eventCode]/registration/page.tsx` cùng `src/ui/EventPanel.tsx`, `EventFailure.tsx`, `RegistrationForm.tsx`, `OwnerAccessForm.tsx`, `OwnRegistration.tsx` — route công khai S01–S04; dữ liệu/API thật, giữ nguyên validation, quyền riêng và trạng thái.
- `app/btc/page.tsx`, `app/btc/login/page.tsx`, `app/btc/users/page.tsx`, `app/btc/events/new/page.tsx`, `app/btc/events/[eventCode]/page.tsx`, `app/btc/events/[eventCode]/registrations/page.tsx`, `app/btc/events/[eventCode]/team/page.tsx` — các route BTC hiện có; `src/ui/BtcSession.tsx`, `BtcEvent.tsx`, `BtcLoginForm.tsx`, `BtcCreateEvent.tsx`, `BtcUsers.tsx` sở hữu shell và màn tương ứng.
- `app/mock/layout.tsx`, `app/mock/mock.css`, `src/mock/store.tsx`, `src/mock/data.ts`, `app/mock/**` — prototype độc lập, CSS scope `.mk`, fixture/OTP giả; giữ làm tham khảo, không nhập CSS/store/route mock vào sản phẩm.
- `docs/03-ui-ux/design-system.md`, `docs/03-ui-ux/screen-specs.md`, `docs/05-execution/decision-log.md` — cập nhật UX contract và ghi quyết định mở rộng phạm vi D-16 sau khi spec được duyệt.
- `tests/e2e/registration.spec.ts`, `tests/e2e/owner-access.spec.ts`, `tests/e2e/btc-access.spec.ts`, `tests/e2e/cancel.spec.ts` — regression luồng thật; giữ assertion nội dung, điều hướng, quyền và lỗi.

## Tasks & Acceptance

**Execution:**
- [ ] `app/globals.css`, `app/layout.tsx`, `src/ui/SiteFrame.tsx` — áp dụng typography, màu và khung poster tương ứng mà không đổi metadata, skip link hoặc điều hướng.
- [ ] `src/ui/EventPanel.tsx`, `src/ui/RegistrationForm.tsx`, `src/ui/OwnerAccessForm.tsx`, `src/ui/OwnRegistration.tsx` — chuyển trình bày S01–S04, giữ nguyên API, validation, nội dung riêng và trạng thái.
- [ ] `src/ui/BtcSession.tsx`, `src/ui/BtcEvent.tsx`, `src/ui/BtcLoginForm.tsx`, `src/ui/BtcCreateEvent.tsx`, `src/ui/BtcUsers.tsx` — chuyển trình bày các route BTC hiện có, giữ guard quyền, dữ liệu và điều hướng.
- [ ] `docs/03-ui-ux/design-system.md`, `docs/03-ui-ux/screen-specs.md`, `docs/05-execution/decision-log.md` — đồng bộ contract poster và ghi scope đã chọn; giữ `/mock` độc lập.
- [ ] `tests/e2e/registration.spec.ts`, `tests/e2e/owner-access.spec.ts`, `tests/e2e/btc-access.spec.ts`, `tests/e2e/cancel.spec.ts` — cập nhật regression giao diện và kiểm tra focus/reflow cho route bị ảnh hưởng.

**Acceptance Criteria:**
- Given API trả dữ liệu hợp lệ, when mở route sản phẩm được chọn, then UI dùng hướng mock và hiển thị đúng dữ liệu thật.
- Given đăng ký, tra cứu, đăng xuất hoặc thao tác BTC thành công/lỗi, when chạy luồng hiện có, then kết quả, điều hướng và quyền không đổi.
- Given session hết hạn hoặc quyền bị từ chối, when mở workspace, then dữ liệu riêng không xuất hiện trong trạng thái lỗi.
- Given viewport 360px hoặc zoom 200%, when dùng bàn phím qua các tác vụ chính, then không tràn ngang và focus vẫn thấy được.
- Given một màn/tác vụ chỉ tồn tại trong mock, when mở sản phẩm chính, then không có route placeholder, fixture hoặc thành công giả.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

D-16 giới hạn hướng poster vào `/mock`; quyết định A mở rộng hướng này cho các route có API hiện tại, không mở rộng tính năng. Tham chiếu thị giác là Anton/Be Vietnam Pro, nền kem, xanh `#3B36F4`, cam `#FF6B35`, vàng `#FFC83D`, nhãn dán/hình học dạng vé; BTC giữ cấu trúc dashboard và dùng typography/màu poster. Không bê nguyên CSS/markup `.mk`: stylesheet mock đang scope riêng, và API hiện chưa có ảnh bìa hay dữ liệu cho các màn mock-only. Đảm bảo tương phản, focus và nội dung tiếng Việt vẫn đọc được.

## Verification

**Commands:**
- `npm run lint` — không có lỗi lint.
- `npm run typecheck` — TypeScript thành công.
- `npm test` — unit tests thành công.
- `npm run build` — production build thành công.
- `npm run test:e2e` — các luồng đăng ký, quyền riêng và BTC thành công; dùng DB test riêng theo README.

**Manual checks:**
- Mở các route đã chốt ở desktop và 360px; kiểm tra vùng nhìn, điều hướng, heading/focus, lỗi/loading/empty, 200% zoom và reduced motion.
