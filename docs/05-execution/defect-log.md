---
title: Force — Nhật ký Lỗi (Defect Log)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Defect Log — Dự án Force

Nhật ký này chỉ ghi nhận các lỗi và khoảng trống thực tế được phát hiện trong quá trình kiểm toán và kiểm thử ngày `2026-12-18`. Không tạo lỗi giả.

| Defect ID | Module | Description | Severity | Priority | Steps to Reproduce | Expected Result | Actual Result | Evidence | Status | Resolution |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **DEF-01** | Documentation (`docs/`, `README.md`) | Tài liệu pha hiện tại, checklist, handoff và README chưa đồng bộ với code thực tế trên `main` (code đã có US-01…11, docs mới ghi US-01…07/08). | Medium | High | So sánh `git log -n 15` với `README.md`, `current-sprint-or-phase.md`, `tasks-checklist.md`. | Tài liệu phản ánh đúng trạng thái `main` (`c8be2ce`) đã hợp nhất US-01…11. | Tài liệu cũ ghi nhận US-05…11 chưa merge hoặc còn ở nhánh riêng. | `FINALIZATION-AUDIT.md` | **Resolved** | Đã cập nhật đồng bộ tài liệu trong đợt Finalization ngày `2026-12-18`. |
| **DEF-02** | Test Environment & Test Fixtures (`btc-check-in`, `btc-registrations`) | Lỗi môi trường Docker ban đầu, 3 điểm trễ fixture/assertion sau khi merge `007_undo_check_in.sql` / US-09, và `btc-registrations.spec.ts` dùng chung OTP login làm cạn `btcLimiter` khi chạy gộp E2E. | High | High | Chạy `npm run test:integration` và `npm run test:e2e` trên Docker `_test`. | 86/86 Integration và 60/60 E2E pass trong một lần chạy. | 2 ca integration & 1 ca E2E lỗi do fixture/assertion cũ; 3 ca E2E chạm `btcLimiter` 30/phút. | `test-execution-report.md` | **Resolved** | Đã bật Docker, sửa `tests/integration/btc-check-in.test.ts`, `tests/e2e/btc-check-in.spec.ts` và cách ly session trong `tests/e2e/btc-registrations.spec.ts`; chạy lại đạt **86/86 Integration** và **60/60 E2E (Full Suite)**. |
| **DEF-03** | Tooling (`python3`, `check-doc-links.py`) | Lệnh `python` / `python3` trên Windows hiện tại trỏ tới Windows Store stub và bị từ chối truy cập trong môi trường chạy tự động. | Low | Medium | Chạy `python --version` hoặc `python3 scripts/check-doc-links.py`. | Python 3.11+ thực thi script kiểm tra liên kết tài liệu. | `Access is denied` / stub Microsoft Store. | Output CLI ngày `2026-12-18` | **Mitigated** | Dùng script kiểm tra Node.js tương đương để xác minh toàn bộ liên kết Markdown/Obsidian trong đợt Finalization. |
| **DEF-04** | Prototype vs Core (`prototypes/`) | Các điểm sai khác `DX-01…08` trong prototype HTML cũ (MSSV bắt buộc, waitlist, 7 cột CSV, toolbar đổi vai trò) khác với Core Dev. | Low | Low | Đối chiếu `docs/03-ui-ux/prototypes/app.js` với `docs/03-ui-ux/screen-specs.md`. | Prototype chỉ là tham khảo; Core Dev tuân thủ đúng `acceptance-criteria.md` và `DX-01…08`. | Prototype vẫn giữ nguyên hành vi giả lập cũ. | `screen-specs.md` | **Accepted / Documented** | Không sửa prototype cũ theo quy tắc vault; ứng dụng Next.js thực tế đã tuân thủ đúng Core Dev. |
| **DEF-05** | Product Governance (`OQ-01…10`) | 10 câu hỏi mở (chủ yếu `OQ-01` xác nhận từ VSC, `OQ-02` hosting/auth production, `OQ-03…10` dữ liệu thật) chưa có quyết định phê duyệt. | High | High | Kiểm tra `docs/05-execution/decision-log.md`. | Đóng các OQ tác động trước khi mở pilot dữ liệu thật. | Toàn bộ `OQ-01…10` vẫn đang mở. | `decision-log.md` | **Needs Human Approval** | Giữ phạm vi dữ liệu giả/dev; chờ quyết định của nhóm và client VSC. |

