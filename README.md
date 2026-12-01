# Force / Chuyende3

Kho tri thức chuẩn bị triển khai website đăng ký và quản lý tham dự sự kiện CLB sinh viên.

Bắt đầu tại [docs/00-index.md](docs/00-index.md), rồi chọn việc ở [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Mở thư mục gốc bằng Obsidian như một vault; không cần plugin cộng đồng. Liên kết trong tài liệu dùng định dạng Obsidian, README này mở được trên GitHub.

Kho đã được tinh gọn ngày 01/12/2026 theo cấu trúc PDF: sản phẩm, kiến trúc, UX, kỹ thuật và thực thi. Có15 tài liệu nguồn chuẩn, một bộ prototype UX và [archive có checksum](docs/_archive/README.md). VSC vẫn là client tiềm năng; core/stack/nghiệp vụ còn đề xuất, chưa có ứng dụng được xây hoặc client approval.

- [Phạm vi và non-goals](docs/01-product/overview.md)
- [11 story,36 AC và14 business rules](docs/01-product/acceptance-criteria.md)
- [Task checklist](docs/05-execution/tasks-checklist.md) và [quyết định/OQ](docs/05-execution/decision-log.md)
- [Prototype Campus Friendly](docs/03-ui-ux/prototypes/index.html) — HTML cục bộ có fixture và sai khác DX, không là ứng dụng vận hành
- [Cài BMAD/UI UX Pro Max và quy trình nhóm](docs/04-engineering-rules/coding-and-testing-rules.md)

Cài công cụ trên máy thành viên: `bash scripts/install-skills.sh`. Riêng design: `python3 scripts/install-design-skill.py`. Tuân thủ [AGENTS.md](AGENTS.md); upstream, render và skill cài đặt là hạ tầng, không phải tài liệu cần nạp hết khi code.

Sau đổi tài liệu: `python3 scripts/check-doc-links.py` và `git diff --check`. Chưa có lệnh test/build cho core; lệnh thật sẽ theo manifest sau chọn stack/bootstrap. Bài tuần1–3, hai demo cũ, team/board/template và nguồn nghiên cứu được giữ nguyên trong snapshot nén; cách tìm lại tại archive.
