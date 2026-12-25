---
title: Force — Đối chiếu 36/36 Tiêu chí VKU Agile Project Management Syllabus
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Bản đồ Đối chiếu 36/36 Hạng mục Syllabus & Bằng chứng

Tài liệu đối chiếu **đầy đủ 36/36 hạng mục** từ *VKU Agile Project Management — 6-Week Program Syllabus* (`claude.ai/artifact/P4n5zVN9U6prFjyUQzEd36`) với bằng chứng thực tế trên nhánh **`main` (`59046ec`)** và môi trường live **`https://force-delta.vercel.app`**.

- **Trạng thái `Đạt`:** có artefact hoàn chỉnh, xác minh được trực tiếp trong repo hoặc bản live.
- **Trạng thái `Đạt (kèm giới hạn)`:** có artefact đầy đủ, trung thực ghi nhận giới hạn chưa có xác nhận client thật VSC (`OQ-01…10`) hoặc kiểm chứng lịch sử nằm ở nhánh `outdatev1`.

---

## Week 1 — Discover & Validate (`6 / 6`)

| # | Hạng mục Syllabus | Trạng thái | Bằng chứng chính | Ghi chú trung thực |
| ---: | --- | --- | --- | --- |
| 1 | Opportunity Backlog (≥ 3 candidate problems) | Đạt (kèm giới hạn) | [opportunity-backlog.md](../01-product/opportunity-backlog.md) | 6 ứng viên `OPP-01…06` từ Tuần 1 (cùng hướng VSC, 4/10 bài có nội dung) |
| 2 | Problem Statement | Đạt (kèm giới hạn) | [overview.md](../01-product/overview.md), [opportunity-backlog.md](../01-product/opportunity-backlog.md) | 4 cụm vấn đề `P-01…04`, giữ nhãn giả thuyết chưa xác minh VSC |
| 3 | Target User / Persona | Đạt (kèm giới hạn) | [overview.md](../01-product/overview.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) | Persona A (BTC/CLB) & B (SV) + mở rộng 3 Actor (`D-19`) |
| 4 | Business Goal & Expected Outcome | Đạt (kèm giới hạn) | [overview.md](../01-product/overview.md), [product-value-assessment.md](product-value-assessment.md) | Cách đo trước–sau rõ ràng; chưa có baseline thực địa |
| 5 | Evidence of problem validation | Đạt (kèm giới hạn) | [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) | Khảo sát `TV04` (n=8/10) & `TV05` (n=6/7) kèm giới hạn mẫu |
| 6 | Initial Product Opportunity Canvas | Đạt (kèm giới hạn) | [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) | Bảng 10 ô Canvas chuẩn tổng hợp từ `TV08` & PRD |

## Week 2 — Define & Design (`8 / 8`)

| # | Hạng mục Syllabus | Trạng thái | Bằng chứng chính | Ghi chú trung thực |
| ---: | --- | --- | --- | --- |
| 7 | Product Vision | Đạt | [overview.md](../01-product/overview.md), [ems-3-actor-audit-and-architecture.md](ems-3-actor-audit-and-architecture.md) | Tầm nhìn nền tảng EMS 3 Actor cho hệ sinh thái CLB sinh viên |
| 8 | Value Proposition | Đạt (kèm giới hạn) | [overview.md](../01-product/overview.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) | Giá trị riêng cho Sinh viên, CLB và Admin (chưa đo CSAT thật) |
| 9 | PRD | Đạt | [overview.md](../01-product/overview.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md) | `12 FR`, `6 NFR`, non-goals, `14 BR`, cập nhật EMS (`D-18…24`) |
| 10 | User Journey Map | Đạt | [user-flows-and-screens.md](../01-product/user-flows-and-screens.md) | Luồng `UJ-01…04` và sơ đồ điều hướng 3 Actor |
| 11 | Product Backlog | Đạt | [tasks-checklist.md](tasks-checklist.md), [feature-expansion-proposal.md](feature-expansion-proposal.md) | `E-01…03` (`US-01…11`) + backlog mở rộng Mảng 1–4 |
| 12 | User Stories and Acceptance Criteria | Đạt | [acceptance-criteria.md](../01-product/acceptance-criteria.md) | 11 User Stories, 36 AC, 14 BR |
| 13 | UI/UX Prototype | Đạt | [index.html](../03-ui-ux/prototypes/index.html), [design-system.md](../03-ui-ux/design-system.md), [screen-specs.md](../03-ui-ux/screen-specs.md) | Prototype HTML + `/mock` + UI Poster SVG mới (`59046ec`) |
| 14 | Solution Architecture and Database Design | Đạt | [tech-stack-and-adr.md](../02-architecture/tech-stack-and-adr.md), [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md), [module-boundaries.md](../02-architecture/module-boundaries.md) | Kiến trúc 5 tầng, `AD-1…8`, `15` SQL migrations, Cloud RLS |

## Week 3 — Develop I (`5 / 5`)

| # | Hạng mục Syllabus | Trạng thái | Bằng chứng chính | Ghi chú trung thực |
| ---: | --- | --- | --- | --- |
| 15 | Development environment | Đạt | [README.md](../../README.md), [compose.yaml](../../compose.yaml), [.env.example](../../.env.example) | Node `24.23.0`, Docker Postgres `16.16`, Mailpit `v1.21`, LAN QR |
| 16 | Repository and project structure | Đạt | [module-boundaries.md](../02-architecture/module-boundaries.md), [package.json](../../package.json) | Ranh giới sạch `app/` · `src/` · `db/` · `tests/` · `scripts/` · `docs/` |
| 17 | Database and API foundation | Đạt | `db/migrations/001…015`, `app/api/` (`69` routes) | PostgreSQL migrations idempotent + API phân quyền server-side |
| 18 | Initial working application | Đạt | [README.md](../../README.md), Live `https://force-delta.vercel.app` | `38` pages hoạt động ổn định với dữ liệu thật trên Supabase |
| 19 | Pull Requests and code review records | Đạt | [pr-64-review.md](pr-64-review.md), Git history (`#44`…`#71`) | Có biên bản review mẫu `PR #64` và lịch sử merge trên `outdatev1`/`main` |

## Week 4 — Develop II (`5 / 5`)

| # | Hạng mục Syllabus | Trạng thái | Bằng chứng chính | Ghi chú trung thực |
| ---: | --- | --- | --- | --- |
| 20 | Core MVP features | Đạt | [tasks-checklist.md](tasks-checklist.md), [ems-3-actor-audit-and-architecture.md](ems-3-actor-audit-and-architecture.md) | Đủ `US-01…11` + EMS 3 Actor + 21 CLB + Cuộc thi + Vé Resend |
| 21 | Integrated frontend and backend | Đạt | `app/`, `src/ui/`, `src/application/`, `src/infrastructure/` | Kết nối thật UI → API → PostgreSQL Supabase + Resend |
| 22 | Test Cases and Test Data | Đạt | [ac-to-test-traceability.md](ac-to-test-traceability.md), `scripts/demo-seed.mjs` | 36 AC map + ma trận EMS + 21 CLB / 60 memberships / 116 regs |
| 23 | Unit and Integration Test Results | Đạt (kèm giới hạn) | [test-execution-report.md](test-execution-report.md) | **`156/156` Unit pass** trên `main`; `86/86` Integration lịch sử ở `outdatev1` |
| 24 | Updated technical documentation | Đạt | [00-index.md](../00-index.md), [ems-3-actor-audit-and-architecture.md](ems-3-actor-audit-and-architecture.md) | Đồng bộ tới `2026-12-25` (`D-24`, `59046ec`) |

## Week 5 — Verify & Release (`6 / 6`)

| # | Hạng mục Syllabus | Trạng thái | Bằng chứng chính | Ghi chú trung thực |
| ---: | --- | --- | --- | --- |
| 25 | Test Execution Report | Đạt | [test-execution-report.md](test-execution-report.md), [.github/workflows/ci.yml](../../.github/workflows/ci.yml) | Báo cáo kiểm thử `2026-12-25` + CI workflow trên `main` |
| 26 | Defect Log | Đạt | [defect-log.md](defect-log.md) | `DEF-01…12` (lỗi thật từ Core Dev → Cloud SSL → QR → UI) |
| 27 | UAT Results | Đạt (kèm giới hạn) | [uat-results.md](uat-results.md) | `LIVE-01…07` pass trên Cloud; Human UAT với VSC chờ `OQ-01` |
| 28 | Deployed MVP | Đạt | [deployment-guide.md](deployment-guide.md), Live `https://force-delta.vercel.app` | Vercel `sin1` + Supabase `ap-southeast-1` + Resend `mail.force.ap.vn` |
| 29 | Release Notes | Đạt | [release-notes.md](release-notes.md) | `v1.0.0` Cloud Demo + mốc `v0.1.0-rc`, bug fixes, known limits |
| 30 | Product Usage Guide | Đạt | [product-usage-guide.md](product-usage-guide.md) | Hướng dẫn 3 Actor + tài khoản demo + 6 ảnh live thực tế |

## Week 6 — Validate & Showcase (`6 / 6`)

| # | Hạng mục Syllabus | Trạng thái | Bằng chứng chính | Ghi chú trung thực |
| ---: | --- | --- | --- | --- |
| 31 | Final Working Product | Đạt | Live `https://force-delta.vercel.app` | Hoạt động đầy đủ 3 Actor + Resend email thật + PDF `bytea` |
| 32 | Complete SDLC Artifact Repository | Đạt | [00-index.md](../00-index.md) & tài liệu này | Đầy đủ cấu trúc `00…05` + `_archive/` có checksum |
| 33 | AI Skills Kit | Đạt | [ai-skills-kit.md](../04-engineering-rules/ai-skills-kit.md), [PO/Dev](../04-engineering-rules/ai-skills-kit-po-dev.md), [BA/QA](../04-engineering-rules/ai-skills-kit-ba-qa.md) | Phủ đủ **4/4 vai trò** trên BMAD `6.12.4` + `ui-ux-pro-max` |
| 34 | Product Value Assessment | Đạt (kèm giới hạn) | [product-value-assessment.md](product-value-assessment.md) | Tách rạch ròi **Output** vs **Outcome**, synthetic benchmark |
| 35 | Final Presentation | Đạt | [Slide HTML tương tác](presentation/index.html), [Force-Final-Presentation.pdf](Force-Final-Presentation.pdf), [final-demo-script.md](final-demo-script.md) | 14 slide 16:9 gắn link trích dẫn mở nhanh + kịch bản demo 7 phút & Q&A |
| 36 | Team Retrospective | Đạt (kèm giới hạn) | [team-retrospective.md](team-retrospective.md) | Timeline Git thật, bài học & Action Items (`Pending Team Input` cho từng TV) |

---

## Tổng kết độ sẵn sàng bảo vệ

- **Bao phủ tài liệu & sản phẩm:** **36 / 36 hạng mục** có tệp bằng chứng tương ứng và liên kết truy cập trực tiếp (0 broken links).
- **Minh bạch học thuật:** Mọi phần chưa xác minh từ client thật VSC (`OQ-01…10`, Human UAT thực địa, baseline Outcome, cảm nhận cá nhân thành viên) đều được ghi nhãn trung thực — tuyệt đối không bịa dữ liệu.
