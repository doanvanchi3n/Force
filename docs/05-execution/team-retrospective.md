---
title: Force — Tổng kết Nhóm (Team Retrospective)
status: active
created: 2026-12-18
updated: 2026-12-18
namespace: force-core-2026-11-27
---

# Team Retrospective — Dự án Force

Báo cáo này tổng hợp các sự kiện thực tế có bằng chứng từ lịch sử Git (`main` tại `c8be2ce`, nhánh `docs/final-delivery-handoff` và PR `#44`, `#57`–`#64`, `#67`). Phần ý kiến cá nhân của các thành viên giữ nguyên trạng thái **`Pending Team Input`**.

---

## 1. Số liệu Lịch sử Git Thực tế (Trên `main` đến `c8be2ce`)

- **Số Pull Requests Core Dev đã hợp nhất:** `9` PRs (`#44`, `#57`, `#58`, `#59`, `#60`, `#61`, `#62`, `#63`, `#64`) triển khai trọn vẹn `US-01` → `US-11` và migrations `001`–`007`.
- **Phạm vi đóng góp theo `git shortlog -sn main`:** Ghi nhận các tài khoản Git tham gia đóng góp tài liệu, prototype và mã nguồn xuyên suốt 6 tuần (`DoanVanChien_23IT.EB013`/`vanchi3n`, `kimngan1805`/`Nguyễn Ánh Kim Ngân`, `phutrong0912`/`Pham Nguyen Phu Trong`, `qa5011`, `Nguyen Duc Phuc`/`DUCPHUC1612`, `HoangPhanHa23ITEB028`, `Huỳnh Văn Lợi`, `imduw`, `quynh nhi`, `Thuận`, `Lê Quang Anh`).
- *(Lưu ý: Không dùng số lượng commit đơn lẻ để đánh giá năng lực cá nhân vì nhiều thành viên ghép cặp hoặc chuẩn hóa tài liệu qua PR gộp.)*

---

## 2. What Went Well (Điểm làm tốt — có bằng chứng)

- **Triển khai tuần tự theo giá trị (E-01 → E-02 → E-03):** Hoàn thành trọn vẹn 11 User Stories (`US-01` đến `US-11`) từ PR `#44` đến `#64` mà không phải bootstrap lại kiến trúc.
- **Kỷ luật kiến trúc & bảo mật:** Phân tách rõ `contracts` → `domain` → `application` → `infrastructure` → `ui`; tách quyền DB `force_admin` / `force_app`; xử lý race condition (`FOR UPDATE`, `REPEATABLE READ`), idempotency (`requestKey`) và chống CSV formula injection.
- **Độ phủ kiểm thử tự động & CI:** Xây dựng được `120` Unit, `86` Integration, `60` E2E và workflow `.github/workflows/ci.yml` chạy tự động trên GitHub Actions.

## 3. What Went Wrong (Điểm gặp vướng mắc — có bằng chứng)

- **Tài liệu bị trễ nhịp so với mã nguồn (`DEF-01`):** Khi các PR `#59`–`#64` merge liên tiếp (09/12–12/12), `README.md`, `current-sprint-or-phase.md` và `tasks-checklist.md` không được cập nhật đồng thời.
- **Thiếu CI/CD và trễ fixture test (`DEF-02`):** Trước PR `#67` chưa có `.github/workflows/ci.yml`, dẫn đến 3 điểm trễ fixture/assertion sau migration `007` & US-09 không được phát hiện sớm khi merge.
- **PR cũ còn tồn đọng:** PR #43 (`feat/tv03-huynh-thanh-thuan`, từ 27/11) vẫn đang mở sau khi kho đã tái cấu trúc ngày 01/12.

## 4. What Could Be Improved & Lessons Learned

- **Đồng bộ tài liệu & chạy CI bắt buộc trước merge:** Mỗi PR phải qua `.github/workflows/ci.yml` (Lint, Typecheck, Unit, Integration, Build, Link check, E2E) và cập nhật trạng thái trong `docs/`.
- **Cách ly tài nguyên kiểm thử:** Khi endpoint có rate limiter (`btcLimiter` 30 req/phút), các spec E2E không kiểm tra login nên tạo phiên DB trực tiếp thay vì lặp lại luồng OTP.
- **Tách rõ phạm vi Dev (dữ liệu giả) và Pilot (dữ liệu thật):** Giữ kỷ luật không tự ý đóng `OQ-01…10` giúp tránh rủi ro pháp lý và vận hành.

## 5. Action Items

| # | Hành động đề xuất | Chủ sở hữu | Trạng thái |
| --- | --- | --- | --- |
| AI-1 | Chạy kiểm thử tự động qua GitHub Actions CI & hoàn tất E2E 60/60 | Nhóm kỹ thuật | **Completed (PR #67)** |
| AI-2 | Bổ sung 12 ảnh chụp giao diện thực tế vào Usage Guide & Presentation | Nhóm kỹ thuật | **Completed (PR #67)** |
| AI-3 | Chạy Automated UAT (15/15) & ghi nhận hoãn Human UAT (D-15) | Agent / Người dùng | **Automated Completed · Human Deferred** |
| AI-4 | Thu thập ý kiến cá nhân thành viên vào mục 6 bên dưới | Toàn bộ thành viên | **Pending Team Input** |
| AI-5 | Chốt Release Version, xử lý PR #43 và đóng Issues #65, #66 | Nhóm / Lead | **Needs Human Approval** |

---

## 6. Ý kiến Thành viên (Team Member Reflections — `Pending Team Input`)

Mỗi thành viên điền trực tiếp 3 dòng sau khi review PR #67:

```text
- Thành viên / Vai trò trong nhóm: [...]
- Điều hài lòng nhất trong 6 tuần làm việc: [...]
- Khó khăn gặp phải & đề xuất cải thiện cho dự án sau: [...]
- Trạng thái xác nhận: [Pending Team Input]
```
