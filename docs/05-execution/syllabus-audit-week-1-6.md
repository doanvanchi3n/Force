---
title: Force — Kiểm toán đối chiếu Syllabus 6 tuần & Tổng hợp kết quả (Tuần 1–6)
status: active
scope: force-core-2026-11-27
updated: 2026-12-18
tags: [force, audit, syllabus, ba, qa]
---

# Kiểm toán đối chiếu Syllabus 6 tuần & Kết quả thực tế dự án Force

Tài liệu này được lập ở vai trò **Auditor & BA/QA Lead** trên nền nhánh `origin/main` (`c8be2ce`, sau PR `#64`), đối chiếu toàn bộ kho tri thức `docs/`, mã nguồn `app/` · `src/` · `db/` · `tests/`, hồ sơ triển khai `_bmad-output/`, kho lưu trữ `docs/_archive/`, và lịch sử Git với [VKU Agile Project Management syllabus](../../VKU%20Agile%20Project%20Management%20syllabus.md) (6 tuần, 36 mục checklist), bao gồm `US-07` và hai luồng mở `#65` (Verify & Release), `#66` (Validate & Showcase).

> [!IMPORTANT]
> **Ranh giới áp dụng:** Toàn bộ kết quả phần mềm hiện tại thuộc phạm vi **core dev với dữ liệu hư cấu** (`force-core-2026-11-27`), **không phải pilot dữ liệu thật**. Các câu hỏi mở `OQ-01…10` vẫn giữ nguyên trạng thái mở; chưa có xác nhận hợp tác hoặc nghiệm thu từ client tiềm năng VSC.

---

## 1. Bảng đối chiếu chi tiết 6 tuần — 36 mục Syllabus

Quy ước trạng thái trước thời điểm bổ sung tài liệu trên nhánh `docs/syllabus-alignment-ba-qa`:
- **Đạt:** Có hiện vật đầy đủ, truy vết được trong repo ở trạng thái hợp lệ cho phạm vi học phần / core dev.
- **Thiếu:** Chưa có tài liệu/hiện vật tương ứng trong repo (các mục nháp được bổ sung trong nhánh này được ghi chú rõ).
- **Lệch:** Đã có hiện vật nhưng nội dung tụt sau code, mâu thuẫn với trạng thái thực tế hoặc chưa đạt kiểm chứng sạch trên `main` (`c8be2ce`).
- **Thiếu nguồn ngoài repo:** Đòi hỏi hành động/xác nhận bên ngoài repo (client, giảng viên, deploy công khai, slide thuyết trình, GitHub Board).

| Tuần | Hạng mục (36 mục) | Trạng thái (tại `c8be2ce`) | Bằng chứng hoặc lỗ hổng cụ thể |
| --- | --- | --- | --- |
| **Tuần 1** | 1. Opportunity Backlog (ít nhất 3 bài toán ứng viên) | **Lệch** | Archive `docs/discovery/results/Week-1/TV01.md` đề xuất 1 đề tài VSC; `TV07.md` và `TV10.md` nêu ý tưởng ban đầu, nhưng 7/10 bài TV tuần 1 chỉ là template khung; không có tệp Opportunity Backlog liệt kê ≥ 3 bài toán ứng viên để chọn lọc. |
| **Tuần 1** | 2. Problem Statement | **Đạt** (nháp nội bộ) | Archive `docs/discovery/results/Week-2/TV07.md` (263 dòng) và `_bmad-output/.../05-problem-statement.md`, tổng hợp thành `P-01…P-04` trong [overview.md](../01-product/overview.md) và [evidence-and-traceability.md](../01-product/evidence-and-traceability.md). |
| **Tuần 1** | 3. Target User / Persona | **Đạt** (chưa xác minh VSC) | Archive `docs/discovery/results/Week-2/TV06.md` và `04-user-persona.md` → Persona A (Minh, BTC) và Persona B (Lan, sinh viên) tại [overview.md](../01-product/overview.md) & [user-flows-and-screens.md](../01-product/user-flows-and-screens.md). |
| **Tuần 1** | 4. Evidence of problem validation | **Lệch** | Có khảo sát BTC (`TV04.md`, n=8/10) và SV (`TV05.md`, n=6/7), nhưng `evidence_status: imported-unverified`: chưa chứng minh người trả lời thuộc VSC, thiếu bảng đáp án thô từng người trong repo, Q7 là câu hỏi giả định bị diễn giải lệch thành no-show ở tài liệu cũ. |
| **Tuần 1** | 5. Business Goal & Expected Outcome | **Lệch** | [overview.md](../01-product/overview.md) có giả thuyết giá trị và cách đo, nhưng chưa có baseline thực tế để cam kết KPI (`>60%`, `3/5 giây` trong tài liệu tuần 1–2 là suy đoán chưa chứng minh). |
| **Tuần 1** | 6. Initial Product Opportunity Canvas | **Lệch** | Archive `docs/discovery/results/Week-2/TV08.md` có phân tích nhưng ô Canvas/frame còn trống (đã ghi chú tại [evidence-and-traceability.md](../01-product/evidence-and-traceability.md)); bản Miro nằm ngoài repo. |
| **Tuần 2** | 7. Product Vision | **Đạt** | Có tầm nhìn và mục tiêu sản phẩm tại [overview.md](../01-product/overview.md) và PRD lưu trong archive (`prd.md`). |
| **Tuần 2** | 8. Value Proposition | **Đạt** (giả thuyết) | Có giả thuyết giá trị và bảng so sánh đối chứng trong [overview.md](../01-product/overview.md) (chưa có xác nhận client). |
| **Tuần 2** | 9. PRD | **Đạt** | PRD hợp nhất từ `_bmad-output/planning-artifacts/prds/prd-Chuyende3-2026-11-27/prd.md` vào [overview.md](../01-product/overview.md) và [acceptance-criteria.md](../01-product/acceptance-criteria.md) (`approval: pending`). |
| **Tuần 2** | 10. User Journey Map | **Đạt** | `TV09.md` (5 giai đoạn) và bản research 16/11 (6 giai đoạn) hợp nhất thành `UJ-01…UJ-04` trong [user-flows-and-screens.md](../01-product/user-flows-and-screens.md). |
| **Tuần 2** | 11. Product Backlog | **Đạt** | 3 epic, 11 story, 12 FR, 6 NFR, 14 BR tại [acceptance-criteria.md](../01-product/acceptance-criteria.md) và [tasks-checklist.md](tasks-checklist.md). GitHub Board ngoài repo cần đồng bộ thủ công. |
| **Tuần 2** | 12. User Stories and Acceptance Criteria | **Đạt** | 11 US, 36 AC, 14 BR giữ nguyên namespace `force-core-2026-11-27` tại [acceptance-criteria.md](../01-product/acceptance-criteria.md). |
| **Tuần 2** | 13. UI/UX Prototype | **Đạt** (còn `DX-01…08`) | [design-system.md](../03-ui-ux/design-system.md), [screen-specs.md](../03-ui-ux/screen-specs.md) và 7 tệp HTML tại `docs/03-ui-ux/prototypes/`. Các sai khác `DX-01…08` đã được cô lập, không kế thừa vào core dev. |
| **Tuần 2** | 14. Solution Architecture and Database Design | **Đạt** | [tech-stack-and-adr.md](../02-architecture/tech-stack-and-adr.md) (`AD-1…8`), [module-boundaries.md](../02-architecture/module-boundaries.md), [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md) và 7 migration SQL `db/migrations/001…007`. |
| **Tuần 3** | 15. Development environment | **Đạt** | `.nvmrc`, `package.json`, `package-lock.json`, `compose.yaml` (Postgres 16.16 + Mailpit v1.21), `.env.example`, `.env.test.example`, [README.md](../../README.md). |
| **Tuần 3** | 16. Repository and project structure | **Đạt** | Phân tầng rõ `app/`, `src/{contracts,domain,application,infrastructure,ui}/`, `db/`, `scripts/`, `tests/{unit,integration,e2e}/` theo [module-boundaries.md](../02-architecture/module-boundaries.md). |
| **Tuần 3** | 17. Database and API foundation | **Đạt** | `001_event.sql`…`007_undo_check_in.sql`, `scripts/migrate.mjs` phân quyền tối thiểu `force_app`, `src/infrastructure/http.ts`, `postgres.ts`, `btc-guard.ts`. |
| **Tuần 3** | 18. Initial working application | **Đạt** | Core dev US-01…04 hợp nhất ở PR `#44` (`6435ae9`), phát triển tiếp liên tục tới US-11 ở PR `#64` (`c8be2ce`). |
| **Tuần 3** | 19. Pull Requests and code review records | **Đạt** | Git log có PR `#24`–`#42` (tài liệu & review tuần 3, gồm `89b7ca3`, `452fea1`), `#44`, `#57`–`#64` (`5f03d3a`, `c8be2ce`), cùng Review Triage Log trong `_bmad-output/implementation-artifacts/spec-us-01-02*` và `spec-us-03-04*`. |
| **Tuần 4** | 20. Core MVP features | **Đạt** (dữ liệu giả) | Đủ 11/11 US trên `main` (`c8be2ce`), kèm tạo sự kiện & quản lý user BTC (D-12/D-14). Còn lỗi hồi quy nút check-in trên S06 sau US-09 (được vá trên nhánh này). |
| **Tuần 4** | 21. Integrated frontend and backend | **Lệch nhẹ** | Tích hợp end-to-end hoạt động từ S01→S07, trừ hồi quy `src/ui/BtcEvent.tsx:682-700` làm mất nút disabled `"Xác nhận check-in"` và thông báo `"không cộng lặp"` khi hồ sơ đã `checked` (ảnh hưởng `AC-08.2` & `btc-check-in.spec.ts:123`). |
| **Tuần 4** | 22. Test Cases and Test Data | **Lệch nhẹ** | Đủ 7 file unit, 8 file integration, 7 file E2E, `db/fixtures/event.sql`, `scripts/demo-seed.mjs`. Thiếu E2E riêng cho `US-10` (S07 summary), thiếu bảng traceability AC-to-test tập trung, và `btc-registrations.spec.ts`/`btc-export.spec.ts` dùng OTP login dễ chạm `btcLimiter` khi chạy nối tiếp. |
| **Tuần 4** | 23. Unit and Integration Test Results | **Lệch** | Unit `120/120` pass; nhưng trên `main` `c8be2ce`, integration từng fail `85/86` ở `tests/integration/btc-check-in.test.ts:550` (do `007_undo_check_in.sql` thêm 2 cột vào `audit_entries`) và E2E fail `57/60` (`btc-check-in.spec.ts:123` + `btc-registrations.spec.ts:69`), theo ghi nhận ở `spec-us-11` dòng 233–235. |
| **Tuần 4** | 24. Updated technical documentation | **Lệch** | Tài liệu trong `docs/` tụt sau `c8be2ce`: [README.md](../../README.md) vẫn ghi US-01…04; [current-sprint-or-phase.md](current-sprint-or-phase.md) dừng ở 11/12 (US-08 chưa merge); [acceptance-criteria.md](../01-product/acceptance-criteria.md) thiếu evidence US-10/US-11 và US-09 còn ghi chưa chạy integration/E2E; [screen-specs.md](../03-ui-ux/screen-specs.md) vẫn ghi `"Báo cáo (Sắp có)"`. |
| **Tuần 5** (`#65`) | 25. Test Execution Report | **Thiếu** | Kết quả test mới nằm rải rác trong `spec-us-*.md` và `acceptance-criteria.md`; thiếu báo cáo tổng hợp thực thi & hồi quy toàn bộ `US-01…11`. *(Bổ sung bản nháp tại [release-notes-draft.md](release-notes-draft.md) & [ac-to-test-traceability.md](ac-to-test-traceability.md))*. |
| **Tuần 5** (`#65`) | 26. Defect Log | **Thiếu** | Chưa có Defect Log tập trung cho toàn dự án; mới có Review Triage Log của US-01/02/03/04 và ghi chú lỗi ở US-11. *(Bổ sung mục Defect Log thực tế trong [release-notes-draft.md](release-notes-draft.md))*. |
| **Tuần 5** (`#65`) | 27. UAT Results | **Thiếu nguồn ngoài repo** | Chưa có UAT thật với VSC hoặc giảng viên; `OQ-01…10` vẫn mở; chưa có biên bản xác nhận nghiệm thu từ người dùng ngoài nhóm. |
| **Tuần 5** (`#65`) | 28. Deployed MVP | **Thiếu nguồn ngoài repo** | App chỉ mới chạy cục bộ `127.0.0.1:3000` qua Compose; chưa có URL triển khai môi trường staging/production hay kế hoạch hosting (`OQ-02`, `OQ-10` mở). |
| **Tuần 5** (`#65`) | 29. Release Notes | **Thiếu** | Chưa có Release Notes tổng hợp cho core dev `US-01…11`. *(Bổ sung bản nháp tại [release-notes-draft.md](release-notes-draft.md))*. |
| **Tuần 5** (`#65`) | 30. Product Usage Guide | **Thiếu** | Chỉ có [btc-guide.md](btc-guide.md) cho developer và [README.md](../../README.md) cho setup; thiếu hướng dẫn sử dụng theo luồng người tham dự & BTC. *(Bổ sung bản nháp tại [product-usage-guide-draft.md](product-usage-guide-draft.md))*. |
| **Tuần 6** (`#66`) | 31. Final Working Product | **Lệch** | Toàn bộ 11 US đã vào `main` (`c8be2ce`), nhưng còn 2 lỗi hồi quy suite trên `main` (đã xác định và vá trên nhánh này, cần chạy lại full suite trên máy có Docker Postgres `_test` để xác nhận pass 100%). |
| **Tuần 6** (`#66`) | 32. Complete SDLC Artifact Repository | **Lệch nhẹ → Đạt sau bổ sung** | Có đầy đủ `docs/` + `docs/_archive/` có SHA-256 + `_bmad-output/`, nhưng thiếu các artifact của Tuần 5–6 trước nhánh này. |
| **Tuần 6** (`#66`) | 33. AI Skills Kit | **Thiếu** | Repo có cấu hình `.agents/skills/` (BMAD 29 skill + UI UX Pro Max + `superpowers-review` cục bộ), nhưng `.agents/` bị `.gitignore` và chưa có bộ AI Skills Kit chính thức cho 4 vai trò (đặc biệt BA & QA theo chuẩn môn học). *(Bổ sung cho BA & QA tại [ai-skills-kit-ba-qa.md](../04-engineering-rules/ai-skills-kit-ba-qa.md))*. |
| **Tuần 6** (`#66`) | 34. Product Value Assessment | **Thiếu** | Chưa có báo cáo đối chiếu giá trị đạt được so với mục tiêu ban đầu (`overview.md`). *(Bổ sung bản nháp trung thực tại [product-value-assessment-draft.md](product-value-assessment-draft.md))*. |
| **Tuần 6** (`#66`) | 35. Final Presentation | **Thiếu nguồn ngoài repo** | Chưa có slide thuyết trình / video demo trong repo. *(Bổ sung kịch bản demo cuối kỳ tại [final-demo-script.md](final-demo-script.md); slide/deck là output ngoài repo)*. |
| **Tuần 6** (`#66`) | 36. Team Retrospective | **Thiếu** | Chưa có tài liệu retrospective tổng kết nhóm sau chuỗi epic `E-01…E-03`. *(Bổ sung tại [epic-1-3-retrospective.md](../../_bmad-output/implementation-artifacts/epic-1-3-retrospective.md))*. |

---

## 2. Báo cáo tổng hợp kết quả thực tế theo từng tuần (Tuần 1–6)

### Tuần 1 — Discover & Validate
- **Đã làm được:**
  - Khởi tạo kho tri thức Obsidian + GitHub Issues/Board (`64474d9`, `e4f5963`, `391948f`).
  - TV01 lập báo cáo tìm hiểu client sơ bộ từ nguồn công khai VKU/VSC (`7e5c56f`, `docs/discovery/results/Week-1/TV01.md` trong archive); TV07 và TV10 có đề xuất ban đầu.
- **Điểm còn lệch:**
  - 7/10 báo cáo thành viên tuần 1 trong archive (`TV02`, `TV03`, `TV04`, `TV05`, `TV06`, `TV08`, `TV09`) chỉ dừng ở khung template (~38–56 dòng).
  - Thiếu Opportunity Backlog ≥ 3 bài toán ứng viên độc lập; VSC chỉ là **client tiềm năng** từ tài liệu công khai 2023, chưa có tiếp xúc/xác nhận trực tiếp.

### Tuần 2 — Define & Design
- **Đã làm được:**
  - Nhóm thống nhất chọn đề tài của TV01 ngày 10/11 (`D-01`) và chia 8 đầu việc theo template (`a152b36`, Board tuần 2 `#13`–`#22`, PR `#24`–`#33`).
  - Các commit nổi bật: `89b7ca3` (TV02 bổ sung nghiên cứu đối thủ Forms+Sheets, Luma, Eventbrite), `476a701` (TV04 khảo sát BTC n=8/10), `c24c7c1` (TV05 khảo sát SV n=6/7), `72b33fb` (TV03 stakeholder mapping), `1064729` (TV06 persona), `db9cd3a` (TV07 problem statement), `6ebc74c` (TV08 problem canvas), `9346a03` (TV09 customer journey), `8e91737` (TV10 assumption validation).
  - Xuất bản bộ BMAD planning đầu tiên: research digest 16/11, UX Design (`DESIGN.md`, `EXPERIENCE.md`, prototype HTML Campus Friendly + Bento Blue/Orange/White ngày 18/11 — `D-02`), và PRD/BR/11 US/36 AC/Architecture ngày 27/11 (`D-03`, commit `b1b9338`, `7c9723d`).
- **Điểm còn lệch:**
  - Khảo sát TV04/TV05 thiếu bảng đáp án gốc từng người trong repo và chưa xác minh thuộc VSC; TV08 còn trống ô Canvas; các con số suy đoán như `>60%`, `50% no-show`, `<3 giây` không được phép kế thừa thành cam kết KPI.
  - Prototype HTML chứa 8 sai khác `DX-01…08` so với core (`MSSV`, `CAPACITY=6/waitlist`, `lookup` công khai không bảo mật, `CSV 7 cột`, `pseudo-QR`).

### Tuần 3 — Develop I
- **Đã làm được:**
  - Rà soát chéo tuần 3 (PR `#34`, `#36`, `#38`–`#42`, gồm `452fea1` tinh chỉnh prototype UX/research và báo cáo review tuần 3 của TV02, TV03, TV04, TV05, TV08, TV09, TV10).
  - Ngày 01/12/2026: Tinh gọn kho tri thức từ 106 tệp Markdown xuống 15 tệp chuẩn trong `docs/` (`D-04`, commit `0947989`), lưu snapshot nén có SHA-256 tại `docs/_archive/`.
  - Chốt stack Next.js + TypeScript + PostgreSQL cho core dev dữ liệu giả (`D-05`, `D-06`), bootstrap ứng dụng hoàn chỉnh (`.nvmrc`, `compose.yaml`, `001..003` migrations) và hoàn tất `US-01…04` qua review 3 lớp + kiểm chứng độc lập (PR `#44` `6435ae9`, commits `cc0896c`, `2211297`).
- **Điểm còn lệch:**
  - Các báo cáo review tuần 3 (`452fea1`, `9ad899d`) từng đề xuất thêm MSSV/waitlist/QR/độ trễ giả — những yêu cầu này không được duyệt vào core và được cô lập trong `DX-01…08` để tránh lệch phạm vi.

### Tuần 4 — Develop II
- **Đã làm được:**
  - Triển khai và merge toàn bộ phần core dev còn lại từ `US-05` đến `US-11` trên dữ liệu giả:
    - `US-05` Hủy đăng ký: PR `#57` (`e9e1bcd`, `64650d7`, migration `004_cancel.sql`).
    - Khóa contract / lane (`CORE-T02`): PR `#58` (`5d27e69`, `74cde4b`).
    - `US-06` Không gian BTC & OTP Mailpit + Tạo sự kiện + Quản lý người dùng (`D-09…14`): PR `#59` (`c5dc5da`, migration `005_btc_access.sql`).
    - `US-07` Tìm, lọc & mở chi tiết giữ bộ lọc URL: PR `#60` (`1920a27`, commit `5f03d3a`).
    - `US-08` Check-in một lần nguyên tử & chống race: PR `#61` (`41f4ada`, `c132e7e`, migration `006_check_in.sql`).
    - `US-09` Hoàn tác check-in có lý do & audit version: PR `#62` (`3b0ca7b`, `0c5137e`, migration `007_undo_check_in.sql`).
    - `US-10` Đối chiếu số liệu `BR-12` trên S07: PR `#63` (`908a6bd`, `95d69db`).
    - `US-11` Xem trước & xuất CSV bất biến 4 cột chống formula injection: PR `#64` (`c8be2ce`, `713aef0`..`b82a878`).
- **Điểm còn lệch:**
  - **Hồi quy trên `main` (`c8be2ce`):**
    1. `src/ui/BtcEvent.tsx:682-700` (từ PR `#62` US-09) ghi đè khối `checked`, làm mất nút disabled `"Xác nhận check-in"` & text `"không cộng lặp"` (`AC-08.2`), khiến `btc-check-in.spec.ts:123` fail trên `main`.
    2. `tests/integration/btc-check-in.test.ts:550` so `row_to_json(audit_entries)` sau khi chạy `007_undo_check_in.sql`, fail `85/86` trên `main`.
    3. `tests/e2e/btc-registrations.spec.ts:69` & `btc-export.spec.ts` đăng nhập OTP qua HTTP nên có thể đụng ngưỡng 30/phút của `btcLimiter` khi chạy nối tiếp nhiều suite (`57/60` theo log `spec-us-11`).
    4. Thiếu suite E2E riêng cho `US-10` (S07 summary).
  - **Tài liệu kỹ thuật `docs/` tụt hậu** so với các PR `#59`–`#64`.

### Tuần 5 — Verify & Release (`#65`)
- **Đã làm được tại `c8be2ce`:**
  - Mỗi story `US-01…11` có phần verification riêng trong `_bmad-output/implementation-artifacts/spec-*.md` và kiểm tra tự động qua Vitest + Playwright.
  - Đã có script DB setup/migrate/seed/demo (`README.md`, `compose.yaml`).
- **Điểm thiếu/lệch:**
  - Chưa có Test Execution Report & Defect Log tổng hợp, Release Notes, Product Usage Guide.
  - **Chưa có UAT thật** từ VSC / giảng viên và **chưa có bản Deploy MVP công khai** (`OQ-01…10` đều mở; app mới chạy loopback `127.0.0.1:3000`).

### Tuần 6 — Validate & Showcase (`#66`)
- **Đã làm được tại `c8be2ce`:**
  - Kho tài liệu và mã nguồn lưu vết chặt chẽ (`docs/`, `_archive/` có SHA-256, `_bmad-output/`).
  - Đội ngũ có dùng hệ thống `.agents/skills/` (`bmad-*`, `ui-ux-pro-max`, `superpowers-review`) trong quá trình phát triển.
- **Điểm thiếu/lệch:**
  - Trước nhánh `docs/syllabus-alignment-ba-qa`, kho thiếu tài liệu AI Skills Kit theo vai trò, thiếu Product Value Assessment, thiếu Team Retrospective, và thiếu Final Presentation / Demo Script.

---

## 3. Danh sách Output nằm ngoài repo cần bổ sung trước ngày báo cáo

Các hạng mục dưới đây **không thể tự tạo hoặc tự xác nhận chỉ bằng thao tác trong mã nguồn** và cần nhóm hoàn thiện trước ngày bảo vệ/báo cáo:

1. **Chạy lại trọn bộ kiểm thử trên môi trường có Docker + PostgreSQL 16 (`_test`):**
   - Máy hiện tại không có `docker compose` / PostgreSQL chạy sẵn, nên cần chạy lại trên máy có Docker:
     `docker compose up -d --wait db db-test mail` → `npm run db:test:setup` → `npm run lint` → `npm run typecheck` → `npm test` → `npm run test:integration` → `npm run build` → `npm run test:e2e`.
   - Ghi nhận kết quả thực tế (đặc biệt xác nhận 2 lỗi hồi quy ở `btc-check-in` + `btc-summary.spec.ts` mới đều xanh 100%).
2. **Merge PR / Đồng bộ nhánh và GitHub Board:**
   - Merge nhánh sửa lỗi + tài liệu `docs/syllabus-alignment-ba-qa` vào `main`.
   - Cập nhật trạng thái Issue/PR (`#65`, `#66`, và các Issue story) trên GitHub Project Board (Markdown trong repo không tự đồng bộ Board).
3. **Deployed MVP (hoặc xác nhận demo local với giảng viên):**
   - Nếu rubric yêu cầu URL chạy công khai: chuẩn bị môi trường staging/hosting tách biệt (không dùng credential mẫu `.env.example`, cấu hình `APP_ORIGIN` HTTPS và SMTP thật/sandbox), hoặc xác nhận với giảng viên về hình thức demo loopback + Docker Compose + Mailpit.
4. **UAT / Phản hồi người dùng hoặc client:**
   - Tổ chức buổi chạy thử có ghi chép (ai thử, tác vụ nào, kết quả thực tế, phản hồi) với đại diện CLB / sinh viên thử nghiệm hoặc giảng viên hướng dẫn; không gọi dữ liệu seed `npm run db:demo` là pilot thật.
5. **Final Presentation (Slide deck & Video dự phòng):**
   - Biên soạn slide báo cáo cuối kỳ (nối từ [final-demo-script.md](final-demo-script.md) và [product-value-assessment-draft.md](product-value-assessment-draft.md)) và quay 1 video backup phòng sự cố mạng/Docker khi trình bày.
6. **AI Skills Kit cho PO & Developer (nếu chia tách theo `#66`):**
   - Tài liệu [ai-skills-kit-ba-qa.md](../04-engineering-rules/ai-skills-kit-ba-qa.md) đã phủ đầy đủ phần **BA & QA**; phần **PO & Developer** (nếu người phụ trách `#66` tách riêng) cần đối chiếu và ghép chung thành bộ 4 vai trò hoàn chỉnh.
7. **Quyết định đóng/mở OQ và rà soát thay đổi cục bộ chưa commit:**
   - Rà soát phần sửa dở của `_bmad-output/implementation-artifacts/spec-us-07-tim-loc-dang-ky-core-dev.md` trên máy thành viên (đã để nguyên chưa commit để tránh làm mất dữ liệu cục bộ hoặc sửa `<frozen-after-approval>`).
