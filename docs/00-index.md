---
title: Force — Bản đồ tri thức triển khai
status: active
updated: 2026-12-25
tags: [force, knowledge]
---

# Bắt đầu tại đây

Force là nền tảng quản lý & đăng ký sự kiện CLB sinh viên (EMS 3 Actor: **Admin**, **Câu lạc bộ**, **Sinh viên**). Kho đã được hợp nhất theo cấu trúc PDF ngày 01/12/2026; tính đến 24/12/2026 đã triển khai đầy đủ danh bạ 21 CLB VKU, quản lý tài liệu/thể lệ PDF (lưu DB `bytea`), cuộc thi đa hình thức + vai trò Giám khảo (`judge`), gửi vé điện tử thật qua Resend (`mail.force.ap.vn` đã xác minh), và chạy live trên **Vercel (`sin1`) + Supabase (`ap-southeast-1`)**. **Active nghĩa là bản đang dùng; chưa xác nhận phê duyệt chính thức từ VSC và OQ-01…10 vẫn mở cho pilot dữ liệu thật.** Nhánh `main` giữ bản EMS hiện hành, `outdatev1` lưu bản `main` cũ, `olddate` giữ kho cũ trước tinh gọn. Xem D-05 và D-18…D-23 trong decision log.

## Đọc theo công việc

| Công việc | Tệp cần đọc |
| --- | --- |
| Bắt đầu một phiên | Trang này → [Pha hiện tại](05-execution/current-sprint-or-phase.md) → chọn đúng task |
| Thành viên/AI tiếp quản | [Bàn giao và resume](05-execution/team-handoff.md) → [README môi trường](../README.md) |
| Làm/demo khu Ban tổ chức (US-06…11) | [Hướng dẫn khu BTC](05-execution/btc-guide.md) |
| Xem đề xuất mở rộng chức năng, chia việc 10 người | [Đề xuất mở rộng](05-execution/feature-expansion-proposal.md) (chưa chốt) |
| Audit & Kiến trúc EMS 3 Actor (User / Club / Admin) | [EMS 3-Actor Audit & Architecture](05-execution/ems-3-actor-audit-and-architecture.md) |
| **Đối chiếu 36/36 tiêu chí VKU Agile PM Syllabus** | [Bản đồ bằng chứng 36/36](05-execution/checklist-evidence-map.md) · [Opportunity Backlog](01-product/opportunity-backlog.md) · [PR #64 Review](05-execution/pr-64-review.md) |
| **Slide báo cáo & Demo bảo vệ** | [Slide HTML tương tác](05-execution/presentation/index.html) · [Force-Final-Presentation.pdf](05-execution/Force-Final-Presentation.pdf) · [Kịch bản Live Demo 7 phút & Q&A](05-execution/final-demo-script.md) |
| **QA, Release, Triển khai & Hướng dẫn 3 Actor** | [AC→Test Matrix](05-execution/ac-to-test-traceability.md) · [Test Report](05-execution/test-execution-report.md) · [Defect Log](05-execution/defect-log.md) · [UAT Results](05-execution/uat-results.md) · [Deployment Guide](05-execution/deployment-guide.md) · [Release Notes](05-execution/release-notes.md) · [Product Usage Guide](05-execution/product-usage-guide.md) |
| **Tuần 6 — AI Skills Kit, Giá trị & Retro** | [AI Skills Kit](04-engineering-rules/ai-skills-kit.md) ([PO/Dev](04-engineering-rules/ai-skills-kit-po-dev.md) · [BA/QA](04-engineering-rules/ai-skills-kit-ba-qa.md)) · [Product Value Assessment](05-execution/product-value-assessment.md) · [Team Retrospective](05-execution/team-retrospective.md) |
| Hiểu sản phẩm/phạm vi | [Tổng quan](01-product/overview.md); chỉ mở [Bằng chứng và truy vết](01-product/evidence-and-traceability.md) khi cần kiểm tra căn cứ |
| Làm một story | [Story, AC và BR](01-product/acceptance-criteria.md): story + dependency; [Luồng](01-product/user-flows-and-screens.md); phần màn hình tương ứng trong [Screen specs](03-ui-ux/screen-specs.md) |
| Backend/dữ liệu/quyền | [Data/API](02-architecture/data-and-api-contracts.md) + [Ranh giới module](02-architecture/module-boundaries.md) + [Bảo mật và DoD](04-engineering-rules/security-and-dod.md) |
| Tích hợp AI (Gemini · AI-01/02/03) | [Phạm vi & Kiến trúc tích hợp AI](02-architecture/ai-integration-scope.md) |
| Bootstrap/chọn công nghệ | [Stack và AD](02-architecture/tech-stack-and-adr.md) + [Code, kiểm thử và tooling](04-engineering-rules/coding-and-testing-rules.md) |
| UI/component | [Design system](03-ui-ux/design-system.md) + [Screen specs và DX-01…08](03-ui-ux/screen-specs.md); HTML chỉ là tham khảo |
| Chọn việc/đổi phạm vi | [Task checklist](05-execution/tasks-checklist.md) + [Quyết định, giả định và OQ](05-execution/decision-log.md) |
| Tìm bản gốc/lịch sử | [Kho lưu trữ](_archive/README.md); không nạp toàn bộ archive khi implement |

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
