---
title: Force — Kịch bản & Kết quả UAT (UAT Results)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# UAT Results — Nghiệm thu Người dùng Dự án Force

> [!IMPORTANT]
> Chưa có phiên UAT thực tế nào với người dùng cuối được ghi nhận trong repository. Tất cả các kịch bản dưới đây được chuẩn bị sẵn sàng cho 4 nhóm vai trò và giữ trạng thái **`Pending UAT`** — tuyệt đối không tự đánh dấu Passed hoặc Approved.

## 1. Bảng Tổng hợp Trạng thái UAT

| Vai trò (Role) | Số lượng kịch bản | Passed | Failed | Pending UAT | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| **Student (Sinh viên)** | 5 (`UAT-ST-01`…`05`) | 0 | 0 | 5 | **Pending UAT** |
| **Event Organizer (Ban tổ chức)** | 4 (`UAT-EO-01`…`04`) | 0 | 0 | 4 | **Pending UAT** |
| **Administrator (Quản trị viên BTC)** | 3 (`UAT-AD-01`…`03`) | 0 | 0 | 3 | **Pending UAT** |
| **Collaborator (Cộng tác viên)** | 3 (`UAT-CO-01`…`03`) | 0 | 0 | 3 | **Pending UAT** |
| **Tổng cộng** | **15** | **0** | **0** | **15** | **Pending UAT** |

---

## 2. Kịch bản & Checklist UAT theo Vai trò

### A. Student (Sinh viên — US-01 → US-05)
- [ ] **UAT-ST-01 (US-01):** Mở `/events/force-dev` trên điện thoại (360px) và máy tính; kiểm tra thông tin lịch, địa điểm, múi giờ `UTC+07:00` và trạng thái mở/đóng đăng ký. → **Pending UAT**
- [ ] **UAT-ST-02 (US-02):** Nhập sai định dạng email / bỏ trống tên để kiểm tra thông báo lỗi và giữ dữ liệu; sau đó nhập hợp lệ và gửi đăng ký thành công. → **Pending UAT**
- [ ] **UAT-ST-03 (US-03):** Tại màn hình bàn giao, sao chép mã riêng, đánh dấu xác nhận đã lưu mã ngoài tab và mở trang chi tiết hồ sơ (`/events/force-dev/registration`). → **Pending UAT**
- [ ] **UAT-ST-04 (US-04):** Mở trình duyệt/tab ẩn danh mới, vào `/events/force-dev/lookup`, nhập mã riêng để tra cứu lại trạng thái hồ sơ; thử nhập sai mã để xác nhận không lộ thông tin người khác. → **Pending UAT**
- [ ] **UAT-ST-05 (US-05):** Bấm hủy đăng ký → thử bấm `Escape` / "Giữ đăng ký" (trạng thái không đổi) → xác nhận hủy và kiểm tra trạng thái chuyển sang `Đã hủy`. → **Pending UAT**

### B. Event Organizer (Ban tổ chức — US-06, US-07, US-10, US-11)
- [ ] **UAT-EO-01 (US-06):** Đăng nhập `/btc/login` bằng email + mã OTP 6 số (từ Mailpit `127.0.0.1:8025`), vào danh sách sự kiện `/btc`. → **Pending UAT**
- [ ] **UAT-EO-02 (US-07):** Mở tab Người đăng ký của sự kiện, tìm theo tên/email/mã, lọc theo trạng thái và mở chi tiết một hồ sơ rồi quay lại (giữ nguyên bộ lọc). → **Pending UAT**
- [ ] **UAT-EO-03 (US-10):** Mở tab Báo cáo (`/report`), đối chiếu số liệu Tổng / Đã đăng ký / Đã tham dự / Đã hủy và Tỷ lệ tham dự với danh sách thực tế. → **Pending UAT**
- [ ] **UAT-EO-04 (US-11):** Xem trước bảng CSV và bấm "Tải tệp CSV", mở bằng Excel/Google Sheets kiểm tra tiếng Việt UTF-8, đủ 4 cột và khớp dữ liệu xem trước. → **Pending UAT**

### C. Administrator (Quản trị viên BTC — D-12, D-14, US-06)
- [ ] **UAT-AD-01 (D-14):** Tạo sự kiện mới tại `/btc/events/new`, kiểm tra đường dẫn công khai `/events/{mã}` hoạt động ngay. → **Pending UAT**
- [ ] **UAT-AD-02 (D-12):** Vào `/btc/users`, thêm tài khoản Cộng tác viên mới, phân công sự kiện và cấp quyền chi tiết (`read`, `check_in`, v.v.). → **Pending UAT**
- [ ] **UAT-AD-03 (AC-06.2):** Khóa tài khoản một thành viên đang đăng nhập và xác nhận phiên của tài khoản đó bị từ chối ở lần thao tác tiếp theo. → **Pending UAT**

### D. Collaborator (Cộng tác viên — US-06, US-08, US-09)
- [ ] **UAT-CO-01 (US-06):** Đăng nhập bằng tài khoản Cộng tác viên, xác nhận chỉ thấy sự kiện được phân công và không truy cập được `/btc/users` hay `/btc/events/new`. → **Pending UAT**
- [ ] **UAT-CO-02 (US-08):** Chọn một sinh viên có trạng thái `Đã đăng ký`, bấm "Xác nhận check-in" và xác nhận chuyển thành `Đã tham dự`, không bấm lặp được. → **Pending UAT**
- [ ] **UAT-CO-03 (US-09):** Nếu được cấp quyền `undo_check_in`, thử hoàn tác với lý do hợp lệ (1–300 ký tự) và kiểm tra trạng thái trở về `Đã đăng ký` kèm lịch sử audit. → **Pending UAT**

---

## 3. Biểu mẫu Ghi nhận Đánh giá UAT (Dành cho Người kiểm thử)

```text
- Ngày thực hiện UAT: [YYYY-MM-DD]
- Người thực hiện (Tên giả / Vai trò): [...]
- Môi trường thử (Local / Staging URL): [...]
- Kịch bản đã chạy: [UAT-XX-XX]
- Kết quả thực tế: [Pass / Fail]
- Mức độ hài lòng (1-5): [...]
- Góp ý / Vấn đề phát hiện (nếu có): [...]
- Chữ ký / Xác nhận: [Pending]
```

