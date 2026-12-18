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
> - **Automated UAT:** Ma trận ghi nhận `15/15` scenario mappings hoàn tất; Playwright runner xác minh bằng `4/4` test groups. Local runs được ghi nhận trước đây; CI push `#50327233350` và PR `#50327245334` trên `7919875` đều thành công. 15 mappings không được tính là 15 test cases độc lập, cũng không phải 15 test cases passed.
> - **Human UAT — Not Performed / Deferred:** Theo D-15 ngày `2026-12-18`, không thực hiện 15 kịch bản thủ công và không yêu cầu thành viên nhóm thực hiện. Không tạo dữ liệu CSAT/feedback giả và không đánh dấu PASS cho tiêu chí bắt buộc Human UAT. Scenario/hướng dẫn bên dưới chỉ để lưu hồ sơ, không phải yêu cầu hành động hiện tại.

## 1. Bảng Tổng hợp Trạng thái UAT

| Vai trò (Role) | Số lượng kịch bản | Automated UAT | Human UAT |
| --- | --- | --- | --- |
| **Student (Sinh viên)** | 5 (`UAT-ST-01`…`05`) | **Automated coverage passed** | **Not Performed / Deferred** |
| **Event Organizer (Ban tổ chức)** | 4 (`UAT-EO-01`…`04`) | **Automated coverage passed** | **Not Performed / Deferred** |
| **Administrator (Quản trị viên BTC)** | 3 (`UAT-AD-01`…`03`) | **Automated coverage passed** | **Not Performed / Deferred** |
| **Collaborator (Cộng tác viên)** | 3 (`UAT-CO-01`…`03`) | **Automated coverage passed** | **Not Performed / Deferred** |
| **Tổng cộng** | **15 mapped scenarios / 4 test groups** | **CI groups passed; scenario mapping covered** | **Not Performed / Deferred** |

---

## 2. Bảng Mapping UAT Scenarios ↔ Automated Tests

| UAT ID | Story / AC | Kịch bản tham khảo (automated coverage) | Automated Test Bao phủ | Trạng thái Human UAT |
| --- | --- | --- | --- | --- |
| `UAT-ST-01` | US-01 | Xem chi tiết sự kiện, múi giờ UTC+07:00, đóng/mở, 360px/zoom 200% | `tests/e2e/registration.spec.ts` (ca 1–3) | **Not Performed / Deferred (D-15)** |
| `UAT-ST-02` | US-02 | Validation giữ dữ liệu khi lỗi, gửi đăng ký hợp lệ | `tests/e2e/registration.spec.ts` (ca 1, 4–5) & `tests/integration/registration.test.ts` | **Not Performed / Deferred (D-15)** |
| `UAT-ST-03` | US-03 | Sao chép mã riêng 256-bit, xác nhận lưu ngoài tab, mở S03 | `tests/e2e/owner-access.spec.ts` (ca 1, 7) | **Not Performed / Deferred (D-15)** |
| `UAT-ST-04` | US-04 | Tra cứu lại hồ sơ ở tab ẩn danh, nhập sai mã không lộ PII | `tests/e2e/owner-access.spec.ts` (ca 2, 4) | **Not Performed / Deferred (D-15)** |
| `UAT-ST-05` | US-05 | Mở dialog hủy → Escape giữ nguyên → xác nhận hủy → Đã hủy | `tests/e2e/cancel.spec.ts` (ca 1–5) | **Not Performed / Deferred (D-15)** |
| `UAT-EO-01` | US-06 | Đăng nhập `/btc/login` qua Email + OTP 6 số (Mailpit) | `tests/e2e/btc-access.spec.ts` (ca 2, 5) | **Not Performed / Deferred (D-15)** |
| `UAT-EO-02` | US-07 | Tìm kiếm tên/email/mã, lọc trạng thái, mở chi tiết giữ filter URL | `tests/e2e/btc-registrations.spec.ts` (ca 1–4) | **Not Performed / Deferred (D-15)** |
| `UAT-EO-03` | US-10 | Xem tab Báo cáo (`/report`), đối chiếu 4 chỉ số & tỷ lệ BR-12 | `tests/e2e/btc-export.spec.ts` & `tests/integration/btc-summary.test.ts` | **Not Performed / Deferred (D-15)** |
| `UAT-EO-04` | US-11 | Xem trước bảng CSV và tải tệp UTF-8 4 cột khớp snapshot | `tests/e2e/btc-export.spec.ts` (ca 1–4) | **Not Performed / Deferred (D-15)** |
| `UAT-AD-01` | D-14 | Tạo sự kiện mới tại `/btc/events/new` và kiểm tra `/events/{mã}` | `tests/e2e/btc-access.spec.ts` (ca 9) | **Not Performed / Deferred (D-15)** |
| `UAT-AD-02` | D-12 | Thêm tài khoản Cộng tác viên tại `/btc/users`, gán sự kiện & quyền | `tests/e2e/btc-access.spec.ts` (ca 8) | **Not Performed / Deferred (D-15)** |
| `UAT-AD-03` | AC-06.2 | Khóa tài khoản thành viên đang đăng nhập → phiên bị từ chối | `tests/e2e/btc-access.spec.ts` (ca 8) & `tests/integration/btc-access.test.ts` | **Not Performed / Deferred (D-15)** |
| `UAT-CO-01` | US-06 | Cộng tác viên chỉ thấy sự kiện được giao, bị chặn `/btc/users` & `/new` | `tests/e2e/btc-access.spec.ts` (ca 2–3, 9) | **Not Performed / Deferred (D-15)** |
| `UAT-CO-02` | US-08 | Check-in một lần chuyển sang `Đã tham dự`, không bấm lặp được | `tests/e2e/btc-check-in.spec.ts` (ca 1–3) | **Not Performed / Deferred (D-15)** |
| `UAT-CO-03` | US-09 | Hoàn tác check-in có lý do 1–300 ký tự, giữ lịch sử audit | `tests/e2e/btc-check-in.spec.ts` (ca 5–7) | **Not Performed / Deferred (D-15)** |

---

## 3. Hướng dẫn môi trường tham khảo (không khởi chạy Human UAT theo D-15)

Các lệnh sau được giữ làm runbook Local Docker; không phải yêu cầu chạy Human UAT hiện tại. Demo chỉ dùng dữ liệu giả.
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

## 4. Danh sách kịch bản tham khảo (Human UAT chưa được thực hiện)

Các kịch bản dưới đây không được đánh dấu PASS hoặc yêu cầu thực hiện theo D-15.

### A. Student (Sinh viên — US-01 → US-05)
- **UAT-ST-01:** Mở `/events/force-dev` trên điện thoại (hoặc DevTools 360px) và desktop; kiểm tra lịch `UTC+07:00`, địa điểm, nút đăng ký. → **Not Performed / Deferred (D-15)**
- **UAT-ST-02:** Nhập sai email để kiểm tra thông báo lỗi giữ dữ liệu; sau đó nhập hợp lệ và gửi đăng ký thành công. → **Not Performed / Deferred (D-15)**
- **UAT-ST-03:** Sao chép mã riêng 256-bit, tích xác nhận đã lưu mã ngoài tab và mở `/events/force-dev/registration`. → **Not Performed / Deferred (D-15)**
- **UAT-ST-04:** Mở cửa sổ ẩn danh → `/events/force-dev/lookup`, nhập mã riêng để xem lại hồ sơ; thử nhập sai mã để xác nhận không lộ thông tin. → **Not Performed / Deferred (D-15)**
- **UAT-ST-05:** Bấm hủy → bấm `Escape` (trạng thái giữ nguyên) → xác nhận hủy → trạng thái chuyển sang `Đã hủy`. → **Not Performed / Deferred (D-15)**

### B. Event Organizer (Ban tổ chức — US-06, US-07, US-10, US-11)
- **UAT-EO-01:** Vào `/btc/login`, nhập `ngan@example.com`, lấy mã OTP 6 số tại `http://127.0.0.1:8025` để đăng nhập vào `/btc`. → **Not Performed / Deferred (D-15)**
- **UAT-EO-02:** Vào tab **Người đăng ký**, tìm tên/email/mã, lọc trạng thái, mở **Chi tiết** một hồ sơ rồi quay lại (giữ nguyên bộ lọc). → **Not Performed / Deferred (D-15)**
- **UAT-EO-03:** Vào tab **Báo cáo**, đối chiếu 4 thẻ số liệu và tỷ lệ tham dự. → **Not Performed / Deferred (D-15)**
- **UAT-EO-04:** Bấm **Tải tệp CSV**, mở tệp bằng Excel/Google Sheets kiểm tra tiếng Việt UTF-8, đủ 4 cột và khớp bảng xem trước. → **Not Performed / Deferred (D-15)**

### C. Administrator (Quản trị viên BTC — D-12, D-14, US-06)
- **UAT-AD-01:** Bấm **+ Tạo sự kiện** (`/btc/events/new`), tạo sự kiện thử và mở đường dẫn công khai `/events/{mã}`. → **Not Performed / Deferred (D-15)**
- **UAT-AD-02:** Vào `/btc/users`, thêm Cộng tác viên mới, gán sự kiện và quyền (`read`, `check_in`). → **Not Performed / Deferred (D-15)**
- **UAT-AD-03:** Khóa tài khoản thành viên vừa tạo và kiểm tra tài khoản đó không thao tác tiếp được. → **Not Performed / Deferred (D-15)**

### D. Collaborator (Cộng tác viên — US-06, US-08, US-09)
- **UAT-CO-01:** Đăng nhập bằng tài khoản Cộng tác viên (`hoang.nam@example.com` hoặc tài khoản vừa gán), xác nhận chỉ thấy sự kiện được giao và bị chặn `/btc/users`, `/btc/events/new`. → **Not Performed / Deferred (D-15)**
- **UAT-CO-02:** Chọn hồ sơ `Đã đăng ký`, bấm **Xác nhận check-in**, kiểm tra chuyển sang `Đã tham dự`. → **Not Performed / Deferred (D-15)**
- **UAT-CO-03:** Với tài khoản có quyền `undo_check_in`, bấm **Hoàn tác ghi nhận tham dự**, nhập lý do 1–300 ký tự và xác nhận trở về `Đã đăng ký`. → **Not Performed / Deferred (D-15)**

---

## 5. Biểu mẫu lưu trữ (không thu thập theo D-15)

Biểu mẫu được giữ để bảo toàn cấu trúc hồ sơ; không gửi, yêu cầu điền hoặc tạo dữ liệu cho lần bàn giao hiện tại.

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
