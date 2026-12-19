---
title: Force — Pha chuẩn bị triển khai
status: active
updated: 2026-12-18
tags: [force, execution]
---

# Pha hiện tại

**Core dev US-01…11 đã hợp nhất trên `origin/main` (`c8be2ce`) cho môi trường dev dữ liệu hư cấu; nhánh `docs/syllabus-alignment-ba-qa` rà soát kiểm toán theo syllabus 6 tuần (`#65`, `#66`) và vá hồi quy sau tích hợp.** `main` hiện có đầy đủ luồng người tham dự US-01…05 (`#44`, `#57`), không gian Ban tổ chức US-06 (`#59`: email + OTP Mailpit, Ban tổ chức/Cộng tác viên, tạo sự kiện, quản lý người dùng), tìm/lọc và chi tiết S06 US-07 (`#60`), check-in một lần US-08 (`#61`, `006_check_in.sql`), hoàn tác có dấu vết US-09 (`#62`, `007_undo_check_in.sql`), tổng hợp số liệu S07 US-10 (`#63`) và xem trước/xuất CSV bất biến US-11 (`#64`). **Kiểm toán ngày 18/12/2026** phát hiện 2 lỗi hồi quy sẵn có trên `main` (`src/ui/BtcEvent.tsx` mất nút check-in disabled + thông báo không cộng lặp khi `checked`; `tests/integration/btc-check-in.test.ts:550` fail vì 2 cột mới của `007_undo_check_in.sql`) và thiếu E2E riêng cho US-10; nhánh `docs/syllabus-alignment-ba-qa` đã vá các lỗi này, chạy `typecheck`, `120/120` unit test, `check-doc-links.py` và `git diff --check` đạt, **chờ chạy lại full `test:integration` + `test:e2e` trên máy có Docker PostgreSQL `_test`**. Chưa có client approval từ VSC, `OQ-01…10` còn mở và chưa mở pilot dữ liệu thật. Xem [kiểm toán 6 tuần](syllabus-audit-week-1-6.md), [truy vết AC-to-test](ac-to-test-traceability.md), [AI Skills Kit BA & QA](../04-engineering-rules/ai-skills-kit-ba-qa.md), [Release Notes & Defect Log (nháp)](release-notes-draft.md), [Usage Guide (nháp)](product-usage-guide-draft.md), [Value Assessment (nháp)](product-value-assessment-draft.md), [Demo cuối kỳ](final-demo-script.md), [Hướng dẫn khu BTC](btc-guide.md) và [Bàn giao/resume](team-handoff.md).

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

1. US-01…04 đã qua kiểm chứng/review kỹ thuật; nhóm tiếp nhận nhánh dev và quyết định PR/merge theo bằng chứng. Story tiếp theo theo dependency là US-05, còn backlog: chốt scope dev/BR-06/OQ-05 và spec trước triển khai; không bootstrap lại ứng dụng. Vai trò TV01 theo hồ sơ cũ không tự xác lập Product Owner hoặc người duyệt nghiệp vụ VSC.
2. OQ-03/04/05 vẫn chặn dùng thật; cờ nhận đăng ký và dữ liệu hư cấu của dev không thay quyết định nghiệp vụ. Không dùng ngày 26/11/CAPACITY6 làm cấu hình thật hoặc mở toàn bộ backlog cùng lúc.
3. US-03/04 đã khóa UX/Data/API dev theo D-08: tự lưu mã, mất mã chưa cấp lại, phiên8 giờ/đăng xuất thu hồi. Trước US-06 hoàn thiện đăng nhập BTC và contract/quyền; không áp vòng đời owner dev cho pilot. [[docs/05-execution/tasks-checklist|Checklist]] giữ task và phạm vi file.

Owner OQ hiện là đề nghị, chưa lời nhận việc. Hồ sơ10 thành viên ở archive (`docs/team/Members.md`); phân công implementation/lane hiện **chưa có**, không suy từ nhiệm vụ nghiên cứu tuần2. Không tự cập nhật GitHub Board.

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
