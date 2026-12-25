---
title: Force — AI Skills Kit cho PO & Developer
status: active
scope: force-core-2026-11-27
updated: 2026-12-21
tags: [force, skills, po, developer, bmad]
---

# Bộ AI Skills Kit cho Product Owner & Developer (Dự án Force)

Tài liệu này hoàn thiện nửa còn lại của bộ **AI Skills Kit đủ 4 vai trò (PO, BA, Developer, QA)** theo mục tiêu Tuần 6 trong [kiểm toán syllabus 6 tuần](../05-execution/checklist-evidence-map.md) (mục 33), ghép cặp trực tiếp với [ai-skills-kit-ba-qa.md](ai-skills-kit-ba-qa.md). Toàn bộ quy chuẩn bên dưới **bám sát 100% skill có thật trong `.agents/skills/`** và cấu trúc mã nguồn/hạ tầng thực tế của repo Force (`docs/`, `app/`, `src/`, `db/migrations/`, `tests/`, `_bmad-output/`).

> [!NOTE]
> Theo [coding-and-testing-rules.md](coding-and-testing-rules.md), các skill `bmad-agent-po`, `bmad-ingest`, `bmad-shard-pro` **không có trong bản cài BMAD 6.12.4** của repo — tài liệu này **không bịa đặt** các tên skill đó. Với vai trò **Product Owner (PO)**, repo sử dụng `bmad-agent-pm` (John) kết hợp nhóm skill quản lý phạm vi/backlog của BMAD. Ngoài ra, `ui-ux-pro-max` được quản lý qua adapter tại `tools/skills/ui-ux-pro-max/` (nếu thư mục `.agents/skills/ui-ux-pro-max/` chưa có trên máy, chạy `python3 scripts/install-design-skill.py` trước khi tra cứu UI).

---

## 1. Bản đồ skill thật phục vụ PO & Developer

| Vai trò | Skill nền tảng có thật (`.agents/skills/` hoặc adapter `tools/skills/`) | Mục đích trong dự án Force | Ranh giới tuân thủ |
| --- | --- | --- | --- |
| **PO** | `bmad-agent-pm` (John) | Điều phối tầm nhìn sản phẩm, ưu tiên Product Backlog theo giá trị/rủi ro, tách Output vs Outcome | Không tự nhận quyền phê duyệt của client VSC; không tự đóng `OQ-01…10` khi thiếu bằng chứng |
| **PO** | `bmad-forge-idea`, `bmad-prfaq` | Phản biện ý tưởng tính năng mới trước khi đưa vào backlog (kiểm tra giả định, chi phí, non-goals) | Phân biệt rõ đề xuất nội bộ với nhu cầu VSC đã xác minh |
| **PO** | `bmad-product-brief`, `bmad-prd` | Định hình phạm vi, mục tiêu, non-goals và giả thuyết giá trị (hợp nhất về `docs/01-product/`) | Không sinh PRD/vault song song cạnh tranh với [overview.md](../01-product/overview.md) |
| **PO** | `bmad-sprint-planning`, `bmad-correct-course` | Đánh giá sẵn sàng trước triển khai, sắp thứ tự lát cắt dọc (`E-01 → E-02 → E-03`), đánh giá tác động đổi phạm vi (như `D-08`–`D-14`) | Không chia sprint thành “phân tích → code → test”; ghi quyết định thật vào [decision-log.md](../05-execution/decision-log.md) |
| **PO** | `bmad-retrospective` | Tổng kết giá trị thực tế và bài học sau chuỗi epic dựa trên diff/commit/evidence | Trung thực giữa core dev dữ liệu giả và pilot/UAT thật |
| **Developer** | `bmad-agent-architect` (Winston), `bmad-architecture` | Thiết kế và kiểm soát ranh giới tầng (`app/`, `src/contracts|domain|application|infrastructure|ui/`), quyết định `AD-1…8`, schema SQL | Không tách microservices hoặc thêm ORM/queue/cache ngoài quyết định đã chốt |
| **Developer** | `bmad-agent-dev` (Amelia), `bmad-build` | Triển khai từng lát cắt story xuyên UI → API → Application → Domain → DB → Test theo spec đã duyệt | Đọc `node_modules/next/dist/docs/` cho Next.js 16 (`AGENTS.md`); không sửa `<frozen-after-approval>` |
| **Developer** | `bmad-walkthrough`, `bmad-code-review` | Giải trình thay đổi, tự rà soát trước khi bàn giao QA và PR merge | Không khẳng định Pass khi chưa chạy lại đủ lệnh sau lần sửa cuối |
| **Developer** *(khi có câu hỏi UI cụ thể)* | `ui-ux-pro-max` *(adapter `tools/skills/ui-ux-pro-max/` + `scripts/design-search.py`)* | Tra cứu chi tiết accessibility/focus/layout còn thiếu trong tác vụ UI | Chỉ tư vấn, không vượt [design-system.md](../03-ui-ux/design-system.md), [screen-specs.md](../03-ui-ux/screen-specs.md) và `DX-01…08` |

---

## 2. Bộ Skill Kit cho Product Owner (PO) — Giá trị, Phạm vi & Cổng quyết định

### PO-01 · Ưu tiên Backlog & Kiểm soát Phạm vi (`D-xx` / Scope Guard)
- **Khi dùng:** Khi xếp thứ tự story, cân nhắc đề xuất tính năng mới (ví dụ MSSV, QR, waitlist, email vé SV), hoặc khi có yêu cầu đổi luồng như `D-12`–`D-14`.
- **Đầu vào bắt buộc:** [00-index.md](../00-index.md), [overview.md](../01-product/overview.md), [opportunity-backlog.md](../01-product/opportunity-backlog.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md), [decision-log.md](../05-execution/decision-log.md), [current-sprint-or-phase.md](../05-execution/current-sprint-or-phase.md).
- **Quy trình thực thi:**
  1. Xếp ưu tiên theo **chuỗi giá trị & dependency tối thiểu** của Force: `E-01` (`US-01 → 05`) → `E-02` (`US-06 → 09`) → `E-03` (`US-10 → 11`).
  2. Chặn phạm vi trượt: kiểm tra mọi đề xuất với mục **Non-goals** của [overview.md](../01-product/overview.md) và `DX-01…08` trong [screen-specs.md](../03-ui-ux/screen-specs.md). Nếu muốn thêm trường/luồng mới (như tạo nhiều sự kiện ở `D-14`), phải ghi rõ **mã quyết định mới (`D-xx`), người quyết định, ngày thật, phạm vi áp dụng (`fixture` / `core dev` / `pilot`) và file bị ảnh hưởng**.
  3. Giữ rõ ranh giới `OQ-01…10`: không đóng `OQ` bằng giả định nội bộ; không dùng nhãn vai trò cũ (như `TV01` trong archive) làm bằng chứng client VSC đã duyệt.
  4. Tách **Output vs Outcome** theo [product-value-assessment-draft.md](../05-execution/product-value-assessment.md): hoàn thành `US-01…11` và pass test là **Output phần mềm dev**, chưa phải KPI cải thiện thời gian/no-show hay kết quả UAT.
- **Prompt chuẩn tái sử dụng:**
  ```text
  Đóng vai Product Owner (dùng bmad-agent-pm và bmad-correct-course / bmad-sprint-planning) cho dự án Force (force-core-2026-11-27).
  Đọc docs/00-index.md, overview.md, acceptance-criteria.md, opportunity-backlog.md và decision-log.md.
  Yêu cầu đánh giá: [mô tả tính năng / thay đổi / story cần ưu tiên].
  Bắt buộc trả về:
  1. Giá trị với Persona A (BTC) / Persona B (SV) và vị trí trong dependency E-01 → E-02 → E-03.
  2. Phạm vi: fixture / core dev dữ liệu giả / pilot dữ liệu thật; kiểm tra có chạm Non-goals hay DX-01..08 không.
  3. OQ nào đang mở và bằng chứng tối thiểu cần có trước khi mở pilot (không tự đóng OQ).
  4. Bản nháp mục quyết định D-xx (ngày thật, người quyết định, phương án bỏ/để sau, file chịu ảnh hưởng).
  5. Tiêu chí nghiệm thu phân biệt Output (test/demo) vs Outcome (baseline/UAT ngoài repo).
  ```

### PO-02 · Kiểm soát Sẵn sàng Phát hành / Pilot (`Go / No-Go Gate`)
- **Checklist PO trước khi báo cáo hoặc chuyển pha:**
  - [ ] Đã phân tách rõ dữ liệu seed (`npm run db:demo`) với dữ liệu thật?
  - [ ] Các mục ngoài repo (`OQ-01…10`, UAT thật, baseline KPI, hosting/deploy công khai, slide thuyết trình) được báo cáo trung thực thay vì đánh dấu Đạt?
  - [ ] Mọi thay đổi phạm vi đã được ghi trong [decision-log.md](../05-execution/decision-log.md) trước khi giao `bmad-build`?
  - [ ] Đã cập nhật [product-value-assessment-draft.md](../05-execution/product-value-assessment.md) mà không bịa con số (`< 3s`, `> 60%`, `50% no-show`)?

---

## 3. Bộ Skill Kit cho Developer — Triển khai Lát cắt Dọc & Guardrail Kỹ thuật Force

### DEV-01 · Quy chuẩn Kiến trúc, Stack & Tầng Mã Nguồn (Bám sát Repo Thực Tế)
Mọi agent/developer làm việc trên repo Force tuân thủ đúng các thông số và ranh giới đã pin trong [package.json](../../package.json), [README.md](../../README.md) và [module-boundaries.md](../02-architecture/module-boundaries.md):

- **Stack đã pin cho core dev (`D-05`, `D-07`):** Node `24.23.0`, npm `10.8.2`, Next.js **`16.4.6`** App Router, React `19.3.1`, TypeScript `5.9.3`, `pg` `8.23.1`, PostgreSQL `16.16`, Mailpit `v1.21` (SMTP dev cho OTP BTC), Vitest `4.0.14`, Playwright `1.65.1`, ESLint `10.16.0`.
- **Quy tắc Next.js 16 bắt buộc ([AGENTS.md](../../AGENTS.md)):** Trước khi viết/sửa code route, cache, cookie hoặc server/client component, tra cứu hướng dẫn thật tại `node_modules/next/dist/docs/` vì Next.js 16 có breaking changes so với kiến thức cũ.
- **Bản đồ sở hữu thư mục thực tế (một ứng dụng phân lớp, không tự thêm tầng/dịch vụ):**
  - `app/`: Route/trang/HTTP handler (`app/events/[eventCode]/{,register,lookup,registration}`, `app/btc/{,login,users,events/new,events/[eventCode]}`, `app/api/events/[eventCode]`, `app/api/btc/{events,login-code,session,users}`). Chỉ parse input và chuyển tới use case; **cấm ghi DB trực tiếp hoặc tự định nghĩa quyền**.
  - `src/contracts/`: DTO/enum/lỗi dùng chung (`registration.ts`, `owner-access.ts`, `btc-access.ts`, `export.ts`). Cấm kéo framework/DB vào đây; cấm lộ `accessSecret`, `access_secret_hash`, `token_hash`.
  - `src/domain/`: Chuẩn hóa, BR-01…14, state machine, tính toán (`registration.ts`, `owner-access.ts`, `btc-access.ts`, `summary.ts`, `export.ts`). **Thuần TypeScript**, cấm import Next.js/cookie/`pg`.
  - `src/application/`: Use case, transaction boundary, kiểm tra quyền và cổng (`registrations.ts`, `owner-access.ts`, `btc-access.ts`, `export.ts`).
  - `src/infrastructure/`: Triển khai PostgreSQL/auth/mail/HTTP (`postgres.ts`, `btc-guard.ts`, `btc-access.ts`, `owner-access.ts`, `export.ts`, `http.ts`, `mailer.ts`, `create-limiter.ts`).
  - `src/ui/`: Component giao diện (`SiteFrame.tsx`, `EventPanel.tsx`, `RegistrationForm.tsx`, `OwnRegistration.tsx`, `OwnerAccessForm.tsx`, `OwnerHandoff.tsx`, `BtcLoginForm.tsx`, `BtcSession.tsx`, `BtcCreateEvent.tsx`, `BtcUsers.tsx`, `BtcEvent.tsx`, `BtcReport.tsx`, `ReportExportPanel.tsx`, ...).
  - `db/migrations/`: 7 migration tuần tự hiện có (`001_event.sql` → `007_undo_check_in.sql`). Không sửa migration đã merge; migration mới phải idempotent, phân quyền cột tối thiểu cho role `force_app`.
  - `tests/`: `unit/` (7 file), `integration/` (8 file), `e2e/` (8 file).

### DEV-02 · 6 Guardrail Kỹ thuật Thực chiến của Force (Rút từ PR `#44`, `#57`–`#64` & `1543f59`)
1. **Guard quyền server-side (`authorizeBtcRequest`):** Mọi API/route BTC phải gọi guard tại server **trước khi đọc/ghi/preview/export**; sai sự kiện hoặc thiếu sự kiện trả **cùng một lỗi `403 FORBIDDEN`** để không rò tên sự kiện hay PII.
2. **Giao dịch nguyên tử & chống cạnh tranh (`FOR UPDATE` + `requestKey`):** Mọi mutation (`US-02`, `US-05`, `US-08`, `US-09`) ghi `registrations` + `audit_entries` + `command_receipts` trong cùng transaction; khóa dòng bằng `FOR UPDATE` để hai máy cùng check-in hoặc hủy đua check-in chỉ 1 thắng (`200`), bên kia nhận `409 STATE_CONFLICT`. Replay cùng `requestKey` trả đúng receipt gốc.
3. **Bẫy hồi quy khi thêm cột migration mới:** Khi thêm cột mới vào bảng đã có (ví dụ `007_undo_check_in.sql`), kiểm tra lại các test so khớp `row_to_json(...)` (như bài học `tests/integration/btc-check-in.test.ts:550`) và đảm bảo fixture phụ (như `force-other`) đủ cờ nghiệp vụ (`accepting_registrations = true`).
4. **Bảo toàn hành vi AC đã merge trên UI chung (`src/ui/BtcEvent.tsx`):** Khi sửa màn hình dùng chung S06 cho story mới (`US-09` trên nền `US-08`), giữ nguyên các phần tử/thông điệp AC trước đó (bài học `1543f59`: khôi phục nút disabled `"Xác nhận check-in"` & thông báo `"không cộng lặp"` cho `AC-08.2`).
5. **Cô lập DB `_test`, rate limiter & rebuild `.next`:**
   - Integration/E2E chỉ chạy trên DB kết thúc bằng `_test` (`TEST_DATABASE=true`, cổng `55433`), **cấm trỏ `force_dev` (`55432`)**. Luôn chạy `npm run test:integration` (đã có `--env-file=.env.test`).
   - E2E chạy sau login OTP nên seed session trực tiếp vào `btc_sessions` trên DB `_test` để tránh chạm ngưỡng 30 lượt/phút của `btcLimiter` (`src/infrastructure/create-limiter.ts`).
   - **Bắt buộc chạy `npm run build` ngay trước `npm run test:e2e`** sau mọi thay đổi code để Playwright không kiểm thử bản `.next` cũ.
6. **Không sửa ngoài làn (lane) & giữ sạch `_bmad-output/`:** Không sửa code story khác ngoài phạm vi được giao; không sửa phần `<frozen-after-approval>` trong `_bmad-output/implementation-artifacts/spec-*.md`; không sửa tay generated skill trong `.agents/` hoặc `_bmad/render/`; không tự ý đưa thay đổi `.obsidian/` vào commit code.

### DEV-03 · Prompt Chuẩn Tái sử dụng cho Developer (`bmad-build`)
```text
Dùng bmad-agent-dev và bmad-build triển khai [US-ID / tên] thuộc force-core-2026-11-27 (chỉ core dev dữ liệu giả).
Đọc AGENTS.md, node_modules/next/dist/docs/ (nếu chạm Next.js 16), docs/00-index.md,
spec tại _bmad-output/implementation-artifacts/[spec-file].md (không sửa <frozen-after-approval>),
contract tại docs/02-architecture/data-and-api-contracts.md và ranh giới tại docs/02-architecture/module-boundaries.md.
Guardrail bắt buộc:
- Giữ đúng tầng app/ -> src/application -> src/domain; DTO/lỗi tại src/contracts; DB/guard tại src/infrastructure.
- Đối chiếu DX-01..08 tại screen-specs.md trước kế thừa HTML; không tự thêm MSSV, QR, waitlist, email vé SV hay offline queue.
- Bảo vệ server bằng authorizeBtcRequest (401/403 đồng nhất), transaction FOR UPDATE + requestKey/audit/receipt cùng commit.
- Nếu thêm migration SQL, giữ idempotent, quyền cột tối thiểu cho force_app, và rà ảnh hưởng tới row_to_json/fixture test cũ.
- Sau khi code xong, chạy tuần tự:
  npm run lint; npm run typecheck; npm test; npm run test:integration; npm run build; npm run test:e2e
  (nếu đổi tài liệu chạy thêm: python3 scripts/check-doc-links.py; git diff --check).
- Báo đúng số ca pass/fail thực tế sau lần sửa cuối; không khẳng định xong khi thiếu bằng chứng.
```

---

## 4. Hợp nhất trọn bộ AI Skills Kit 4/4 vai trò (Syllabus mục 33)

| Vai trò | Tài liệu sở hữu | Trạng thái |
| --- | --- | --- |
| **Product Owner (PO)** | Tài liệu này (mục 1–2) | **Đạt** (bám sát `bmad-agent-pm` + workflow Force, không bịa `bmad-agent-po`) |
| **Business Analyst (BA)** | [ai-skills-kit-ba-qa.md](ai-skills-kit-ba-qa.md) (mục 1–2) | **Đạt** |
| **Developer** | Tài liệu này (mục 1, 3) | **Đạt** (bám sát `app/`, `src/`, `db/migrations/`, `tests/`, `package.json`, `AGENTS.md`) |
| **Quality Assurance (QA)** | [ai-skills-kit-ba-qa.md](ai-skills-kit-ba-qa.md) (mục 1, 3) | **Đạt** |

Liên kết kiểm toán: [checklist-evidence-map.md](../05-execution/checklist-evidence-map.md) (hạng mục 33) và quy tắc phối hợp chung tại [coding-and-testing-rules.md](coding-and-testing-rules.md).

## Cập nhật Guardrail EMS 3 Actor & Cloud (`2026-12-25`)

- **PO (Product Owner):** Duy trì ranh giới minh bạch giữa **Product Output** (đã build & chạy live trên `https://force-delta.vercel.app`) và **Product Outcome** (giá trị thực tế chờ pilot VSC, `OQ-01…10`).
- **Developer:** Với migrations `009`…`015`, giữ idempotent, kiểm tra `file_data bytea` cho môi trường serverless (`MATERIALS_STORAGE_MODE=db`), sửa `command_receipts` hỗ trợ đồng thời `access_secret_hash` và `principal_id bigint`, luôn chạy `DATABASE_SSL=true` trên Vercel thay vì `?sslmode=require`, và ưu tiên `window.location.origin` cho QR đăng ký khi tên miền riêng đang chờ PSL.
