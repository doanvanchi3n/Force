---
title: Force — Bàn giao môi trường và tiếp tục triển khai
status: active
updated: 2026-12-09
tags: [force, execution, handoff]
---

# Tiếp tục từ code hiện có

Tài liệu này hướng dẫn tiếp quản; [pha hiện tại](current-sprint-or-phase.md) sở hữu trạng thái/bằng chứng mới nhất, [README](../../README.md) sở hữu phiên bản và lệnh môi trường. Không cần lịch sử cuộc chat để tiếp tục. `docs/` là nguồn chuẩn; spec BMAD là hồ sơ triển khai, không thay AC/BR/UX đã chốt.

## Lấy đúng nhánh

Nhánh bàn giao là `feat/force-core-dev`. `main` giữ vault đã tinh gọn; `olddate` giữ main cũ. Chưa có quyết định merge dev vào main. Máy mới:

```bash
git clone --branch feat/force-core-dev git@github.com:doanvanchi3n/Force.git
cd Force
git status --short
git log -3 --oneline
```

Máy đã có repo: kiểm tra/lưu thay đổi cá nhân trước, `git fetch origin`, `git switch feat/force-core-dev`, rồi `git pull --ff-only`. Không dùng reset/clean để giải quyết working tree bẩn. Mỗi thành viên tạo nhánh từ mốc dev đã đồng bộ, ví dụ `git switch -c feat/us-05-cancel-dev`; tránh nhiều người push chung nhánh bàn giao. PR đối chiếu base `feat/force-core-dev` cho đến khi nhóm quyết định merge main.

## Phần đã có và phần kế tiếp

- US-01/02 đã có bootstrap, xem sự kiện, create/replay nguyên tử Registration/audit/receipt. Commit nền `cc0896ca337907dd301548fec717fc1ac7b02778`.
- US-03/04 đã có bàn giao mã riêng, lookup, cookie owner8 giờ cố định, query trạng thái hiện tại và logout. Xem [spec US-03/04](../../_bmad-output/implementation-artifacts/spec-us-03-04-truy-cap-ho-so-rieng-core-dev.md) và evidence trong [AC](../01-product/acceptance-criteria.md). Git log của nhánh xác định commit bàn giao cuối cùng; không dùng commit nền US-01/02 làm đầu nhánh mới.
- Các quyết định đã duyệt ở D-05…08 trong [decision log](decision-log.md): Next.js/TypeScript/PostgreSQL, dữ liệu giả, Campus Friendly/Bento Blue–Orange–White; tự lưu mã riêng, mất mã chưa cấp lại, mã dùng lại tới reset DB dev. Không hỏi chọn lại stack hoặc thiết kế lại các màn hình đã có.
- Việc tiếp theo theo dependency là **US-05 — hủy đăng ký**, còn draft/chưa được giao triển khai. Đọc BR-05/06/10/11, contract/version/receipt, UX xác nhận và OQ-05 trước khóa spec. US-06 (đăng nhập email + OTP, vai trò Ban tổ chức/Cộng tác viên, tạo sự kiện, tab sự kiện) đã có trên nhánh `feat/us-06-btc-access-dev`; US-07…11 tách nhánh từ đó và đọc [hướng dẫn khu BTC](btc-guide.md). Không lấy role switch/prototype làm auth. Chưa pilot/client approval/dữ liệu thật.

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
