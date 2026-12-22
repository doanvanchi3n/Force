---
title: 'Rà soát checklist SDLC và lập bản đồ bằng chứng'
type: 'chore'
created: '2026-12-22'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context:
  - '{project-root}/docs/00-index.md'
  - '{project-root}/docs/05-execution/current-sprint-or-phase.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Người dùng cung cấp sáu ảnh checklist SDLC và cần biết từng hạng mục đã có bằng chứng nào trong dự án, nằm ở đâu, và còn thiếu hoặc chỉ mới là bản nháp phần nào.

**Approach:** Rà soát trạng thái `main` tại `b0307df`, đối chiếu đủ 38 hạng mục với tài liệu, mã nguồn, migration, test và hồ sơ phát hành; tạo báo cáo Markdown tiếng Việt trong `docs/05-execution/` và liên kết từ index. Phân biệt bằng chứng core dev với nghiệm thu người dùng, phê duyệt và triển khai thật.

</frozen-after-approval>

## Implementation Notes

- Tạo `docs/05-execution/checklist-evidence-map.md`, đối chiếu đủ 38 mục từ sáu ảnh theo sáu nhóm, kèm trạng thái và địa chỉ tài liệu/mã nguồn/test; thêm liên kết từ `docs/00-index.md`.
- Ghi snapshot `main` tại `b0307df`, giữ nguyên hai thay đổi `.obsidian/` có trước. Báo cáo phân biệt lần kiểm tra ngày 22/12 với kết quả kiểm thử trước đó.
- Xác minh trực tiếp: lint, typecheck, 120/120 unit và build pass. Không chạy integration/E2E do `127.0.0.1:55433` không reachable.
- `python3 scripts/check-doc-links.py` phát hiện ba liên kết cũ tới syllabus không có trong repo; không sửa các tài liệu ngoài phạm vi.
- Rà soát nội dung report/index bởi agent trả về không có phát hiện cần xử lý.
