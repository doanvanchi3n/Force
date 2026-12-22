---
title: Force — Checklist triển khai
status: active
namespace: force-core-2026-11-27
updated: 2026-12-18
tags: [force, tasks]
---

# Checklist theo story

Toàn bộ **US-01…11** đã được triển khai core dev dữ liệu hư cấu và hợp nhất lên `origin/main` (`c8be2ce`, PR `#44`, `#57`–`#64`). Nhánh `docs/syllabus-alignment-ba-qa` bổ sung bản vá hồi quy (`DEF-03`..`DEF-06`), bảng [AC-to-Test](ac-to-test-traceability.md), [kiểm toán 6 tuần](syllabus-audit-week-1-6.md) và các tài liệu `#65`/`#66`; checkbox story giữ mở đến khi chạy lại trọn bộ `test:integration` + `test:e2e` trên Docker `_test`, merge nhánh và rà soát nghiệm thu cuối kỳ (vẫn chưa phải client approval từ VSC). AC/BR không chép lại: đọc [[docs/01-product/acceptance-criteria|Acceptance criteria]], [[docs/01-product/evidence-and-traceability|Traceability]], [[docs/05-execution/decision-log|OQ]] và surface tương ứng.

## Trước khởi công

- [x] **T-00 — Khóa lát cắt US-01/02:** core dev dữ liệu giả, BR/AD và giới hạn OQ theo quyết định trực tiếp D-05/07; chưa pilot.
- [x] **T-01 — Bootstrap US-01/02:** manifest/lockfile/Compose và lệnh setup/kiểm tra thật trong README; hai migration Event rồi Registration/audit/receipt. Auth BTC chờ US-06; không tạo schema story sau.
- [x] **T-02 — Khóa phần dùng chung trước chia lane (`#58`, `5d27e69`):** đã khóa DTO/lỗi/quyền (`authorizeBtcRequest`), file boundaries và UX quyền BTC trước các story US-07…11.

## E-01 — Đăng ký và theo dõi

- [ ] **US-01 — Xem sự kiện.** Đã merge `main` (`#44`). Dependency: không. Surface S01; BR-01; AD-1/6/8. OQ-02 trước bootstrap, OQ-04 trước nhận thật. Pass: AC-01.1…3.
- [ ] **US-02 — Một đăng ký hợp lệ.** Đã merge `main` (`#44`). Dependency: US-01. S02; BR-01/02/03/10/11/14; AD-1/2/3/5/6/8. OQ-03/04/05. Pass: AC-02.1…5.
- [ ] **US-03 — Kết quả và quyền riêng.** Đã merge `main` (`#44`). Dependency: US-02. S03; BR-04/05/11/14; AD-2/5/6. OQ-06. Pass: AC-03.1…3.
- [ ] **US-04 — Tìm lại riêng.** Đã merge `main` (`#44`). Dependency: US-03. S04→03; BR-05/11/14; AD-4/5/6. OQ-06. Pass: AC-04.1…3.
- [ ] **US-05 — Hủy đăng ký.** Đã merge `main` (`#57`, `e9e1bcd`, `004_cancel.sql`). Dependency: US-04. S03/dialog; BR-05/06/10/11; AD-2/3/5. OQ-05. Pass: AC-05.1…3.

## E-02 — Đối chiếu tại cửa

- [ ] **US-06 — Quyền BTC.** Đã merge `main` (`#59`, `c5dc5da`, `005_btc_access.sql`, D-09…14). Dependency: US-02. BR-09/14; AD-4/6/8. OQ-02/07. Pass: AC-06.1…3.
- [ ] **US-07 — Tìm và lọc.** Đã merge `main` (`#60`, `1920a27`). Dependency: US-06. S05/06; BR-09/11/14; AD-1/4/6. Pass: AC-07.1…3.
- [ ] **US-08 — Check-in một lần.** Đã merge `main` (`#61`, `41f4ada`, `006_check_in.sql`); đã vá hồi quy S06 & test `006+007` trên nhánh `docs/syllabus-alignment-ba-qa`, chờ rerun `_test`. Dependency: US-07. S06; BR-07/09/10/11; AD-1/2/3/4/6. OQ-07/09. Pass: AC-08.1…4.
- [ ] **US-09 — Hoàn tác có dấu vết.** Đã merge `main` (`#62`, `3b0ca7b`, `007_undo_check_in.sql`). Dependency: US-08. S06/dialog; BR-08/09/10/11; AD-2/3/4. OQ-07. Pass: AC-09.1…3.

## E-03 — Tổng hợp và báo cáo

- [ ] **US-10 — Đối chiếu số liệu.** Đã merge `main` (`#63`, `908a6bd`); đã bổ sung E2E `btc-summary.spec.ts` trên nhánh `docs/syllabus-alignment-ba-qa`, chờ rerun `_test`. Dependency: US-08. S07; BR-09/10/12; AD-1/4/7. Pass: AC-10.1…3.
- [ ] **US-11 — Đúng tệp đã preview.** Đã merge `main` (`#64`, `c8be2ce`). Dependency: US-10. S07; BR-09/11/13/14; AD-4/6/7/8. OQ-08/10. Pass: AC-11.1…3.

## Lane có thể tách sau T-02

Đây là phân vùng **đề xuất** khi một story có nhiều người làm, không cho phép chạy mọi story cùng lúc. Chọn người nhận thực tế rồi mới bắt đầu; mỗi story vẫn cần owner tích hợp để nghiệm thu xuyên tầng.

| Lane | Phạm vi file dự kiến, không chồng lane khác | Tiêu chí pass trước tích hợp |
| --- | --- | --- |
| I — Tích hợp/chung | `app/**`, `src/contracts/**`, manifest/lockfile/config runtime; cập nhật task/tài liệu chung | Chốt contract, ghép UI/use case, lệnh thật; là người duy nhất sửa dependency/routes/contracts chung |
| U — UI | `src/ui/**`, `tests/ui/**` | Component/state theo contract/fixture đã khóa; keyboard/mobile/AC UI; không tự thêm backend/đổi DTO |
| D — Miền/dữ liệu | `src/domain/**`, `src/application/**`, `src/infrastructure/**`, migration đã chọn, `tests/domain/**`, `tests/integration/**` | Rule/state/quyền/transaction/receipt/audit đạt kiểm tra thật; không tự đổi contract chung |
| Q — Kiểm chứng luồng | `tests/api/**`, `tests/e2e/**` | Ca quyền/lỗi/đồng thời/luồng AC dựa contract đã khóa; fixture/harness chung chỉ đề nghị I thay |

`app/`, `src/`, `tests/unit/`, `tests/integration/` và `tests/e2e/` đã tồn tại cho US-01/02; `tests/ui/`, `tests/api/`, `tests/domain/` ở bảng chỉ là vị trí dự kiến khi thực sự cần. Lane U/D/Q không sửa `app/`, contracts, manifest hoặc cùng fixture chung. Thay shared contract phải dừng phần phụ thuộc, owner I ghi quyết định/cập nhật trước tiếp tục. Task checklist và decision log chỉ owner I cập nhật trong đợt, tránh xung đột trạng thái.

## Sau mỗi lát cắt

- [ ] Từng AC có evidence, lệnh thực tế và phần chưa đạt; kiểm [[docs/04-engineering-rules/security-and-dod|DoD]].
- [ ] Đồng bộ contract/UX/task/decision thay đổi; link check/diff check pass; không tạo thêm bộ spec/vault toàn dự án.
- [ ] Review/merge theo quy trình thật rồi mới đánh dấu Done; GitHub Board không tự được cập nhật từ tệp này.
