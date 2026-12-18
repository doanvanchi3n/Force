---
title: Force — Tài liệu Tham khảo Kịch bản UAT (Human UAT: Not Performed / Deferred)
status: active
created: 2026-12-18
updated: 2026-12-18
namespace: force-core-2026-11-27
---

# HUMAN-UAT-QUICK-START — Hướng dẫn & Trạng thái UAT

> [!IMPORTANT]
> **Trạng thái theo quyết định D-15 (`2026-12-18`):**
> - **Automated UAT:** 15 scenario mappings in `tests/uat/uat-acceptance.spec.ts` are covered by 4 Playwright test groups; CI runs `#50335466237` (push) and `#50335475436` (PR) on `7aa7cd6` passed. The mappings are not 15 independent test cases.
> - **Human UAT:** **`Not Performed / Deferred`** — người dùng quyết định không thực hiện 15 kịch bản kiểm thử thủ công và không yêu cầu thành viên nhóm thực hiện. Tài liệu này được giữ lại làm hướng dẫn tham khảo nếu dự án mở lại UAT trước khi triển khai Pilot dữ liệu thật.
> - Theo D-15, không khởi chạy các bước hoặc thu thập dữ liệu UAT theo tài liệu này trong đợt hiện tại.

---

## 1. Runbook tham khảo — Local Docker Demo

Các lệnh bên dưới chỉ khởi chạy demo cục bộ và nạp dữ liệu mẫu nếu được chọn cho showcase; không thực hiện Human UAT. `npm run db:demo` ghi thêm dữ liệu mẫu vào DB dev và cập nhật nội dung sự kiện demo.
```bash
cp .env.example .env.local
docker compose up -d --wait db mail
npm ci
npm run db:migrate && npm run db:seed && npm run db:demo
npm run db:btc:admin -- --email ngan@example.com --name "Ngân"
npm run build && npm run start
```

- **Ứng dụng Web:** `http://127.0.0.1:3000` · **Mailpit OTP:** `http://127.0.0.1:8025`
- **Tài khoản mẫu:** Admin/BTC `ngan@example.com`; CTV `hoang.nam@example.com`, `thu.ha@example.com`; Student tự đăng ký tại `/events/force-dev/register`.

---

## 2. Danh sách 15 kịch bản tham khảo (Automated coverage: passed · Human: Not Performed / Deferred)

| UAT ID | Vai trò | Kịch bản | Automated UAT | Human UAT |
| --- | --- | --- | --- | --- |
| `UAT-ST-01` | Student | Xem sự kiện desktop & mobile 360px, múi giờ UTC+07:00 | **Passed** | **Not Performed / Deferred** |
| `UAT-ST-02` | Student | Validation giữ tên khi lỗi, gửi đăng ký thành công | **Passed** | **Not Performed / Deferred** |
| `UAT-ST-03` | Student | Giữ mã riêng 256-bit, xác nhận lưu ngoài tab, mở S03 | **Passed** | **Not Performed / Deferred** |
| `UAT-ST-04` | Student | Tra cứu ở tab ẩn danh, nhập sai mã không lộ PII | **Passed** | **Not Performed / Deferred** |
| `UAT-ST-05` | Student | Dialog hủy → `Escape` giữ nguyên → xác nhận `Đã hủy` | **Passed** | **Not Performed / Deferred** |
| `UAT-EO-01` | Event Organizer | Đăng nhập BTC qua Email + OTP 6 số | **Passed** | **Not Performed / Deferred** |
| `UAT-EO-02` | Event Organizer | Tìm kiếm, lọc trạng thái, vào chi tiết & quay lại giữ filter | **Passed** | **Not Performed / Deferred** |
| `UAT-EO-03` | Event Organizer | Xem báo cáo tổng hợp BR-12 (`total`, `active`, `%`) | **Passed** | **Not Performed / Deferred** |
| `UAT-EO-04` | Event Organizer | Xem trước & tải tệp CSV UTF-8 4 cột khớp snapshot | **Passed** | **Not Performed / Deferred** |
| `UAT-AD-01` | Administrator | Tạo sự kiện mới & kiểm tra trang công khai | **Passed** | **Not Performed / Deferred** |
| `UAT-AD-02` | Administrator | Thêm Cộng tác viên, gán sự kiện & quyền chi tiết | **Passed** | **Not Performed / Deferred** |
| `UAT-AD-03` | Administrator | Khóa tài khoản đang mở phiên → phiên bị chặn | **Passed** | **Not Performed / Deferred** |
| `UAT-CO-01` | Collaborator | Chỉ thấy sự kiện được giao, bị chặn `/btc/users` & `/new` | **Passed** | **Not Performed / Deferred** |
| `UAT-CO-02` | Collaborator | Check-in một lần chuyển sang `Đã tham dự` | **Passed** | **Not Performed / Deferred** |
| `UAT-CO-03` | Collaborator | Hoàn tác check-in có lý do 1–300 ký tự & lưu audit | **Passed** | **Not Performed / Deferred** |
