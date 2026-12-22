---
title: Force — Bản đồ tri thức triển khai
status: active
updated: 2026-12-18
tags: [force, knowledge]
---

# Bắt đầu tại đây

Force là website hỗ trợ đăng ký và quản lý tham dự sự kiện CLB sinh viên. Kho đã được hợp nhất theo cấu trúc PDF ngày 01/12/2026. **Active nghĩa là bản đang dùng; nghiệp vụ và chi tiết UX còn chờ quyết định theo story.** Người dùng đã chọn hướng Campus Friendly + Bento Grid, Blue/Orange/White và stack Next.js + TypeScript + PostgreSQL cho core dev dùng dữ liệu giả; xem D-05 trong decision log.

## Đọc theo công việc

| Công việc | Tệp cần đọc |
| --- | --- |
| Bắt đầu một phiên | Trang này → [Pha hiện tại](05-execution/current-sprint-or-phase.md) → chọn đúng task |
| Thành viên/AI tiếp quản | [Bàn giao và resume](05-execution/team-handoff.md) → [README môi trường](../README.md) |
| Làm/demo khu Ban tổ chức (US-06…11) | [Hướng dẫn khu BTC](05-execution/btc-guide.md) |
| Hiểu sản phẩm/phạm vi | [Tổng quan](01-product/overview.md); chỉ mở [Bằng chứng và truy vết](01-product/evidence-and-traceability.md) khi cần kiểm tra căn cứ |
| Làm một story | [Story, AC và BR](01-product/acceptance-criteria.md): story + dependency; [Luồng](01-product/user-flows-and-screens.md); phần màn hình tương ứng trong [Screen specs](03-ui-ux/screen-specs.md) |
| Backend/dữ liệu/quyền | [Data/API](02-architecture/data-and-api-contracts.md) + [Ranh giới module](02-architecture/module-boundaries.md) + [Bảo mật và DoD](04-engineering-rules/security-and-dod.md) |
| Bootstrap/chọn công nghệ | [Stack và AD](02-architecture/tech-stack-and-adr.md) + [Code, kiểm thử và tooling](04-engineering-rules/coding-and-testing-rules.md) |
| UI/component | [Design system](03-ui-ux/design-system.md) + [Screen specs và DX-01…08](03-ui-ux/screen-specs.md); HTML chỉ là tham khảo |
| Chọn việc/đổi phạm vi | [Task checklist](05-execution/tasks-checklist.md) + [Quyết định, giả định và OQ](05-execution/decision-log.md) |
| Kiểm toán, QA & Bàn giao | [Checklist SDLC và bằng chứng](05-execution/checklist-evidence-map.md) · [Audit](05-execution/FINALIZATION-AUDIT.md) · [Issues #65/#66 Audit](05-execution/ISSUES-65-66-COMPLIANCE-AUDIT.md) · [Remaining Work Report](05-execution/FORCE-REMAINING-WORK-REPORT.md) · [Delivery Status](05-execution/FINAL-DELIVERY-STATUS.md) · [Test Report](05-execution/test-execution-report.md) · [Defect Log](05-execution/defect-log.md) · [UAT](05-execution/uat-results.md) · [Human UAT Quick Start](05-execution/HUMAN-UAT-QUICK-START.md) · [PR #64 Review](05-execution/pr-64-review.md) |
| Phát hành, Triển khai & Hướng dẫn | [Release Notes](05-execution/release-notes.md) · [Deployment Guide](05-execution/deployment-guide.md) · [Product Usage Guide](05-execution/product-usage-guide.md) |
| AI Skills, Đánh giá & Tổng kết | [AI Skills Kit](04-engineering-rules/ai-skills-kit.md) · [Value Assessment](05-execution/product-value-assessment.md) · [Retrospective](05-execution/team-retrospective.md) |
| Tìm bản gốc/lịch sử | [Kho lưu trữ](_archive/README.md); không nạp toàn bộ archive khi implement |

## Bản đồ 20 Hồ sơ SDLC (SDLC Artifact Repository)

| # | Hồ sơ SDLC | Tệp sở hữu trong `docs/` |
| --- | --- | --- |
| 1 | Product Vision and Scope | [Tổng quan sản phẩm](01-product/overview.md) |
| 2 | Requirements and User Stories | [Acceptance criteria](01-product/acceptance-criteria.md), [User flows](01-product/user-flows-and-screens.md) |
| 3 | Acceptance Criteria and Business Rules | [Acceptance criteria & BR-01…14](01-product/acceptance-criteria.md), [Evidence](01-product/evidence-and-traceability.md) |
| 4 | User Research | [Bằng chứng & truy vết](01-product/evidence-and-traceability.md) (gốc tuần 1–2 tại [Archive](_archive/README.md)) |
| 5 | UX/UI Design | [Design system](03-ui-ux/design-system.md), [Screen specs](03-ui-ux/screen-specs.md), [Prototype](03-ui-ux/prototypes/index.html) |
| 6 | System Architecture | [Stack và AD-1…8](02-architecture/tech-stack-and-adr.md), [Ranh giới module](02-architecture/module-boundaries.md) |
| 7 | Database Design | [Data/API](02-architecture/data-and-api-contracts.md), `db/migrations/001…007` |
| 8 | API Documentation | [Data và API contracts](02-architecture/data-and-api-contracts.md) |
| 9 | Security Documentation | [Bảo mật và DoD](04-engineering-rules/security-and-dod.md), [PR #64 Review](05-execution/pr-64-review.md) |
| 10 | Project Management | [Pha hiện tại](05-execution/current-sprint-or-phase.md), [Checklist](05-execution/tasks-checklist.md), [Decision log](05-execution/decision-log.md) |
| 11 | Source Code and Git History | Nhánh `main` (`app/`, `src/`, `tests/`, `db/`), [Audit](05-execution/FINALIZATION-AUDIT.md), [Delivery Status](05-execution/FINAL-DELIVERY-STATUS.md) |
| 12 | Test Plan and Test Cases | [Code & kiểm thử](04-engineering-rules/coding-and-testing-rules.md), `tests/` |
| 13 | Test Execution Report | [Test Execution Report](05-execution/test-execution-report.md) |
| 14 | Defect Log | [Defect Log](05-execution/defect-log.md) |
| 15 | UAT Results | [UAT Results](05-execution/uat-results.md) |
| 16 | Release Notes | [Release Notes](05-execution/release-notes.md) |
| 17 | Deployment Guide | [Deployment Guide](05-execution/deployment-guide.md) |
| 18 | Product Usage Guide | [Product Usage Guide](05-execution/product-usage-guide.md), [Hướng dẫn khu BTC](05-execution/btc-guide.md) |
| 19 | Product Value Assessment | [Product Value Assessment](05-execution/product-value-assessment.md) |
| 20 | Team Retrospective | [Team Retrospective](05-execution/team-retrospective.md) |

## Một chủ sở hữu cho mỗi loại tri thức

- `01-product/overview.md`: mục tiêu, FR/NFR, non-goals. `acceptance-criteria.md`: 11 story, 36 AC, 14 BR. `user-flows-and-screens.md`: luồng và điều hướng. `evidence-and-traceability.md`: nguồn và ánh xạ; đây là tệp bổ sung so với PDF để không mất căn cứ nghiên cứu.
- `02-architecture/tech-stack-and-adr.md`: candidate và AD-1…8. `data-and-api-contracts.md`: dữ liệu, trạng thái, DTO và lỗi. `module-boundaries.md`: ownership và chiều phụ thuộc.
- `03-ui-ux/design-system.md`: hình thức; `screen-specs.md`: bố cục/hành vi/trạng thái. `prototypes/`: chỉ giữ một bộ HTML Campus Friendly để tham khảo, có sai khác đã liệt kê.
- `04-engineering-rules/`: quy tắc code/test, phối hợp skill, bảo mật và điều kiện hoàn thành.
- `05-execution/`: pha, task và quyết định. Task được đánh dấu xong không đồng nghĩa OQ đã đóng hoặc client đã duyệt.

## Quy tắc cập nhật để kho không phình lại

1. Đổi nội dung tại tệp sở hữu; nơi khác dẫn liên kết và ID, không chép lại đặc tả. Một story chỉ nạp các mục liên quan, không đọc cả vault.
2. Quyết định mới ghi ngày thật, người quyết định, bằng chứng và tệp bị ảnh hưởng trong decision log. Thiếu quyết định thì giữ nhãn đề xuất/OQ; không lấy HTML hoặc review cũ làm phê duyệt.
3. BMAD điều phối workflow; đầu ra mới trong `_bmad-output/` là bản làm việc. Đối chiếu và hợp nhất nội dung được chọn vào `docs/`, rồi lưu bản bị thay thế trong archive; không để hai nguồn chuẩn cạnh tranh. UX mới phải được gắn rõ với tác vụ.
4. Giữ namespace `force-core-2026-11-27` và các mã nguồn. Mã US/REG của BID cũ có nghĩa riêng; bảng chuyển nghĩa nằm trong evidence-and-traceability.
5. Sau đổi tài liệu/đường dẫn chạy `python3 scripts/check-doc-links.py` và `git diff --check`. Kiểm tra này không xác minh URL ngoài, anchor hoặc phần mềm sản phẩm.

`_bmad/`, `.agents/`, `.tools/`, `tools/skills/`, `scripts/` là hạ tầng công cụ, không phải backlog hoặc stack ứng dụng. Không dọn chúng như tài liệu thừa. Nội dung gốc đã lưu nén kèm danh mục trước khi bỏ các cây tài liệu cũ.
