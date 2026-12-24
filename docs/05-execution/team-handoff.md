---
title: Force — Bàn giao môi trường và tiếp tục triển khai
status: active
updated: 2026-12-24
tags: [force, execution, handoff]
---

# Tiếp tục từ code hiện có

Tài liệu này hướng dẫn tiếp quản; [pha hiện tại](current-sprint-or-phase.md) sở hữu trạng thái/bằng chứng mới nhất, [README](../../README.md) sở hữu phiên bản và lệnh môi trường. Không cần lịch sử cuộc chat để tiếp tục. `docs/` là nguồn chuẩn; spec BMAD là hồ sơ triển khai, không thay AC/BR/UX đã chốt.

## Lấy đúng nhánh

Từ **24/12/2026**, nhánh làm việc và phát hành chính thức là **`main`** (đã chuyển toàn bộ mã nguồn EMS 3 Actor từ `feat/event-platform-ui` sang). Nhánh **`outdatev1`** lưu nguyên trạng bản `main` cũ (gồm PR #71 và `checklist-evidence-map.md`); nhánh **`olddate`** giữ kho cũ trước tinh gọn ngày 01/12/2026. Máy mới:

```bash
git clone --branch main git@github.com:doanvanchi3n/Force.git
cd Force
git status --short
git log -3 --oneline
```

Máy đã có repo: kiểm tra/lưu thay đổi cá nhân trước, `git fetch origin`, `git switch main`, rồi `git pull --ff-only`. Không dùng reset/clean để giải quyết working tree bẩn. Mỗi thành viên tách nhánh tính năng từ `main`, ví dụ `git switch -c feat/ten-tinh-nang`.

## Phần đã có và phần kế tiếp

- **Đã hoàn thiện & live trên Cloud (24/12/2026):** toàn bộ EMS 3 Actor (**Admin / Câu lạc bộ / Sinh viên**), US-01…11, đăng nhập mật khẩu `scrypt` (`/login`), Danh bạ 21 CLB VKU (`/clubs`), Quản lý Tài liệu & Thể lệ PDF lưu DB (`bytea`), Cuộc thi đa hình thức + vai trò Giám khảo (`judge`), Vé điện tử QR PNG inline + PDF gửi thật qua Resend (`mail.force.ap.vn` Verified), triển khai live tại `https://force-delta.vercel.app` kết nối Supabase `force-events` (`ap-southeast-1`). Xem [pha hiện tại](current-sprint-or-phase.md), [decision log](decision-log.md) (D-05…D-23) và [Audit & Kiến trúc EMS 3 Actor](ems-3-actor-audit-and-architecture.md).
- **Biến môi trường & bí mật:** `.env.local` (chứa `RESEND_API_KEY`, `DATABASE_URL`) và `.env.test` luôn gitignore — tuyệt đối không commit. Trên Vercel (`force`), `DATABASE_URL` và `RESEND_API_KEY` đặt dạng `sensitive` (Encrypted) và dùng Supavisor IPv4 pooler `:6543` kèm `DATABASE_SSL=true` (không gắn `?sslmode=require` trong URI vì `pg` sẽ ép `verify-full`).
- **Phần đang chờ bên ngoài / backlog pilot:** Vercel xử lý Public Suffix List cho tên miền `.ap.vn` (`force.ap.vn`), xác nhận hợp tác VSC và các câu hỏi mở `OQ-01…10` trước khi mở pilot dữ liệu sinh viên thật.

## Khởi động và kiểm tra máy

Theo toàn bộ lệnh trong [README](../../README.md). Node/npm lấy từ `.nvmrc`/`package.json`, dependency lấy bằng `npm ci` từ lockfile; không chạy create-next-app hoặc nâng phiên bản để “khởi tạo lại”. Cần Python3.11+, uv và Bash cho tooling; Windows dùng WSL2 cùng Docker tích hợp. Chạy `bash scripts/install-skills.sh` trên máy mới để phục hồi BMAD/UI skill được gitignore. Mã nguồn app không phụ thuộc việc cài skill.

- Dev: app3000, Postgres55432/force_dev, volume bền vững. Test: app3100, Postgres55433/force_test, tmpfs; suite sẽ xóa fixture. `.env.example` và `.env.test.example` chỉ có credential hư cấu cục bộ; không commit env thật.
- Chạy migration/seed trước app; khi cập nhật nhánh cũng chạy lại `npm run db:migrate`. Migration001…003 đã dùng: thêm migration mới cho story sau, không sửa migration đã áp dụng. Seed giữ cấu hình đang có; `docker compose down -v` sẽ xóa DB dev và làm mất mã/đăng ký đang thử, không dùng để “sửa nhanh”.
- Dừng server3100 trước E2E; integration và E2E chạy tuần tự trên DB test. Dừng `next dev`/`next start` trước `npm run build` vì dùng chung `.next`. Build lại trước E2E để không kiểm bản production cũ. `npm run start` dùng build đã có; `npm run dev` dùng khi sửa code.
- Mã riêng không có sẵn trong fixture/DB plaintext. Tạo đăng ký giả mới và tự giữ mã ở handoff để thử lookup; email/MSSV/FORCE-ID không cấp quyền. Đăng ký trùng vẫn giữ chặn unique, không xóa hồ sơ để né nghiệp vụ.

## Khi gặp lỗi môi trường

- Sai Node hoặc lỗi API Next: `node -v`, `npm -v`, `nvm use`, `npm ci`; đọc guide tương ứng trong `node_modules/next/dist/docs/` trước sửa code. Không tái dùng runtime `/tmp` của máy người khác.
- DB refused/permission: `docker compose ps`, `docker compose logs --tail=60 db db-test`; kiểm env đúng cổng/DB, chạy migrate/seed cho đúng môi trường. App dùng force_app, migration dùng force_admin; không đổi app sang admin để vượt lỗi quyền.
- E2E báo port3100 đang dùng: tìm và dừng đúng tiến trình mình chạy; không bật reuseExistingServer hoặc trỏ suite sang dev DB. Browser thiếu: `npx playwright install chromium`, hoặc biến `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` trỏ Chrome máy mình.
- Sandbox chặn spawn/network/Docker là lỗi quyền môi trường; xin quyền cho đúng lệnh rồi chạy lại. Không đổi implementation hoặc lockfile chỉ để né sandbox. Không chép log/env/token riêng tư vào Issue/PR.

## Mẫu giao việc cho AI ở phiên mới

```text
Tiếp tục project Force tại repo này trên nhánh từ feat/force-core-dev đã cập nhật.
Đọc AGENTS.md, docs/00-index.md, current-sprint-or-phase.md và team-handoff.md.
Kiểm tra git status/log, code/test hiện có; giữ thay đổi cá nhân ngoài phạm vi.
US-01…04 đã triển khai; không bootstrap lại, không sinh lại vault/PRD/UX hoặc
hỏi chọn lại stack. D-05…08 là quyết định hiện có; docs/ là nguồn chuẩn.
Dùng bmad-build cho US-05 thuộc force-core-2026-11-27 ở core dev dữ liệu giả.
Đọc đúng AC/dependency/BR, AD, Data/API và UX liên quan. Chỉ hỏi quyết định
nghiệp vụ còn thiếu (nhất là OQ-05), khóa spec trước code. Chưa pilot/BTC.
Bổ sung migration mới nếu cần, giữ create/replay/owner-session đã chạy.
Kiểm chứng phù hợp, DB suites tuần tự trên _test. Cập nhật evidence/pha/task
và bàn giao bằng diff/commit thật; không coi generated docs là nghiệm thu.
```

Khi dừng một phiên đang làm: ghi file/spec đang dùng, trạng thái task, lỗi còn mở, lệnh đã chạy và kết quả thật vào pha/spec sở hữu; commit phần hoàn chỉnh lên nhánh cá nhân. Thành viên tiếp theo đọc các mốc này trước khi chọn task. Việc đánh dấu Done/Issue/PR/merge vẫn theo quy trình nhóm, không tự suy từ bản bàn giao.
