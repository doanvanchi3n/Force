---
title: Force — Kịch bản, Đối chiếu Automation & Kết quả UAT (UAT Results)
status: active
created: 2026-12-18
updated: 2026-12-18
namespace: force-core-2026-11-27
---

# UAT Results — Nghiệm thu Người dùng Dự án Force

> [!IMPORTANT]
> **Phân biệt trạng thái kiểm thử (Cập nhật theo quyết định D-15 ngày `2026-12-18`):**
> - **Automated UAT — Completed (`15/15 Passed`):** Toàn bộ `15/15` kịch bản nghiệp vụ đã được thực thi trực tiếp end-to-end trong `tests/uat/uat-acceptance.spec.ts` (`npm run test:uat` với `playwright.uat.config.ts` khởi chạy server độc lập; đã chạy kiểm chứng **3 lần độc lập** `9.7s–12.2s` và xác nhận xanh trên GitHub Actions CI `#50293935439`), đồng thời phát hiện và sửa lỗi `DEF-06` trong `src/ui/BtcEvent.tsx`.
> - **Human UAT — Not Performed / Deferred:** Theo quyết định của người dùng ngày `2026-12-18` (`D-15`), không thực hiện 15 kịch bản kiểm thử thủ công và không yêu cầu thành viên nhóm chạy UAT thủ công. Không tạo dữ liệu CSAT/feedback giả và không đánh dấu `PASS` cho phần Human UAT.

## 1. Bảng Tổng hợp Trạng thái UAT

| Vai trò (Role) | Số lượng kịch bản | Automated UAT | Human UAT |
| --- | --- | --- | --- |
| **Student (Sinh viên)** | 5 (`UAT-ST-01`…`05`) | **5/5 Completed (Passed)** | **Not Performed / Deferred** |
| **Event Organizer (Ban tổ chức)** | 4 (`UAT-EO-01`…`04`) | **4/4 Completed (Passed)** | **Not Performed / Deferred** |
| **Administrator (Quản trị viên BTC)** | 3 (`UAT-AD-01`…`03`) | **3/3 Completed (Passed)** | **Not Performed / Deferred** |
| **Collaborator (Cộng tác viên)** | 3 (`UAT-CO-01`…`03`) | **3/3 Completed (Passed)** | **Not Performed / Deferred** |
| **Tổng cộng** | **15** | **15/15 Completed (Passed)** | **Not Performed / Deferred** |

---

## 2. Bảng Mapping UAT Scenarios ↔ Automated Tests

| UAT ID | Story / AC | Kịch bản kiểm thử | Automated Test Bao phủ (Đã Passed 18/12/2026) | Trạng thái Human UAT |
| --- | --- | --- | --- | --- |
| `UAT-ST-01` | US-01 | Xem chi tiết sự kiện, múi giờ UTC+07:00, đóng/mở, 360px/zoom 200% | `tests/e2e/registration.spec.ts` (ca 1–3) | **Pending UAT** |
| `UAT-ST-02` | US-02 | Validation giữ dữ liệu khi lỗi, gửi đăng ký hợp lệ | `tests/e2e/registration.spec.ts` (ca 1, 4–5) & `tests/integration/registration.test.ts` | **Pending UAT** |
| `UAT-ST-03` | US-03 | Sao chép mã riêng 256-bit, xác nhận lưu ngoài tab, mở S03 | `tests/e2e/owner-access.spec.ts` (ca 1, 7) | **Pending UAT** |
| `UAT-ST-04` | US-04 | Tra cứu lại hồ sơ ở tab ẩn danh, nhập sai mã không lộ PII | `tests/e2e/owner-access.spec.ts` (ca 2, 4) | **Pending UAT** |
| `UAT-ST-05` | US-05 | Mở dialog hủy → Escape giữ nguyên → xác nhận hủy → Đã hủy | `tests/e2e/cancel.spec.ts` (ca 1–5) | **Pending UAT** |
| `UAT-EO-01` | US-06 | Đăng nhập `/btc/login` qua Email + OTP 6 số (Mailpit) | `tests/e2e/btc-access.spec.ts` (ca 2, 5) | **Pending UAT** |
| `UAT-EO-02` | US-07 | Tìm kiếm tên/email/mã, lọc trạng thái, mở chi tiết giữ filter URL | `tests/e2e/btc-registrations.spec.ts` (ca 1–4) | **Pending UAT** |
| `UAT-EO-03` | US-10 | Xem tab Báo cáo (`/report`), đối chiếu 4 chỉ số & tỷ lệ BR-12 | `tests/e2e/btc-export.spec.ts` & `tests/integration/btc-summary.test.ts` | **Pending UAT** |
| `UAT-EO-04` | US-11 | Xem trước bảng CSV và tải tệp UTF-8 4 cột khớp snapshot | `tests/e2e/btc-export.spec.ts` (ca 1–4) | **Pending UAT** |
| `UAT-AD-01` | D-14 | Tạo sự kiện mới tại `/btc/events/new` và kiểm tra `/events/{mã}` | `tests/e2e/btc-access.spec.ts` (ca 9) | **Pending UAT** |
| `UAT-AD-02` | D-12 | Thêm tài khoản Cộng tác viên tại `/btc/users`, gán sự kiện & quyền | `tests/e2e/btc-access.spec.ts` (ca 8) | **Pending UAT** |
| `UAT-AD-03` | AC-06.2 | Khóa tài khoản thành viên đang đăng nhập → phiên bị từ chối | `tests/e2e/btc-access.spec.ts` (ca 8) & `tests/integration/btc-access.test.ts` | **Pending UAT** |
| `UAT-CO-01` | US-06 | Cộng tác viên chỉ thấy sự kiện được giao, bị chặn `/btc/users` & `/new` | `tests/e2e/btc-access.spec.ts` (ca 2–3, 9) | **Pending UAT** |
| `UAT-CO-02` | US-08 | Check-in một lần chuyển sang `Đã tham dự`, không bấm lặp được | `tests/e2e/btc-check-in.spec.ts` (ca 1–3) | **Pending UAT** |
| `UAT-CO-03` | US-09 | Hoàn tác check-in có lý do 1–300 ký tự, giữ lịch sử audit | `tests/e2e/btc-check-in.spec.ts` (ca 5–7) | **Pending UAT** |

---

## 3. Tài khoản & Dữ liệu Chuẩn bị sẵn cho Phiên UAT (Local Docker)

Khởi động môi trường demo trước khi thử nghiệm:
```bash
docker compose up -d --wait db mail
npm run db:migrate && npm run db:seed && npm run db:demo
npm run db:btc:admin -- --email ngan@example.com --name "Ngân"
npm run build && npm run start
```
- **URL ứng dụng:** `http://127.0.0.1:3000`
- **Hộp thư nhận OTP BTC (Mailpit):** `http://127.0.0.1:8025`
- **Tài khoản thử nghiệm (dữ liệu giả):**
  - **Administrator / Event Organizer:** `ngan@example.com` (đã tạo sẵn, toàn quyền mọi sự kiện).
  - **Collaborator (Cộng tác viên mẫu từ `db:demo`):** `hoang.nam@example.com`, `thu.ha@example.com`.
  - **Student:** Tự đăng ký tại `http://127.0.0.1:3000/events/force-dev/register` bằng tên và email giả bất kỳ (vd: `sv.uat01@example.test`).

---

## 4. Checklist Thực hiện UAT theo Vai trò (Dành cho Người thử)

### A. Student (Sinh viên — US-01 → US-05)
- [ ] **UAT-ST-01:** Mở `/events/force-dev` trên điện thoại (hoặc DevTools 360px) và desktop; kiểm tra lịch `UTC+07:00`, địa điểm, nút đăng ký. → **Pending UAT**
- [ ] **UAT-ST-02:** Nhập sai email để kiểm tra thông báo lỗi giữ dữ liệu; sau đó nhập hợp lệ và gửi đăng ký thành công. → **Pending UAT**
- [ ] **UAT-ST-03:** Sao chép mã riêng 256-bit, tích xác nhận đã lưu mã ngoài tab và mở `/events/force-dev/registration`. → **Pending UAT**
- [ ] **UAT-ST-04:** Mở cửa sổ ẩn danh → `/events/force-dev/lookup`, nhập mã riêng để xem lại hồ sơ; thử nhập sai mã để xác nhận không lộ thông tin. → **Pending UAT**
- [ ] **UAT-ST-05:** Bấm hủy → bấm `Escape` (trạng thái giữ nguyên) → xác nhận hủy → trạng thái chuyển sang `Đã hủy`. → **Pending UAT**

### B. Event Organizer (Ban tổ chức — US-06, US-07, US-10, US-11)
- [ ] **UAT-EO-01:** Vào `/btc/login`, nhập `ngan@example.com`, lấy mã OTP 6 số tại `http://127.0.0.1:8025` để đăng nhập vào `/btc`. → **Pending UAT**
- [ ] **UAT-EO-02:** Vào tab **Người đăng ký**, tìm tên/email/mã, lọc trạng thái, mở **Chi tiết** một hồ sơ rồi quay lại (giữ nguyên bộ lọc). → **Pending UAT**
- [ ] **UAT-EO-03:** Vào tab **Báo cáo**, đối chiếu 4 thẻ số liệu và tỷ lệ tham dự. → **Pending UAT**
- [ ] **UAT-EO-04:** Bấm **Tải tệp CSV**, mở tệp bằng Excel/Google Sheets kiểm tra tiếng Việt UTF-8, đủ 4 cột và khớp bảng xem trước. → **Pending UAT**

### C. Administrator (Quản trị viên BTC — D-12, D-14, US-06)
- [ ] **UAT-AD-01:** Bấm **+ Tạo sự kiện** (`/btc/events/new`), tạo sự kiện thử và mở đường dẫn công khai `/events/{mã}`. → **Pending UAT**
- [ ] **UAT-AD-02:** Vào `/btc/users`, thêm Cộng tác viên mới, gán sự kiện và quyền (`read`, `check_in`). → **Pending UAT**
- [ ] **UAT-AD-03:** Khóa tài khoản thành viên vừa tạo và kiểm tra tài khoản đó không thao tác tiếp được. → **Pending UAT**

### D. Collaborator (Cộng tác viên — US-06, US-08, US-09)
- [ ] **UAT-CO-01:** Đăng nhập bằng tài khoản Cộng tác viên (`hoang.nam@example.com` hoặc tài khoản vừa gán), xác nhận chỉ thấy sự kiện được giao và bị chặn `/btc/users`, `/btc/events/new`. → **Pending UAT**
- [ ] **UAT-CO-02:** Chọn hồ sơ `Đã đăng ký`, bấm **Xác nhận check-in**, kiểm tra chuyển sang `Đã tham dự`. → **Pending UAT**
- [ ] **UAT-CO-03:** Với tài khoản có quyền `undo_check_in`, bấm **Hoàn tác ghi nhận tham dự**, nhập lý do 1–300 ký tự và xác nhận trở về `Đã đăng ký`. → **Pending UAT**

---

## 5. Biểu mẫu Ghi nhận Đánh giá UAT (Dành cho Người kiểm thử)

```text
- Ngày thực hiện UAT: [YYYY-MM-DD]
- Người thực hiện (Tên / Vai trò): [...]
- Môi trường thử (Local Docker / Staging URL): [...]
- Kịch bản đã chạy: [UAT-XX-XX]
- Kết quả thực tế: [Pass / Fail]
- Thời gian hoàn tất trung bình (nếu có đo): [...]
- Mức độ hài lòng (1-5): [...]
- Góp ý / Vấn đề phát hiện (nếu có): [...]
- Chữ ký / Xác nhận: [Pending]
```
