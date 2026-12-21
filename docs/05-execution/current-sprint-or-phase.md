---
title: Force — Pha chuẩn bị triển khai
status: active
updated: 2026-12-21
tags: [force, execution]
---

# Pha hiện tại

**Core dev US-01…11 đã hoàn tất trên `origin/main` (`c8be2ce`) cho môi trường dev dữ liệu hư cấu; nhánh `docs/syllabus-alignment-ba-qa` (gồm `1543f59`) đã vá hồi quy sau tích hợp, đồng bộ kiểm toán syllabus 6 tuần (`#65`, `#66`) và xác minh pass trọn bộ kiểm thử.** `main` hiện có đầy đủ luồng người tham dự US-01…05 (`#44`, `#57`), không gian Ban tổ chức US-06 (`#59`: email + OTP Mailpit, Ban tổ chức/Cộng tác viên, tạo sự kiện, quản lý người dùng), tìm/lọc và chi tiết S06 US-07 (`#60`), check-in một lần US-08 (`#61`, `006_check_in.sql`), hoàn tác có dấu vết US-09 (`#62`, `007_undo_check_in.sql`), tổng hợp số liệu S07 US-10 (`#63`) và xem trước/xuất CSV bất biến US-11 (`#64`).

**Kết quả kiểm chứng mới nhất trên `docs/syllabus-alignment-ba-qa` (`1543f59` + rebuild `.next`):**
- `npm run typecheck`: **PASS**.
- `npm test`: **`120/120` unit tests PASS** (7 file).
- `npm run test:integration` *(bắt buộc dùng script có `--env-file=.env.test` trên `force_test` cổng `55433`)*: **`86/86` integration tests PASS** (sau fix `btc-check-in.test.ts` cột `007` và fixture `force-other`).
- `npm run build` rồi `npm run test:e2e` *(bắt buộc rebuild `.next` trước E2E)*: **`62/62` Playwright E2E tests PASS** (gồm bản vá `AC-08.2` trên `src/ui/BtcEvent.tsx` và 2 ca mới `tests/e2e/btc-summary.spec.ts` cho `US-10`).

Chưa có client approval từ VSC, `OQ-01…10` còn mở và chưa mở pilot dữ liệu thật. Xem [kiểm toán 6 tuần](syllabus-audit-week-1-6.md), [truy vết AC-to-test](ac-to-test-traceability.md), [AI Skills Kit BA & QA](../04-engineering-rules/ai-skills-kit-ba-qa.md), [Release Notes & Defect Log (nháp)](release-notes-draft.md), [Usage Guide (nháp)](product-usage-guide-draft.md), [Value Assessment (nháp)](product-value-assessment-draft.md), [Demo cuối kỳ](final-demo-script.md), [Hướng dẫn khu BTC](btc-guide.md) và [Bàn giao/resume](team-handoff.md).

## Ba mức công việc

| Mức | Có thể bắt đầu khi | Giới hạn hiện tại |
| --- | --- | --- |
| UI/miền với fixture | Chọn story và ghi giả định rõ | Dùng hướng UX hiện hành, đối chiếu DX; chưa dữ liệu/auth/email/QR/camera thật |
| Core môi trường dev | Chốt scope/BR/AD của story; OQ-02 stack/starter; khóa contract và UX liên quan | Pin dependency/lệnh thực; không gọi dev là client pilot |
| Pilot/VSC/dữ liệu thật | Có xác nhận client, quyền/nghiệp vụ/dữ liệu và điều kiện vận hành trong OQ tác động | Hiện chưa đủ bằng chứng đóng các OQ; không tự công khai/thu dữ liệu thật |

## Thứ tự giá trị và dependency

- **E-01:** sinh viên đăng ký/biết trạng thái — US-01→02→03→04→05.
- **E-02:** BTC đối chiếu tại cửa — US-06 phụ thuộc US-02, rồi07→08→09.
- **E-03:** tổng hợp/xuất — US-10 phụ thuộc US-08, US-11 phụ thuộc US-10. US-10 không cần chờ undo US-09.

Đây là dependency tối thiểu của story; có thể triển khai tuần tự E-01→E-02→E-03 để giảm phối hợp. Không chia sprint thành phân tích→code→test hoặc database→API→UI. Bootstrap tối thiểu ở US-01 sau chốt stack; Event ở01, Registration/receipt/audit ở02, membership ở06.

## Việc cần chốt tiếp

1. **Core dev `US-01…11` đã hoàn tất trên `origin/main` (`c8be2ce`) và đã xác minh pass trọn bộ kiểm thử trên nhánh `docs/syllabus-alignment-ba-qa` (`1543f59` + rebuild `.next`).** Việc kỹ thuật còn lại là review/merge PR nhánh này vào `main` và cập nhật trạng thái Issue/PR (`#65`, `#66`) trên GitHub Project Board.
2. **Ranh giới kiểm thử & môi trường:** Khi chạy lại kiểm thử cục bộ trên DB `_test` (cổng `55433`), bắt buộc dùng `npm run test:integration` (đã gắn `--env-file=.env.test`) và chạy `npm run build` trước `npm run test:e2e` để tránh Playwright chạy `.next` cũ.
3. **Cổng mở pilot / ngoài repo:** `OQ-01…10` vẫn giữ nguyên trạng thái mở; chưa có client approval từ VSC, chưa có UAT thật, baseline KPI, hoặc bản deploy công khai. Cần hoàn thiện thêm AI Skills Kit cho PO & Developer ([mục 4 trong ai-skills-kit-ba-qa.md](../04-engineering-rules/ai-skills-kit-ba-qa.md)) và slide thuyết trình/video demo dự phòng trước buổi báo cáo cuối kỳ.

Owner OQ hiện là đề nghị, chưa lời nhận việc. Hồ sơ 10 thành viên ở archive (`docs/team/Members.md`); vai trò TV01 theo hồ sơ cũ không tự xác lập Product Owner hoặc người duyệt nghiệp vụ VSC. Không tự cập nhật GitHub Board.

## Giao việc cho coding agent

```text
Dùng bmad-build làm [US-ID / tên] thuộc force-core-2026-11-27.
Đọc AGENTS.md và docs/00-index.md, rồi đúng story/dependency/BR trong
docs/01-product/acceptance-criteria.md; dòng traceability liên quan trong
docs/01-product/evidence-and-traceability.md.
Đọc AD được chấp nhận, Data/API, module boundaries và đúng surface UX.
Phạm vi: [fixture / core dev / pilot + quyết định có nguồn].
OQ đã đóng: [ID + nguồn]; còn mở: [ID + cách giới hạn].
Stack/phiên bản/manifest: [quyết định bootstrap hoặc đường dẫn thật].
Lane và file được sửa: [phạm vi đã nhận]; không đổi shared contract đơn phương.
Đối chiếu DX-01…08 trước kế thừa HTML. Chỉ làm story được giao.
Chứng minh từng AC; báo phần chưa đạt và lệnh kiểm tra thực tế.
Không tự thêm MSSV, QR, waitlist, email, thanh toán hoặc offline sync từ demo.
```

Sau làm dùng [[docs/04-engineering-rules/security-and-dod|DoD]], cập nhật đúng task/contract/decision đã thay đổi. Nếu story còn quá rộng, dùng BMAD spec/splitting theo giá trị và giữ ID, không sinh PRD/architecture/vault song song mới.
