---
title: Force — Pha chuẩn bị triển khai
status: active
updated: 2026-12-18
tags: [force, execution]
---

# Pha hiện tại

**Core dev US-01…US-11 đã hợp nhất đầy đủ trên `main` (`c8be2ce`, sau PR #64 `feat/us-11-export-dev`).** Người dùng đã chọn Next.js + TypeScript + PostgreSQL và dữ liệu giả (D-05/06). `main` đã có trọn vẹn luồng người tham dự (US-01…05: xem sự kiện → create/replay → giữ mã riêng → S04 đổi cookie 8 giờ → S03 đọc/hủy/logout theo D-07/08) và khu Ban tổ chức (US-06…11: đăng nhập email + OTP qua Mailpit, Ban tổ chức/Cộng tác viên, quản lý người dùng, tạo sự kiện, tìm/lọc, check-in `FOR UPDATE`, hoàn tác check-in có lý do/audit, báo cáo tổng hợp BR-12 và xem trước/xuất CSV UTF-8 snapshot `REPEATABLE READ`). Ngày `2026-12-18`, đợt Finalization đã kiểm chứng `npm ci`, `lint`, `typecheck`, `120/120` unit tests và `npm run build` đều đạt; Integration & E2E trên máy kiểm toán đang chờ khởi động Docker (`db-test`) và thực hiện UAT/phê duyệt nhóm (`OQ-01…10`). Chi tiết tại [FINALIZATION-AUDIT](FINALIZATION-AUDIT.md), [FINAL-DELIVERY-STATUS](FINAL-DELIVERY-STATUS.md) và [Test Execution Report](test-execution-report.md). Không có sprint/deadline nhóm cam kết hoặc pilot được duyệt. [Hướng dẫn sử dụng](product-usage-guide.md) và [Deployment Guide](deployment-guide.md) sẵn sàng cho bàn giao. [Bàn giao/resume](team-handoff.md) hướng dẫn thành viên tiếp quản; manifest/lockfile/Compose và [README](../../README.md) giữ cấu hình/lệnh thực tế.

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
