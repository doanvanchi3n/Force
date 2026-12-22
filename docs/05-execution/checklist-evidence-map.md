---
title: Force — Đối chiếu Checklist SDLC và Bằng chứng
status: active
updated: 2026-12-22
scope: force-core-2026-11-27
tags: [force, audit, evidence, sdlc]
---

# Đối chiếu Checklist SDLC và Bằng chứng

## Phạm vi và cách đọc

Tài liệu này đối chiếu đủ **38 hạng mục** trong sáu ảnh checklist người dùng cung cấp với bằng chứng hiện có trong repository. Ảnh gốc không được lưu vào repo; danh sách dưới đây là bản chép lại các nhãn nhìn thấy trong ảnh.

Ảnh chụp repository được rà soát là nhánh `main`, commit `b0307df` (merge PR `#67`), đồng bộ `origin/main` tại thời điểm kiểm tra. Hai thay đổi người dùng chưa commit trong `.obsidian/appearance.json` và `.obsidian/graph.json` được giữ nguyên, không thuộc phạm vi rà soát.

- **Có:** tìm thấy artefact hoặc bằng chứng phù hợp trong phạm vi đã ghi.
- **Một phần:** có nội dung/bằng chứng nhưng còn nháp, chưa được xác minh độc lập, có điều kiện giới hạn, hoặc thiếu phần người dùng/phê duyệt/vận hành thật.
- **Chưa có:** chưa tìm thấy artefact hay bằng chứng tương ứng trong repository.

“Có” không đồng nghĩa đã được client VSC nghiệm thu, đã triển khai công khai, hay đã có kết quả người dùng thật. Các địa chỉ dưới đây dẫn tới tài liệu, mã nguồn, migration, test hoặc hồ sơ cần mở để kiểm tra.

## 1. Discovery và xác nhận vấn đề

| # | Hạng mục checklist | Trạng thái | Bằng chứng và địa chỉ |
|---:|---|---|---|
| 1 | Opportunity Backlog (ít nhất 3 bài toán ứng viên) | Một phần | Có sáu ứng viên `OPP-01…06`; ba cụm lõi đăng ký, check-in và báo cáo nằm tại [opportunity-backlog.md](../01-product/opportunity-backlog.md), mục 1. Tuy nhiên, các ứng viên tập trung vào cùng client tiềm năng VSC, chưa chứng minh ba thị trường/client độc lập; chính tài liệu ghi nguồn là giả thuyết. |
| 2 | Problem Statement | Có — giả thuyết | Bài toán vận hành đăng ký/tham dự được mô tả trong [opportunity-backlog.md](../01-product/opportunity-backlog.md), mục 1, và [overview.md](../01-product/overview.md), mục “Bài toán và người dùng”. Chưa có xác nhận nhu cầu từ VSC. |
| 3 | Target User / Persona | Một phần | Persona A (BTC/người vận hành) và Persona B (sinh viên) có trong [overview.md](../01-product/overview.md); các vai trò và nguồn tổng hợp được truy vết trong [evidence-and-traceability.md](../01-product/evidence-and-traceability.md). Persona là tổng hợp/giả thuyết, không phải persona đã kiểm chứng với người dùng VSC. |
| 4 | Business Goal & Expected Outcome | Một phần | Giá trị kỳ vọng và cách đo trước–sau được nêu trong [overview.md](../01-product/overview.md) và [product-value-assessment.md](product-value-assessment.md). Chưa có baseline/KPI được VSC chấp thuận; tài liệu phân biệt rõ output kỹ thuật với outcome người dùng. |
| 5 | Evidence of problem validation | Một phần | [evidence-and-traceability.md](../01-product/evidence-and-traceability.md), mục “Nguồn còn giá trị và giới hạn” và “Những số liệu cần giữ đúng nghĩa”, ghi các báo cáo khảo sát BTC/SV tuần 2 (N10/n8 và N7/n6) cùng giới hạn. Bản gốc được dẫn qua [archive manifest](../_archive/README.md); dữ liệu gốc/quyền Drive chưa được xác minh độc lập, mẫu chưa chứng minh là người dùng VSC và chưa xác nhận không trùng người. Không đủ căn cứ gọi đây là validation đã hoàn tất. |
| 6 | Initial Product Opportunity Canvas | Một phần | Có bảng tổng hợp Canvas trong [evidence-and-traceability.md](../01-product/evidence-and-traceability.md), mục “Initial Product Opportunity Canvas”. Một số ô còn thiếu baseline/KPI và biên bản review chéo; Canvas là tổng hợp thứ cấp, chưa được client phê duyệt. |

## 2. Định nghĩa sản phẩm

| # | Hạng mục checklist | Trạng thái | Bằng chứng và địa chỉ |
|---:|---|---|---|
| 7 | Product Vision | Một phần | Định hướng sản phẩm, phạm vi và non-goals nằm trong [overview.md](../01-product/overview.md). Chưa thấy tài liệu vision độc lập hoặc xác nhận vision từ client. |
| 8 | Value Proposition | Một phần | Giá trị giả thuyết cho BTC/sinh viên được mô tả trong [overview.md](../01-product/overview.md) và Canvas trong [evidence-and-traceability.md](../01-product/evidence-and-traceability.md). Chưa có bằng chứng người dùng xác nhận giá trị hoặc outcome đo được. |
| 9 | PRD | Một phần | Nội dung yêu cầu được hợp nhất vào [overview.md](../01-product/overview.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md), [user-flows-and-screens.md](../01-product/user-flows-and-screens.md) và các contract/UX. Không thấy một PRD độc lập đang được chỉ mục làm nguồn chuẩn trong `docs/`; các bản làm việc cũ được dẫn trong [archive manifest](../_archive/README.md). |
| 10 | User Journey Map | Có — giả thuyết | Các journey `UJ-01…04` và ánh xạ sang màn hình nằm trong [user-flows-and-screens.md](../01-product/user-flows-and-screens.md), các mục UJ tương ứng. Tài liệu nói rõ hành trình chưa được quan sát xuyên suốt tại VSC. |
| 11 | Product Backlog | Có — cần đồng bộ trạng thái | Có 3 epic/11 story trong [acceptance-criteria.md](../01-product/acceptance-criteria.md) và checklist triển khai tại [tasks-checklist.md](tasks-checklist.md). Tuy nhiên, các checkbox story còn để trống dù đầu tài liệu ghi đã merge; không dùng trạng thái checkbox hiện tại làm bằng chứng tiến độ. |
| 12 | User Stories and Acceptance Criteria | Có — nội dung, trạng thái cũ | [acceptance-criteria.md](../01-product/acceptance-criteria.md) có 11 story, 36 AC và 14 BR. Phần mở đầu vẫn ghi US-05 trở đi còn draft, trái với code/test và trạng thái `main` được mô tả ở [current-sprint-or-phase.md](current-sprint-or-phase.md). AC xác định yêu cầu, không tự chứng minh nghiệm thu client. |
| 13 | UI/UX Prototype | Có — chỉ là tham khảo | Prototype HTML nằm tại [prototypes/index.html](../03-ui-ux/prototypes/index.html), styles/script và các mockup cùng thư mục; hợp đồng UX hiện hành ở [design-system.md](../03-ui-ux/design-system.md) và [screen-specs.md](../03-ui-ux/screen-specs.md). Các khác biệt DX-01…08 được liệt kê trong screen specs; prototype không phải ứng dụng chạy thật hay nguồn quyết định nghiệp vụ. |
| 14 | Solution Architecture and Database Design | Có — core dev; một số quyết định còn mở | Kiến trúc/AD tại [tech-stack-and-adr.md](../02-architecture/tech-stack-and-adr.md), ranh giới tại [module-boundaries.md](../02-architecture/module-boundaries.md), contract tại [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md); schema/migration thực tế ở [`db/migrations/`](../../db/migrations/), `001`–`007`. Auth/hosting, chính sách pilot và một số AD vẫn chưa được duyệt cho dữ liệu thật. |

## 3. Nền tảng kỹ thuật và quy trình cộng tác

| # | Hạng mục checklist | Trạng thái | Bằng chứng và địa chỉ |
|---:|---|---|---|
| 15 | Git and pull request workflow | Có | Quy tắc Git/PR nằm trong [coding-and-testing-rules.md](../04-engineering-rules/coding-and-testing-rules.md), mục “Cộng tác và nộp thay đổi”; mẫu PR tại [`.github/PULL_REQUEST_TEMPLATE.md`](../../.github/PULL_REQUEST_TEMPLATE.md) và lịch sử merge có thể đối chiếu trong Git/PR. |
| 16 | Code review and coding standards | Có | Quy tắc triển khai/kiểm chứng ở [coding-and-testing-rules.md](../04-engineering-rules/coding-and-testing-rules.md), yêu cầu bảo mật/DoD ở [security-and-dod.md](../04-engineering-rules/security-and-dod.md); review kỹ thuật có địa chỉ tại [pr-64-review.md](pr-64-review.md). Bằng chứng review cụ thể này tập trung PR #64, không phải biên bản độc lập cho mọi PR. |
| 17 | Development environment | Có — local dev | Phiên bản, bootstrap, `.env`, Docker Compose, DB seed và lệnh chạy nằm trong [README.md](../../README.md), [`package.json`](../../package.json), [`.nvmrc`](../../.nvmrc), [`compose.yaml`](../../compose.yaml) và [`.env.example`](../../.env.example). Đây là môi trường local với dữ liệu hư cấu. |
| 18 | Repository and project structure | Có | Mục lục và bản đồ 20 hồ sơ SDLC trong [00-index.md](../00-index.md); ranh giới module trong [module-boundaries.md](../02-architecture/module-boundaries.md). Mã ứng dụng ở [`app/`](../../app/) và [`src/`](../../src/), kiểm thử ở [`tests/`](../../tests/), DB ở [`db/`](../../db/). |
| 19 | Database and API foundation | Có — core dev | Hợp đồng ở [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md), route API trong [`app/api/`](../../app/api/), domain/application/infrastructure ở [`src/`](../../src/), migration `001`–`007` tại [`db/migrations/`](../../db/migrations/), fixtures ở [`db/fixtures/`](../../db/fixtures/). |
| 20 | Initial working application | Có — local demo | Ứng dụng Next.js chạy theo hướng dẫn [README.md](../../README.md); các route và API production build được liệt kê ở kết quả build ngày 22/12/2026 trong phiên rà soát này. Không đồng nghĩa đã triển khai staging/public. |
| 21 | Pull Requests and code review records | Có — trong phạm vi core dev | Lịch sử PR `#44`, `#57`–`#64` được dẫn trong [FINALIZATION-AUDIT.md](FINALIZATION-AUDIT.md) và [team-retrospective.md](team-retrospective.md); kết quả review PR #64 tại [pr-64-review.md](pr-64-review.md). `main` hiện ở commit `b0307df`, là merge PR #67; báo cáo cũ còn ghi PR #67 Open/Draft nên cần đồng bộ. |

## 4. MVP và kiểm thử kỹ thuật

| # | Hạng mục checklist | Trạng thái | Bằng chứng và địa chỉ |
|---:|---|---|---|
| 22 | Core MVP features | Có — phạm vi core dev | 11 story US-01…11 được mô tả trong [README.md](../../README.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md) và [current-sprint-or-phase.md](current-sprint-or-phase.md). Phạm vi dùng dữ liệu hư cấu; không bao gồm pilot VSC. |
| 23 | Integrated frontend and backend | Có | UI trong [`src/ui/`](../../src/ui/) và trang [`app/`](../../app/), nối API [`app/api/`](../../app/api/), application/domain/infrastructure ở [`src/`](../../src/), DB migrations tại [`db/migrations/`](../../db/migrations/). Integration/E2E mapping tại [ac-to-test-traceability.md](ac-to-test-traceability.md). |
| 24 | Test Cases and Test Data | Có | Unit, DB/API integration, E2E và automated UAT tại [`tests/`](../../tests/); dữ liệu seed/fixture tại [`db/fixtures/`](../../db/fixtures/), [`scripts/seed.mjs`](../../scripts/seed.mjs) và các script demo. Toàn bộ fixture là dữ liệu giả. |
| 25 | Unit and Integration Test Results | Một phần — kết quả hiện có, chưa rerun integration lần này | Rà soát ngày 22/12 chạy `npm test`: **120/120 unit pass**. Lần rà soát này không chạy integration vì DB test `127.0.0.1:55433` không truy cập được; [test-execution-report.md](test-execution-report.md) và [ac-to-test-traceability.md](ac-to-test-traceability.md) ghi **86/86 integration pass** ở lần chạy trước. |
| 26 | Updated technical documentation | Một phần — có docs nhưng còn drift | Có README, API/data contract, kiến trúc, test mapping, handoff và hướng dẫn tại các đường dẫn phía trên. Cần đồng bộ ít nhất [overview.md](../01-product/overview.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md), [tasks-checklist.md](tasks-checklist.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) và các báo cáo số E2E/PR #67; bản đồ này ghi nhận sai khác, không sửa các tài liệu sở hữu đó. |

## 5. QA, nghiệm thu và phát hành

| # | Hạng mục checklist | Trạng thái | Bằng chứng và địa chỉ |
|---:|---|---|---|
| 27 | Test Execution Report | Một phần — báo cáo có, số liệu chưa nhất quán | [test-execution-report.md](test-execution-report.md) ghi 120 unit/86 integration/60 E2E; [current-sprint-or-phase.md](current-sprint-or-phase.md) và [ac-to-test-traceability.md](ac-to-test-traceability.md) ghi 62 E2E sau bổ sung `btc-summary.spec.ts`. Lượt rà soát này xác nhận lint, typecheck, unit và build; không rerun integration/E2E do DB test không sẵn sàng. |
| 28 | Defect Log | Có | [defect-log.md](defect-log.md) ghi DEF-01…06, mức độ và trạng thái xử lý. Những claim sửa lỗi có mapping bổ sung trong [ac-to-test-traceability.md](ac-to-test-traceability.md); đây là defect log kỹ thuật, không phải danh sách mọi vấn đề nghiệp vụ còn mở. |
| 29 | UAT Results | Một phần — automated có, Human UAT chưa thực hiện | [uat-results.md](uat-results.md) ghi 15 scenario mappings và 4 Playwright test groups; quyết định D-15 giữ Human UAT ở trạng thái `Not Performed / Deferred`, không có CSAT hay xác nhận người dùng thật. |
| 30 | Deployed MVP | Một phần — Local Docker Demo | Hướng dẫn và giới hạn triển khai trong [deployment-guide.md](deployment-guide.md), mục 3, 5, 6. Repo chứng minh local demo; không có staging URL, hosting/deploy workflow hoặc public deployment. |
| 31 | Release Notes | Một phần — ghi chú cho RC đề xuất | [release-notes.md](release-notes.md) mô tả US-01…11 và giới hạn; `0.1.0-rc` chỉ là đề xuất, chưa có version/tag phát hành chính thức theo hồ sơ hiện có. |
| 32 | Product Usage Guide | Có — local/fake data | [product-usage-guide.md](product-usage-guide.md) hướng dẫn người tham dự và BTC; có **12 ảnh chụp** tại [`screenshots/`](screenshots/). Ảnh và luồng minh họa là local demo/dữ liệu giả, không phải bằng chứng UAT. |

## 6. Bàn giao và kết quả cuối

| # | Hạng mục checklist | Trạng thái | Bằng chứng và địa chỉ |
|---:|---|---|---|
| 33 | Final Working Product | Có — core dev, chưa phải sản phẩm pilot | Mã US-01…11 nằm trong [`app/`](../../app/), [`src/`](../../src/) và [`db/migrations/`](../../db/migrations/); `main` hiện tại là `b0307df`. Lint, typecheck, unit và production build pass trong lượt này. Human UAT, client approval và staging chưa có. |
| 34 | Complete SDLC Artifact Repository | Một phần | [00-index.md](../00-index.md) lập chỉ mục 20 nhóm hồ sơ; archive có [manifest/checksum](../_archive/README.md). Một số nguồn nghiên cứu chỉ được dẫn tới bản archive, dữ liệu gốc/URL bên ngoài chưa xác minh quyền truy cập; còn các sai khác trạng thái được liệt kê ở mục “Điểm cần lưu ý”. |
| 35 | AI Skills Kit | Có | Bộ hướng dẫn tổng thể tại [ai-skills-kit.md](../04-engineering-rules/ai-skills-kit.md), bộ BA/QA tại [ai-skills-kit-ba-qa.md](../04-engineering-rules/ai-skills-kit-ba-qa.md), PO/Developer tại [ai-skills-kit-po-dev.md](../04-engineering-rules/ai-skills-kit-po-dev.md); installer và adapter ở [`scripts/`](../../scripts/) và [`tools/skills/`](../../tools/skills/). |
| 36 | Product Value Assessment | Một phần — kỹ thuật/synthetic | [product-value-assessment.md](product-value-assessment.md) có benchmark tổng hợp và chỉ số kỹ thuật, nhưng raw timing samples không lưu để tính lại độc lập. Human UAT, satisfaction, task completion và outcome thực tế đều `Not Performed / Deferred`. |
| 37 | Final Presentation | Có tệp; nội dung cần kiểm tra trực tiếp trước trình bày | Tệp [`Force-Final-Presentation.pptx`](Force-Final-Presentation.pptx) có trong repo; [ISSUES-65-66-COMPLIANCE-AUDIT.md](ISSUES-65-66-COMPLIANCE-AUDIT.md) ghi nhận 13 slides và ảnh thật. Rà soát này xác nhận tệp tồn tại, không mở/đối chiếu từng slide. |
| 38 | Team Retrospective | Một phần — evidence-based, thiếu ý kiến thành viên | [team-retrospective.md](team-retrospective.md) ghi timeline/bài học có căn cứ Git và action items; phần phản hồi cá nhân còn `Pending Team Input`. |

## Điểm cần lưu ý khi sử dụng các bằng chứng

1. **Trạng thái story chưa đồng bộ:** [README.md](../../README.md), [current-sprint-or-phase.md](current-sprint-or-phase.md) và code/test hiện hành mô tả US-01…11; phần mở đầu [overview.md](../01-product/overview.md) và [acceptance-criteria.md](../01-product/acceptance-criteria.md) còn một số câu trạng thái cũ. [tasks-checklist.md](tasks-checklist.md) ghi đã merge nhưng vẫn để checkbox story trống.
2. **Số E2E:** một số báo cáo ghi 60; [current-sprint-or-phase.md](current-sprint-or-phase.md) và [ac-to-test-traceability.md](ac-to-test-traceability.md) ghi 62/62 sau khi bổ sung suite summary. Không khẳng định đã rerun 62 ca trong lượt rà soát này.
3. **PR #67:** `main` tại `b0307df` là merge commit PR #67, trong khi một số tài liệu bàn giao vẫn ghi PR #67 Open/Draft. Tình trạng Issues/GitHub Board không được suy ra từ file Markdown này.
4. **Bằng chứng khám phá không phải phê duyệt:** [opportunity-backlog.md](../01-product/opportunity-backlog.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) và OQ trong [decision-log.md](decision-log.md) giữ rõ các giới hạn nghiên cứu; chưa có xác nhận client VSC, baseline/KPI được duyệt hoặc dữ liệu gốc đã kiểm chứng độc lập.
5. **Kết quả kiểm tra trực tiếp ngày 22/12/2026 trên `main` (`b0307df`):** `npm run lint` PASS; `npm run typecheck` PASS; `npm test` PASS **120/120**; `npm run build` PASS. Integration/E2E không chạy lại vì cổng DB test `55433` không reachable. Bằng chứng lần chạy trước được dẫn riêng ở các hồ sơ kiểm thử; không gộp thành kết quả chạy hôm nay.
6. **Kiểm tra liên kết tài liệu:** `python3 scripts/check-doc-links.py` phát hiện 3 liên kết cũ tới `../../VKU%20Agile%20Project%20Management%20syllabus.md` không tồn tại trong `ai-skills-kit-ba-qa.md`, `ai-skills-kit-po-dev.md` và `syllabus-audit-week-1-6.md`. Đây không phải liên kết mới của bản đồ này; chưa sửa các tài liệu sở hữu ngoài phạm vi.

## Kết luận

Repository có bằng chứng đáng kể cho discovery artefacts, đặc tả, prototype, kiến trúc core dev, mã nguồn US-01…11, test tự động và hồ sơ bàn giao. Các mục chưa thể gọi là hoàn tất cho sản phẩm/người dùng thật gồm xác minh nhu cầu và baseline tại VSC, Human UAT, staging/public deployment, release chính thức và phản hồi cá nhân retrospective. Trước khi dùng checklist làm báo cáo nghiệm thu, cần đồng bộ các tài liệu trạng thái cũ nêu trên và giữ nguyên các giới hạn evidence này.
