---
title: Force — AI Skills Kit cho BA & QA
status: active
scope: force-core-2026-11-27
updated: 2026-12-21
tags: [force, skills, ba, qa, bmad]
---

# Bộ AI Skills Kit cho BA & QA (Dự án Force)

Tài liệu chuẩn hóa bộ kỹ năng AI cho **Business Analyst (BA)** và **Quality Assurance (QA)** theo mục tiêu tuần 6 của syllabus (đồng thời ghi rõ **gap & phân công cho PO và Developer** để hoàn tất chuẩn 4 vai trò), **bám sát 100% hệ skill có sẵn trong `.agents/skills/`** (BMAD 6.12.4 + `superpowers-review` nội bộ, không cài thêm skill ngoài) và tuân thủ [AGENTS.md](../../AGENTS.md) cùng [coding-and-testing-rules.md](coding-and-testing-rules.md).

---

## 1. Bản đồ skill gốc trong `.agents/skills/` phục vụ BA & QA

| Vai trò | Skill nền tảng trong `.agents/skills/` | Mục đích trong dự án Force | Ranh giới tuân thủ |
| --- | --- | --- | --- |
| **BA** | `bmad-agent-analyst` (Mary) | Khai thác yêu cầu, phân tích đối thủ/người dùng, đối chiếu bằng chứng | Tách rõ dữ kiện có nguồn vs giả định; không tự nâng `imported-unverified` thành verified |
| **BA** | `bmad-product-brief`, `bmad-prd`, `bmad-create-epics-and-stories`, `bmad-spec` | Chuẩn hóa tầm nhìn, FR/NFR, BR-01…14, 11 US / 36 AC, spec trước code | Khóa `<frozen-after-approval>` sau khi user duyệt; không tạo vault/PRD song song ngoài `docs/` |
| **BA** | `bmad-project-context` | Kiểm toán quy tắc `AGENTS.md`, phát hiện drift giữa tài liệu và repo | Không tự đóng `OQ-01…10`; giữ nguyên phân biệt fixture / core dev / pilot |
| **BA / QA** | `bmad-review`, `superpowers-review` | Review đa góc nhìn (adversarial, edge-case, verification-gap, editorial) | Mọi finding phải trỏ tới file/dòng/commit cụ thể; không đánh dấu Done khi thiếu bằng chứng |
| **QA** | `bmad-code-review`, `bmad-qa-generate-e2e-tests` | Review code xuyên tầng và sinh API/Integration/E2E Playwright | DB test chỉ chạy tuần tự trên `_test` (`TEST_DATABASE=true`), cấm trỏ `force_dev` |
| **BA / QA** | `bmad-retrospective` | Tổng kết sau epic/chuỗi story dựa trên bằng chứng diff/commit/spec | Không bịa nguyên nhân hoặc timeline; gắn action item có chủ sở hữu |

---

## 2. Bộ Skill Kit cho BA — Phân tích nghiệp vụ & Kiểm toán yêu cầu

### BA-01 · Phân rã Story & Kiểm tra Nghiệp vụ An toàn (Evidence-Grounded Spec)
- **Khi dùng:** Trước khi giao bất kỳ story nào cho `bmad-build`, hoặc khi có thay đổi quyết định nghiệp vụ (như `D-08`–`D-14`).
- **Đầu vào bắt buộc:** [00-index.md](../00-index.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md), [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md), [decision-log.md](../05-execution/decision-log.md).
- **Quy trình thực thi:**
  1. Xác định rõ phạm vi: `fixture` / `core dev dữ liệu giả` / `pilot dữ liệu thật`.
  2. Liệt kê dependency tối thiểu và các `OQ` còn mở chặn pilot (không tự ý đóng `OQ`).
  3. Đối chiếu [screen-specs.md](../03-ui-ux/screen-specs.md) mục `DX-01…08` để chặn kế thừa nhầm logic prototype HTML (như MSSV, waitlist, lookup công khai, CSV 7 cột, pseudo-QR).
  4. Xuất bảng `I/O & Edge-Case Matrix` phủ đủ: đầu vào hợp lệ, biên Unicode/độ dài, trạng thái xung đột, lỗi quyền `401`/`403`, lỗi tạm thời `503`, và khóa phần intent vào `<frozen-after-approval>`.
- **Prompt chuẩn tái sử dụng:**
  ```text
  Dùng bmad-agent-analyst và bmad-spec để khóa spec cho [US-ID] thuộc force-core-2026-11-27 (chỉ core dev dữ liệu giả).
  Đọc docs/00-index.md, đúng story/BR tại acceptance-criteria.md, contract tại data-and-api-contracts.md,
  surface tại screen-specs.md và OQ tại decision-log.md.
  Bắt buộc:
  - Liệt kê các DX-01..08 cần tránh.
  - Lập I/O & Edge-Case Matrix đủ biên, 401/403, 409 conflict, 429 rate-limit, 503 giữ ngữ cảnh ("chưa làm mới" / đối soát requestKey) và reflow 360px/640px.
  - Không tự đóng OQ, không thêm MSSV/QR/email thật/waitlist, không tạo PRD/vault thứ hai.
  ```

### BA-02 · Đối chiếu Truy vết & Phát hiện Lệch Nghiệp vụ (Syllabus / Doc Alignment)
- **Khi dùng:** Cuối mỗi tuần hoặc trước PR merge để bảo đảm `docs/` khớp code thực tế và không trôi yêu cầu.
- **Checklist kiểm tra nhanh:**
  - Mỗi AC có đủ 3 neo: `BR` + `Data/API` + `Screen surface`?
  - Tên/trạng thái chỉ dùng 3 nhãn chuẩn (`Đã đăng ký`, `Đã tham dự`, `Đã hủy`) — không gọi tỷ lệ là `no-show`, không tự cộng điểm/chứng nhận?
  - Mọi thông báo lỗi không hứa hẹn tính năng ngoài phạm vi (như “đã gửi email xác nhận”, “đã quét camera”, “đã đồng bộ offline”)?
  - Đã chạy `python3 scripts/check-doc-links.py` và `git diff --check`?

---

## 3. Bộ Skill Kit cho QA — Kiểm chứng đa tầng & Edge Cases bắt buộc

### QA-01 · Ma trận Edge Cases chuẩn Force (Bắt buộc cho mọi Review & Test Plan)
Khi kiểm thử hoặc sinh ca test với `bmad-qa-generate-e2e-tests` và `bmad-code-review`, QA phải kiểm tra đủ **6 nhóm cạnh bắt buộc** dưới đây:

1. **Biên dữ liệu & chuẩn hóa (`BR-02`, `BR-08`, `BR-13`):**
   - Tên 2–80 Unicode code point (gồm emoji ngoài BMP, nhiều khoảng trắng, ký tự `\0` NUL bị chặn `422` trước khi chạm PostgreSQL).
   - Email chuẩn hóa `trim().toLowerCase()`, giữ dấu chấm và `+tag`, tối đa 254 ký tự; từ chối `a..b@`, `.a@`, khoảng trắng, raw JSON sai cú pháp (`422`).
   - Lý do hoàn tác (`US-09`): 1–300 Unicode code point sau trim; rỗng hoặc 301 ký tự bị giữ dialog + focus lỗi + `422`.
   - Xuất CSV (`US-11`): dấu phẩy, ngoặc kép `"`, xuống dòng `\n`/`\r\n`, công thức `=`, `+`, `-`, `@`, `\t`, `\r` kể cả sau khoảng trắng (`"  =SUM(A1)"`, `"\u00A0@x"`, `"\uFEFF-1"`) phải bị vô hiệu bằng `'` đồng nhất ở cả preview và CSV tải về.
2. **Bảo mật & phân quyền server (`BR-05`, `BR-09`, `BR-14`):**
   - **`401 NOT_AUTHENTICATED`:** Thiếu cookie, cookie sai, hết hạn 8 giờ, đã đăng xuất, hoặc tài khoản BTC bị khóa giữa phiên → server từ chối `401` trước khi đọc dữ liệu; UI xóa ngay mọi dữ liệu riêng và pending `sessionStorage` (`force:btc-check-in:*`, `force:btc-undo-check-in:*`), không tự gửi lại mutation cũ khi đổi tài khoản.
   - **`403 FORBIDDEN`:** BTC chỉ có quyền sự kiện A gọi sang sự kiện B hoặc sự kiện không tồn tại → trả **cùng một thông điệp 403**, không rò tên sự kiện hay PII; thiếu quyền `check_in`/`undo_check_in`/`report`/`export` gọi API trực tiếp đều bị chặn `403`; sai `Origin`/`Host` hoặc `Sec-Fetch-Site: cross-site` bị chặn `403`.
   - **Không lộ bí mật:** DTO, JSON lỗi, console log và CSV tuyệt đối không chứa `accessSecret`, `access_secret_hash`, `token_hash`, cookie hay PII không cần thiết.
3. **Lỗi tạm thời `503` / Mất mạng / Timeout 8s (`BR-11`, `AC-07.3`, `AC-10.3`, `AC-11.3`):**
   - **Danh sách & chi tiết (`US-07`):** Khi tải lại/đổi filter gặp `503` hoặc lỗi mạng, giữ nguyên dữ liệu cũ trên màn hình kèm nhãn rõ ràng **`"chưa làm mới"`** và nút **`"Thử lại"`** (nhưng nếu gặp `401`/`403` phải xóa sạch dữ liệu ngay).
   - **Báo cáo tổng hợp (`US-10`):** Lỗi `503` khi làm mới không được hiện số `0` giả hoặc trình bày số cũ như số vừa cập nhật; ẩn số liệu và hiện thông báo lỗi kèm nút `"Thử lại"`.
   - **Xuất CSV (`US-11`):** Lỗi `503` / `429` / mạng khi làm mới giữ snapshot preview hợp lệ đang có (nếu còn quyền), kèm cảnh báo chưa được làm mới và cho thử lại.
   - **Thao tác ghi (`US-02`, `US-05`, `US-08`, `US-09`):** Offline trước gửi chặn gửi, không tạo queue offline; timeout 8s / `503` / mất phản hồi sau gửi giữ nguyên `requestKey` trong `sessionStorage` qua reload để `"Đối soát"` gửi lại đúng lượt gốc (không tạo lượt mới).
4. **Cạnh tranh & Toàn vẹn giao dịch (`BR-10`, `NFR-02`):**
   - Tạo đăng ký (`US-02`): đua 12 request cùng email chỉ 1 thắng; đua 10 replay cùng `requestKey` trả đúng receipt gốc.
   - Check-in (`US-08`) & Hủy (`US-05`): `FOR UPDATE` tuần tự hóa khi 2 máy cùng check-in hoặc 1 máy check-in đua với chủ hồ sơ hủy → đúng 1 thắng (`200`), bên kia nhận `409 STATE_CONFLICT` và UI đọc lại trạng thái mới.
   - Audit/receipt lỗi giữa transaction → rollback toàn bộ thay đổi trên `registrations`.
5. **Bố cục Responsive `360px` / `640px` (~Zoom 200%) & Tiếp cận (`NFR-04`, `UX-DR07`):**
   - Kiểm tra `document.documentElement.scrollWidth <= window.innerWidth` ở cả `360×780`/`360×800` và `640×720` trên mọi màn hình công khai (`S01`–`S04`) và BTC (`S05`–`S07`).
   - Kiểm tra điều hướng bàn phím (`Tab`, `Enter`, `Escape` đóng dialog trả focus về nút mở), focus `h1` / `ErrorSummary` / notice kết quả, và đối với `S07` trên `360px` phải giữ đủ tiêu đề cột bảng xuất CSV (`Trạng thái`).
6. **Cô lập môi trường kiểm thử (`coding-and-testing-rules.md`):**
   - Mọi integration/E2E bắt buộc kiểm tra `TEST_DATABASE=true` và DB kết thúc bằng `_test` (cấm trỏ `force_dev` cổng `55432`). Luôn chạy qua **`npm run test:integration`** (có `--env-file=.env.test`), không gọi trực tiếp `vitest` thiếu env DB `_test` (cổng `55433`).
   - Các suite DB chạy tuần tự (`fileParallelism: false`, `workers: 1`); suite E2E sau bước login dùng session seed trực tiếp trong `_test` (`login(page, account)` ở `btc-registrations.spec.ts`/`btc-export.spec.ts` hoặc `openBtcSession` ở `btc-summary.spec.ts`) để tránh làm tràn cửa sổ giới hạn `btcLimiter` (30 lượt/phút) của suite `btc-access.spec.ts`.
   - Sau mọi thay đổi code UI/API, bắt buộc chạy **`npm run build` ngay trước `npm run test:e2e`** để rebuild `.next`.

### QA-02 · Quy trình Chạy Kiểm chứng trước Merge (`Verification Gate`)
- **Prompt chuẩn tái sử dụng cho QA Agent (`bmad-code-review` + `bmad-qa-generate-e2e-tests`):**
  ```text
  Đóng vai QA Lead dùng bmad-code-review và bmad-qa-generate-e2e-tests kiểm chứng [US-ID / PR].
  1. Kiểm tra diff theo 6 nhóm edge case (biên Unicode/NUL/CSV, 401/403, 503 giữ "chưa làm mới" vs đối soát requestKey, race FOR UPDATE, 360px/640px/keyboard, cô lập DB _test).
  2. Không đụng DB dev (55432), không thêm migration nếu spec cấm, không sửa <frozen-after-approval>.
  3. Chạy tuần tự trên DB _test: npm run lint && npm run typecheck && npm test && npm run test:integration && npm run build && npm run test:e2e && python3 scripts/check-doc-links.py && git diff --check.
  4. Báo cáo đúng số ca pass/fail thực tế sau lần sửa cuối; không khẳng định đạt khi chưa chạy lại.
  ```

---

## 4. Khoảng trống (Gap) & Phân công cho 2 vai trò PO & Developer (chuẩn 4 vai trò Syllabus)

Theo [VKU Agile Project Management syllabus](../../VKU%20Agile%20Project%20Management%20syllabus.md) (trang 01 & mục 33 tuần 6), mỗi nhóm cần xây dựng **AI Skills Kit tái sử dụng cho đủ 4 vai trò: PO, BA, Developer và QA**. Tài liệu này mới hoàn thiện **BA & QA (2/4 vai trò)**; bảng dưới đây ghi rõ khoảng trống và đề xuất phân công cho **PO & Developer** (chưa gán là đã hoàn thành, chưa thay thế xác nhận nhận việc thật).

| Vai trò | Trạng thái hiện tại | Skill nền tảng sẵn có trong `.agents/skills/` (chỉ để tham khảo khi biên soạn) | Đầu ra cần bổ sung để đóng mục 33 | Phân công đề xuất & Ranh giới |
| --- | --- | --- | --- | --- |
| **Product Owner (PO)** | **Gap (Chưa có Kit chính thức)** | `bmad-agent-pm` (John), `bmad-forge-idea`, `bmad-prfaq`, `bmad-sprint-planning`, `bmad-correct-course` | Tạo tài liệu `ai-skills-kit-po-dev.md` (hoặc mục riêng cho PO): quy trình ưu tiên backlog theo giá trị/rủi ro, mẫu quyết định phạm vi/cổng mở pilot (`OQ-01…10`), mẫu nghiệm thu UAT với client và cách phân tách Output vs Outcome (không tự cam kết KPI khi thiếu baseline). | Owner `#66` / vai trò PO phụ trách biên soạn và review chéo với BA. *Lưu ý: hồ sơ tuần 2 ghi TV01 đề xuất đề tài nhưng không tự xác lập quyền phê duyệt VSC.* |
| **Developer** | **Gap (Chưa có Kit chính thức)** | `bmad-agent-architect` (Winston), `bmad-agent-dev` (Amelia), `bmad-architecture`, `bmad-build`, `bmad-walkthrough`, `ui-ux-pro-max` | Bổ sung playbook AI cho Developer: triển khai lát cắt theo [module-boundaries.md](../02-architecture/module-boundaries.md), chuẩn Next.js 16 (`AGENTS.md`), migration SQL idempotent + quyền cột tối thiểu cho `force_app`, guard `authorizeBtcRequest`, xử lý `requestKey` / `FOR UPDATE`, kiểm tra `DX-01…08` trước kế thừa HTML và lệnh test đúng (`npm run test:integration`, `npm run build` trước `npm run test:e2e`). | Owner `#66` / vai trò Tech Lead hoặc Developer phụ trách biên soạn từ thực tiễn PR `#44`, `#57`–`#64` và `1543f59`; review chéo với QA trước khi hợp nhất bộ 4 vai trò. |

> [!NOTE]
> Khi bổ sung xong phần **PO** và **Developer**, cập nhật trạng thái mục **33** trong [syllabus-audit-week-1-6.md](../05-execution/syllabus-audit-week-1-6.md) từ **Đạt một phần** lên **Đạt**, và không sao chép trực tiếp nội dung generated của `.agents/skills/` vào `docs/`.
