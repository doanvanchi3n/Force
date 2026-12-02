---
title: Force — Code, kiểm thử và công cụ
status: active
updated: 2026-12-01
tags: [force, engineering]
---

# Code, kiểm thử và công cụ

## Quy tắc triển khai

1. Chọn một story và dependency trong [[docs/01-product/acceptance-criteria|AC]], đọc BR/AD/surface liên quan qua [[docs/00-index|Index]]. Khóa scope fixture/core dev/pilot và OQ tác động trước khi code. Chỉ xây module/dữ liệu cần để hành vi chạy xuyên các tầng.
2. Theo [[docs/02-architecture/module-boundaries|Module boundaries]] và [[docs/02-architecture/data-and-api-contracts|Data/API]]. Domain sở hữu chuẩn hóa/state; server validation có thẩm quyền; DTO camelCase, ID chuỗi, timestamp UTC/ISO8601; mapping DB nằm ở adapter. Tên enum/lỗi/component giống contract.
3. Core dev đã có cấu hình tại `package.json`, `eslint.config.mjs`, `tsconfig.json`, `vitest.config.ts` và `playwright.config.ts`; kế thừa cấu trúc module/test đang có, runtime/lệnh theo [README](../../README.md), không bootstrap lại. Thành phần UI theo15 tên trong design system; không thêm dependency chỉ để thay token hoặc tạo một tầng không cần thiết.
4. Dùng mã lỗi miền và requestId; thông báo an toàn/có cách xử lý. Phân biệt lỗi trước gửi, timeout chưa biết, quyền và xung đột; retry theo receipt, không tự tạo command mới. Không log form/tên/email/token đầy đủ hoặc stack ra response.
5. Hạ tầng/migration theo story, versioned và kiểm thử; không sửa dữ liệu production thủ công để “chữa” số đếm. Không gọi dịch vụ ngoài trong giao dịch. Trước viết SQL/schema/migration đọc skill Postgres đang cài.

## Kiểm chứng theo rủi ro

| Lớp | Khi cần | Bằng chứng chính |
| --- | --- | --- |
| Domain/unit | Chuẩn hóa, validate, state, tỷ lệ, CSV | Unicode/boundary, trạng thái bị cấm,0 mẫu số, công thức/quote/newline; không chỉ test lại từng dòng implementation |
| DB integration | US-02/05/08/09 | Unique cả cancelled, event scope, cùng key/payload replay, khác payload conflict, hai request cạnh tranh, audit/receipt lỗi rollback, version/checkedAt đúng |
| API/quyền | US-04/06 và mọi tác vụ riêng | Chưa đăng nhập/phiên hết hạn, sai owner/event, chỉ biết email/MSSV/mã không đủ quyền, export/undo riêng, CSRF/rate limit và không secret trong DTO/log |
| UI/e2e | Surface story đã hiện thực | Thành công/lỗi/empty/loading/disabled, dữ liệu còn khi lỗi, timeout sau commit, keyboard/focus/dialog/mobile360px/zoom200% |
| Vận hành | Trước pilot | Migration trên môi trường thử, backup/restore thật, credential tách, chủ vận hành và ngưỡng đã thống nhất |

Lệnh cho **tài liệu**: `python3 scripts/check-doc-links.py`, `git diff --check`. Script link không kiểm tra URL ngoài/heading hoặc logic ứng dụng. Core dev US-01…04 đã có `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:e2e` trong manifest thật; setup/runtime theo [README](../../README.md), bằng chứng tại AC. Integration/e2e dùng DB `_test` riêng và chạy tuần tự vì xóa fixture giữa các ca. Fixture một tab không thay DB/API/concurrency thật. Thay đổi tài liệu đơn thuần không cần tạo test sản phẩm.

## Phối hợp BMAD và UI UX Pro Max

BMAD sở hữu workflow sản phẩm: discovery, yêu cầu, UX, architecture, spec, implementation/review theo yêu cầu. `bmad-build` làm story; `bmad-ux` xử lý đổi contract UX; `bmad-architecture` xử lý quyết định kiến trúc; `bmad-spec` dùng cho lát cắt cần đặc tả thêm, không sao chép toàn bộ vault. Dùng skill theo danh sách thật; `bmad-ingest`, `bmad-shard-pro`, `bmad-agent-po` không có trong bản cài.

UI UX Pro Max chỉ hỗ trợ câu hỏi UI cụ thể trong tác vụ hiện tại. UX discovery ghi nhận vision trước; library trả candidate để người dùng cân nhắc. Implementation theo spec và [[docs/03-ui-ux/design-system|Design system]]/[[docs/03-ui-ux/screen-specs|Screen specs]]; tra cứu để lấp lỗ hổng/kiểm tra chi tiết, không chọn lại style/stack. Backend/Git/tài liệu/cấu hình không cần design search. Kết quả thư viện không là phát hiện nghiên cứu VSC.

Đầu ra mới của BMAD vẫn theo cấu hình `_bmad-output/planning-artifacts/`, `specs/` hoặc `implementation-artifacts/`. UX workspace mới thường có DESIGN.md/EXPERIENCE.md; chỉ áp dụng khi được gắn với task và quyết định thật. Bộ hiện hành đã hợp nhất vào `docs/03-ui-ux/`; không yêu cầu mở lại hai spine cũ trong archive khi làm story.

Tra cứu đúng một vấn đề qua wrapper:

```bash
python3 scripts/design-search.py "keyboard focus modal" --domain ux
```

Khi tác vụ cần lưu candidate: `python3 scripts/design-search.py "student event registration" --design-system --persist -p "Chuyende3"`. Không truyền `--output-dir`/`-o`; wrapper giới hạn dưới `_bmad-output/design-references/`. `MASTER.md`, page override, preview/token chỉ tư vấn, không vượt UX contract; không duy trì root `design-system/` cạnh tranh. `--stack` chỉ sau chọn stack thật. Phát sinh quyết định thì ghi vào UX/decision log của tác vụ trước triển khai.

## Cài và duy trì công cụ

- Bộ cài đang ghim BMAD Core + BMM 6.12.4,29 skill; nguồn cục bộ `.tools/BMAD-METHOD/`, commit `bab9082c3e884e0d72c759bcd1a6d90bcc01be84` theo hồ sơ cài. Script dùng nguồn đúng version có dependencies hoặc `npx bmad-method@6.12.4`. Đây là phiên bản tooling, không runtime sản phẩm.
- UI UX Pro Max 2.15.0, commit `902bf616a0cc590d3f89f233f0c4e00072e549f0`, lock/checksum tại `tools/skills/ui-ux-pro-max/source.json`; adapter được theo dõi ở `tools/skills/ui-ux-pro-max/SKILL.md`. Installer kiểm checksum, tái tạo `.agents/skills/ui-ux-pro-max/`, giữ bản trước trong `.local/backups/skills/` khi thay.
- Tooling yêu cầu Python3.11+ và uv; khi làm core dùng đúng Node/npm đã ghim trong README (Node24.23.0/npm10.8.2). Chạy `bash scripts/install-skills.sh` để cài cả hai; riêng design dùng `python3 scripts/install-design-skill.py`. Không cài thêm skill khác chỉ vì upstream có.
- `_bmad/config.toml` do installer quản lý; tùy chỉnh chung ở `_bmad/custom/config.toml` hoặc override skill hỗ trợ. Cấu hình cá nhân `config.user.toml`, `.agents/`, `.tools/`, `.local/` và `_bmad/render/` được Git bỏ qua. Không sửa generated skill trực tiếp, snapshot render hoặc hai upstream; giữ giấy phép. `uv run --no-cache _bmad/scripts/resolve_config.py --project-root .` đọc cấu hình hợp nhất.

## Cộng tác và nộp thay đổi

Nhóm dùng Obsidian tại gốc repo và Git/GitHub. Kiểm tra `git status` trước đổi nhánh; tự xác thực bằng tài khoản mình, cập nhật main bằng fast-forward khi phù hợp. Một người sở hữu mỗi file chung; thống nhất khi có xung đột, không ghi đè thay đổi người khác. PR liên kết Issue và tài liệu/AC, nhờ đọc chéo, xử lý góp ý trước merge.

Todo → Doing → Review → Done phản ánh công việc thật. Markdown/task không tự đồng bộ GitHub Board; chỉ Done khi kết quả được kiểm chứng và merge theo quy trình nhóm. Không đổi Issue/PR/bài tập vì kho đã được tổ chức lại. Phân công tuần1/2, tên thành viên, liên kết Board và rubric/template cũ được giữ trong [[docs/_archive/README|archive]], không dùng chúng như sprint implementation đã cam kết.
