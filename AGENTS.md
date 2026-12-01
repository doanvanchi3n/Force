# Chuyende3 / Force

Repo chứa Knowledge Vault chuẩn bị triển khai, prototype và công cụ phát triển;
chưa có ứng dụng core. Đọc `docs/00-index.md` và
`docs/05-execution/current-sprint-or-phase.md` trước tác vụ. Giao tiếp và viết
tài liệu dự án bằng tiếng Việt.

## Điều phối skill

- BMAD sở hữu workflow sản phẩm: discovery, yêu cầu, UX contract, kiến trúc,
  spec, implementation và review theo yêu cầu.
- `ui-ux-pro-max` cung cấp nghiên cứu UI có mục tiêu, phương án thị giác,
  accessibility và hướng dẫn stack trong tác vụ hiện tại; không mở workflow thứ hai.
  Câu hỏi UI tập trung có thể dùng trực tiếp.
- UX discovery ghi nhận vision người dùng trước. Chỉ tra design library cho câu hỏi
  cụ thể chưa giải quyết; kết quả là candidate để xem xét, không quyết định áp đặt.
- Implementation theo spec được chọn và UX đã chấp nhận. Design search để lấp
  khoảng trống hoặc kiểm chi tiết UI, không thiết kế lại sản phẩm.
- Tài liệu, tooling và non-UI không cần design search. Cài design skill không cho
  phép tự tạo màn hình ứng dụng hoặc chọn stack.

## Quyết định và nơi lưu

- Ưu tiên quyết định rõ của người dùng, spec đã chấp nhận và UX gắn với task.
  Bộ UX hiện hành: `docs/03-ui-ux/design-system.md` và `screen-specs.md`, đã hợp nhất
  DESIGN/EXPERIENCE của workspace18/11. UX mới do BMAD tạo thường ở
  `_bmad-output/planning-artifacts/ux-designs/`; không tự chọn workspace khi còn
  mơ hồ, chỉ hỏi nếu tác vụ chưa xác định được workspace áp dụng.
- Khi dùng cả hai bộ skill, đọc
  `docs/04-engineering-rules/coding-and-testing-rules.md`.
- `scripts/design-search.py` giới hạn tham khảo lưu tại
  `_bmad-output/design-references/`. MASTER/page override/preview/token chỉ tư vấn,
  không vượt UX contract.
- Đưa ý tưởng được chọn qua workflow UX hiện tại và ghi quyết định; không giữ
  root `design-system/` làm nguồn chuẩn cạnh tranh.
- Yêu cầu sản phẩm và bằng chứng giữ nguyên nghĩa. Gợi ý library không là kết quả
  nghiên cứu VSC. Active không đồng nghĩa approved.
- `docs/` là nguồn chuẩn theo `docs/00-index.md`. Đầu ra BMAD mới là bản làm việc:
  đối chiếu/hợp nhất phần được chọn vào tệp sở hữu, lưu bản bị thay thế vào archive,
  không tạo thêm bộ knowledge/PRD/story/UX cùng có thẩm quyền.

## Duy trì tích hợp

- Skill đang dùng: `.agents/skills/bmad-*`, `.agents/skills/ui-ux-pro-max`.
- Adapter và lock nguồn: `tools/skills/ui-ux-pro-max/`; chạy
  `python3 scripts/install-design-skill.py` để khôi phục. Tùy chỉnh nằm trong
  adapter được theo dõi, không sửa generated skill trực tiếp.
- Giữ `_bmad/render/` và hai upstream dưới `.tools/` nguyên trạng. Tùy chỉnh BMAD
  qua bề mặt hỗ trợ `_bmad/custom/`.
- Sau đổi tài liệu/đường dẫn, chạy `python3 scripts/check-doc-links.py` và
  `git diff --check`. Chưa có lệnh test/build core được kiểm chứng; dùng manifest
  thật sau bootstrap.

## Nhận story force-core-2026-11-27

- Đọc index và pha hiện tại; chọn một story/dependency tại
  `docs/01-product/acceptance-criteria.md`, BR, dòng evidence/traceability, AD,
  Data/API và surface UX liên quan. Checklist giao việc tại `docs/05-execution/`.
- Scope/stack/nghiệp vụ/kiến trúc còn draft; ghi quyết định thật trước áp dụng.
  Next.js/TypeScript/PostgreSQL là candidate được đề xuất, chưa được duyệt.
- Đối chiếu DX-01…08 trong `docs/03-ui-ux/screen-specs.md` trước kế thừa HTML.
  Mã demo/MSSV/role switch không là quyền truy cập sản phẩm.
- Namespace US/REG của BID và demo đăng ký cũ được giữ riêng trong archive;
  chuyển nghĩa qua `docs/01-product/evidence-and-traceability.md`, không tự đồng
  nhất mã giống nhau. Archive có manifest/checksum tại `docs/_archive/README.md`.
- Không biến tổng hợp tài liệu thành xác minh client, nghiệm thu story hoặc thay
  trạng thái Issue/PR. Chưa đóng OQ tác động thì không mở pilot dữ liệu thật;
  core dev theo các đầu vào đã chấp nhận của pha hiện tại.
