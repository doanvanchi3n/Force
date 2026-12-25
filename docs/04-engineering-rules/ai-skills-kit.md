---
title: Force — AI Skills Kit & Quy trình Phối hợp Agent
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# AI Skills Kit — Dự án Force

Tài liệu này chuẩn hóa bộ kỹ năng AI (AI Skills Kit) đang được quản lý trong repository Force, giúp thành viên và coding agent tái sử dụng quy trình chuẩn, tiết kiệm token/quota và không làm hỏng hạ tầng upstream.

---

## 1. Skills Overview & Catalog

Repository tích hợp hai bộ công cụ được ghim phiên bản tại `scripts/` và `tools/`:

| Bộ công cụ | Phiên bản / Lock | Đường dẫn cài đặt (`.gitignore`) | Vai trò chính |
| --- | --- | --- | --- |
| **BMAD Core + BMM** | `6.12.4` (29 skills) | `.agents/skills/bmad-*` | Điều phối vòng đời sản phẩm: discovery, spec, UX, architecture, build, review |
| **UI UX Pro Max** | `2.15.0` (`tools/skills/ui-ux-pro-max/source.json`) | `.agents/skills/ui-ux-pro-max/` | Tra cứu có mục tiêu về UI, accessibility, keyboard/focus, component patterns |

> [!NOTE]
> Không sao chép toàn bộ upstream vào `docs/`. Các thư mục `_bmad/`, `.tools/`, `.agents/`, `.local/` và `_bmad/render/` là hạ tầng công cụ; mọi tùy chỉnh phải đi qua `_bmad/custom/` hoặc `tools/skills/ui-ux-pro-max/SKILL.md`.

## Cập nhật EMS 3 Actor & Cloud Production (`2026-12-25`)

Ngoài quy trình Core Dev ban đầu, bộ AI Skills Kit trên `main` (`59046ec`) áp dụng thêm 4 guardrail bắt buộc:
- **RBAC & cô lập CLB:** Mọi route `/api/btc/*` và `/api/admin/*` kiểm quyền server-side qua `src/domain/rbac.ts` (`admin`, `organizer`, `member`, `participant`) và `club_memberships` (`lead`, `coordinator`, `staff`) + quyền sự kiện `judge`.
- **Supabase Cloud & RLS:** Kết nối qua Supavisor Transaction Pooler IPv4 `:6543` với `DATABASE_SSL=true` (**không** thêm `?sslmode=require` vì gây `SELF_SIGNED_CERT_IN_CHAIN`); bật RLS toàn bộ bảng `public`, thu hồi `anon`/`authenticated`, chỉ dùng role `force_app`.
- **Email & QR thật:** Sử dụng Resend (`mail.force.ap.vn`, DKIM/SPF/DMARC `Verified`) sinh ảnh QR PNG inline (CID) và PDF vé vector QR không phụ thuộc thư viện ngoài; QR Poster ưu tiên origin HTTPS đang mở (`window.location.origin`).
- **UI/UX & Kiểm chứng thực tế:** Dùng bộ icon/artwork SVG riêng tại `src/ui/EventArtwork.tsx` (không dùng emoji OS); kiểm tra giao diện thực tế bằng Playwright (`/usr/bin/google-chrome`) trên cả Desktop (`1440×900`) và Mobile (`390×844`) trước khi chốt deploy.

Xem trọn bộ 4/4 vai trò tại [ai-skills-kit-po-dev.md](ai-skills-kit-po-dev.md) (**PO · Developer**) và [ai-skills-kit-ba-qa.md](ai-skills-kit-ba-qa.md) (**BA · QA**).

---

## 2. Installation & Configuration Guide

### Yêu cầu môi trường
- Python `3.11+`, `uv`, Bash (trên Windows dùng Git Bash hoặc WSL2).
- Node.js `24.23.0` / npm `10.8.2` cho phần mã nguồn ứng dụng.

### Lệnh cài đặt & khôi phục
```bash
# Cài đặt toàn bộ BMAD + UI UX Pro Max trên máy mới
bash scripts/install-skills.sh

# Chỉ cài lại hoặc khôi phục UI UX Pro Max (có kiểm tra checksum)
python3 scripts/install-design-skill.py
```

### Đọc cấu hình hợp nhất
```bash
uv run --no-cache _bmad/scripts/resolve_config.py --project-root .
```
Cấu hình tùy chỉnh của dự án đặt tại `_bmad/custom/config.toml`; cấu hình cá nhân đặt tại `config.user.toml` (được Git bỏ qua).

---

## 3. Usage Instructions & Nguyên tắc Tiết kiệm Token

1. **Nạp đúng ngữ cảnh tối thiểu:** Bắt đầu từ [AGENTS.md](../../AGENTS.md) → [docs/00-index.md](../00-index.md) → [Pha hiện tại](../05-execution/current-sprint-or-phase.md). Không nạp toàn bộ `docs/_archive/` hay `_bmad-output/`.
2. **Đọc đúng Story Slice:** Chỉ đọc 1 story, các AC/BR liên quan trong `acceptance-criteria.md`, contract trong `data-and-api-contracts.md` và surface tương ứng trong `screen-specs.md`.
3. **Dùng wrapper cho UI UX Pro Max:** Không gọi tìm kiếm rộng; chỉ tra cứu câu hỏi cụ thể:
   ```bash
   python3 scripts/design-search.py "keyboard focus modal" --domain ux
   ```
   Kết quả tham khảo chỉ lưu trong `_bmad-output/design-references/` và **không** được vượt qua UX contract trong `docs/03-ui-ux/`.

---

## 4. Core Workflows

### A. Development Workflow
1. Kiểm tra `git status` và nhánh làm việc; không sửa trực tiếp file ngoài lane được giao.
2. Dùng `bmad-spec` nếu lát cắt cần đặc tả bổ sung; khóa contract trước khi code.
3. Dùng `bmad-build` triển khai xuyên tầng (`contracts` → `domain` → `application` → `infrastructure` → `app/api` → `ui`).
4. Chạy `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:e2e`.

### B. Code Review Workflow
1. Đối chiếu diff với AC/BR và `docs/04-engineering-rules/security-and-dod.md`.
2. Kiểm tra rò rỉ PII/secret trong DTO, log, URL và CSV.
3. Kiểm tra atomic transaction (`FOR UPDATE` / `REPEATABLE READ`), idempotency `requestKey` và CSRF (`Origin`/`Host`).

### C. QA Workflow
1. Tách riêng dữ liệu `_test` (`TEST_DATABASE=true`, cổng `55433`).
2. Chạy tuần tự Integration và E2E (tránh chạy song song vì các suite xóa fixture giữa các ca).
3. Ghi kết quả thực tế (lệnh, số ca pass/fail/blocked) vào `acceptance-criteria.md` và `test-execution-report.md`.

### D. Documentation Workflow
1. Sửa tại đúng tệp sở hữu trong `docs/` (một nguồn chuẩn cho mỗi loại tri thức).
2. Chạy `python3 scripts/check-doc-links.py` và `git diff --check` sau mọi chỉnh sửa tài liệu.

---

## 5. Prompt Library & Practical Examples

### Prompt 1 — Triển khai một Story / Bugfix
```text
Đọc AGENTS.md, docs/00-index.md và docs/05-execution/current-sprint-or-phase.md.
Thực hiện [US-ID / Mô tả lỗi] trong phạm vi core dev dữ liệu giả.
Chỉ đọc AC/BR, Data/API và Screen Spec liên quan.
Giữ nguyên kiến trúc hiện có; viết unit + integration/E2E test phù hợp.
Báo cáo bằng chứng kiểm tra thực tế sau khi chạy lint, typecheck, test và build.
```

### Prompt 2 — Review Bảo mật & Contract
```text
Review thay đổi của [PR / nhánh] theo docs/04-engineering-rules/security-and-dod.md
và docs/02-architecture/data-and-api-contracts.md.
Kiểm tra: (1) Server auth & event scope, (2) Race condition / DB isolation,
(3) CSV formula neutralization & PII leak, (4) Các AC còn thiếu bằng chứng.
```

### Prompt 3 — Tra cứu UI/Accessibility tập trung
```bash
python3 scripts/design-search.py "accessible error summary focus" --domain ux
```
Sau đó đối chiếu kết quả gợi ý với 5 trạng thái bắt buộc (`Loading`, `Empty`, `Error`, `Disabled`, `Active`) trong `docs/03-ui-ux/screen-specs.md`.

