---
title: Force — Team Retrospective (E-01…E-03 Core Dev)
status: draft
scope: force-core-2026-11-27
updated: 2026-12-18
tags: [force, retrospective, agile, bmad]
---

# Team Retrospective — Chuỗi Epic `E-01…E-03` (`force-core-2026-11-27`)

Báo cáo đúc kết theo phương pháp `bmad-retrospective`: mọi nhận định đều neo vào bằng chứng thật trong repository (commit, PR, spec, test và diff) từ Tuần 1 đến Tuần 6.

## 1. Tóm tắt phạm vi & Bằng chứng đầu vào

- **Phạm vi đối soát:** Toàn bộ 11 story (`US-01…11`) thuộc 3 epic (`E-01…E-03`), từ giai đoạn nghiên cứu/tinh gọn (`0947989`) tới hợp nhất PR `#44`, `#57`, `#58`, `#59`, `#60` (`5f03d3a`), `#61`, `#62`, `#63`, `#64` (`c8be2ce`), đối chiếu với `VKU Agile Project Management syllabus.md`.
- **Giả định (Assumptions):** Phiên kiểm toán này chạy ở chế độ rà soát tổng hợp cuối kỳ không có PostgreSQL/Docker cục bộ đang chạy; mọi lệnh tích hợp DB (`test:integration`, `test:e2e`) được đối chiếu từ lịch sử commit/spec và chờ chạy lại trên máy có Docker sau khi merge các bản vá.
- **Trạng thái chấp nhận (Verdict):** **`accepted-with-open-items`** (đạt về mặt chức năng core dev dữ liệu giả và kỷ luật kiến trúc phân tầng; còn mở các hạng mục: chạy lại full DB/E2E suite sau bản vá hồi quy `DEF-03`/`DEF-04`, đồng bộ Board/PR, và các hiện vật ngoài repo cho Tuần 5–6).

---

## 2. Điểm làm tốt (What Went Well — Có bằng chứng)

1. **Tinh gọn kho tri thức đúng lúc (`0947989`, `D-04`):**
   - Cắt giảm từ 106 tệp Markdown trùng lặp xuống 15 tệp chuẩn có chủ sở hữu duy nhất (`docs/00-index.md`), đồng thời đóng gói snapshot 152 tệp kèm SHA-256 manifest tại `docs/_archive/drafts-and-superseded/manifest.json`. Điều này giúp coding agent và các thành viên đọc đúng spec của từng story mà không bị trôi yêu cầu.
2. **Kỷ luật tách ranh giới module & khóa spec trước code (`module-boundaries.md`, `CORE-T02` `#58`):**
   - Cấu trúc `app/` → `src/application/` → `src/domain/` ← `src/infrastructure/` và `src/contracts/` được giữ xuyên suốt từ `US-01` đến `US-11`. Các quyết định `spec-us-*.md` dùng `<frozen-after-approval>` ngăn việc tự ý phình phạm vi sang MSSV/QR/waitlist (`DX-01…08`).
3. **Chất lượng xử lý edge case & toàn vẹn dữ liệu mức DB:**
   - Mọi thao tác ghi (`create`, `cancel`, `check_in`, `undo_check_in`) đều dùng transaction ngắn với `command_receipts` + `audit_entries` nguyên tử, `pg_advisory_xact_lock`, khóa `FOR UPDATE`, và phân quyền cột tối thiểu cho role `force_app` (`scripts/migrate.mjs`).
4. **Quy trình kiểm chứng đa tầng & phát hiện lỗi sớm trong từng lát cắt:**
   - Các vòng review 3 lớp ở `US-01/02` và `US-03/04` đã bắt và vá nhiều lỗi tinh vi (như `GET 401` xóa cookie mới, closure unmount khi rời trang đang chờ `201`, parser nhận NUL).

---

## 3. Điểm chưa ổn & Nguyên nhân gốc (Aggregate Findings — Có nguồn dẫn)

1. **Hồi quy xuyên story khi tích hợp vào cùng một màn hình (`DEF-03`, `DEF-04`):**
   - **Nguồn:** PR `#62` (`0c5137e`) chỉnh `src/ui/BtcEvent.tsx:682-700` và thêm `db/migrations/007_undo_check_in.sql` vào `tests/integration/btc-check-in.test.ts:547-550`.
   - **Nguyên nhân:** Khi PR `#62` triển khai `US-09` trên màn `S06` (nơi `US-08` đã gắn nút check-in), nhánh `checked` đã viết đè mất nút disabled `"Xác nhận check-in"` và chuỗi `"không cộng lặp"` (`AC-08.2`), đồng thời trong môi trường triển khai `US-09` lúc đó Docker daemon bị tắt (`spec-gh-53-us-09-undo-check-in.md:87-89`) nên lỗi hồi quy của `US-08` không được phát hiện ngay trước khi merge.
   - **Hệ quả:** Khi chạy hồi quy trên `main` ở PR `#64` (`spec-us-11:233,235`), cả `btc-check-in.test.ts:550` và `btc-check-in.spec.ts:123` đều fail trên `main`.
2. **E2E chạy nối tiếp chia sẻ cùng rate-limiter tiến trình (`DEF-05`):**
   - **Nguồn:** `tests/e2e/btc-registrations.spec.ts:69` & `tests/e2e/btc-export.spec.ts:73` so với `tests/e2e/btc-check-in.spec.ts:53`.
   - **Nguyên nhân:** `btcLimiter` giới hạn 30 lượt/phút trên toàn tiến trình Next.js; `btc-check-in.spec.ts` đã khắc phục bằng helper `openBtcSession` trực tiếp trên DB `_test`, nhưng `btc-registrations.spec.ts` và `btc-export.spec.ts` vẫn gọi OTP login qua API, dẫn đến vượt ngưỡng 30 lượt khi chạy toàn bộ suite.
3. **Tài liệu vận hành/kiểm thử bị tụt lại sau tốc độ code Tuần 4 (`DEF-07`):**
   - **Nguồn:** `README.md:3`, `docs/05-execution/current-sprint-or-phase.md:10`, `docs/01-product/acceptance-criteria.md:167-194`, `docs/03-ui-ux/screen-specs.md:41` tại `c8be2ce`.
   - **Nguyên nhân:** Các PR `#59`–`#64` tập trung vào code và file `spec-us-*.md` cục bộ mà bỏ qua bước cập nhật lại các file sở hữu trong `docs/` và chưa tạo sớm tài liệu của Tuần 5–6 (`#65`, `#66`).
4. **Thiếu ca E2E riêng cho `US-10` (`DEF-06`) và thiếu xác minh thực địa VSC (`OQ-01…10`):**
   - **Nguồn:** Danh sách `tests/e2e/` ở `c8be2ce` và `docs/01-product/evidence-and-traceability.md`.
   - **Nguyên nhân:** `US-10` kiểm chứng bằng unit/integration và phần UI dùng chung trong `btc-export.spec.ts`, chưa có kịch bản E2E riêng kiểm 5 thẻ số liệu, mẫu số 0 và lỗi `503` trên `BtcReportView`. Về mặt discovery, nhóm chưa tiếp cận được đại diện chính thức của VSC nên `OQ-01…10` vẫn mở.

---

## 4. Action Items (Cụ thể, có chủ sở hữu & điều kiện hoàn thành)

| ID | Hành động cải tiến | Chủ sở hữu đề xuất | Hiện vật / Kiểm chứng |
| --- | --- | --- | --- |
| **AI-01** | Khôi phục nút disabled `"Xác nhận check-in"` + thông báo `"không cộng lặp"` trên `S06` (`BtcEvent.tsx`), sửa test cột gốc `audit_entries` (`btc-check-in.test.ts:550`), đồng nhất `openBtcSession` cho E2E BTC, và bổ sung `btc-summary.spec.ts`. | BA/QA Lead + Owner tích hợp | Đã thực hiện trên nhánh `docs/syllabus-alignment-ba-qa`; cần chạy full suite trên Docker DB `_test` để xác nhận pass 100%. |
| **AI-02** | Bắt buộc chạy trọn bộ hồi quy (`test:integration` + `test:e2e`) trên DB `_test` (hoặc CI workflow) trước khi merge PR bất kỳ; không merge PR chỉ chạy được unit test mà chưa rõ trạng thái integration/E2E. | Owner tích hợp (`TV01`) | Thiết lập bước kiểm tra bắt buộc trong PR checklist (`coding-and-testing-rules.md`). |
| **AI-03** | Cập nhật đồng bộ `docs/` và bảng AC-to-Test trong cùng PR mỗi khi merge story; không để `current-sprint-or-phase.md` và `acceptance-criteria.md` tụt quá 1 PR. | BA Lead & tác giả PR | Đã đồng bộ cho `US-01…11` trên nhánh `docs/syllabus-alignment-ba-qa`. |
| **AI-04** | Hoàn tất các đầu ra ngoài repo trước ngày báo cáo: chạy Docker test full, deploy staging (nếu yêu cầu URL), thử nghiệm UAT có ghi nhận phản hồi thật, và hoàn thiện slide + video backup. | Nhóm phụ trách `#65`, `#66` & cả nhóm | Theo danh mục tại `docs/05-execution/syllabus-audit-week-1-6.md` mục 3. |
