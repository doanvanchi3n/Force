---
title: Force — Hướng dẫn Sử dụng Sản phẩm (Product Usage Guide)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Product Usage Guide — Hướng dẫn Sử dụng Force

> [!NOTE]
> Toàn bộ ảnh minh họa dưới đây là ảnh chụp thực tế từ ứng dụng **Force** chạy bản production cục bộ (`http://127.0.0.1:3000`) với dữ liệu mẫu hư cấu ngày `2026-12-18`.

---

## Phần A. Dành cho Sinh viên (Người tham dự)

### 1. Xem thông tin sự kiện (US-01)
- Truy cập trang sự kiện (mặc định `/events/force-dev` hoặc đường dẫn do Ban tổ chức cung cấp).
- Xem tên sự kiện, mô tả, thời gian bắt đầu/kết thúc (theo múi giờ `Asia/Ho_Chi_Minh (UTC+07:00)`), địa điểm và trạng thái **Đang nhận đăng ký** hoặc **Đã đóng đăng ký**.
- ![Màn hình S01 Chi tiết sự kiện](screenshots/s01-event.png)

### 2. Đăng ký tham dự (US-02)
- Bấm nút **Đăng ký tham dự** để mở `/events/{eventCode}/register`.
- Nhập **Họ và tên** (2–80 ký tự) và **Email** hợp lệ (tối đa 254 ký tự).
- Nếu nhập sai, hệ thống giữ lại các trường hợp lệ và hiển thị tóm tắt lỗi kèm liên kết nhảy tới ô cần sửa.
- Bấm gửi đăng ký; nếu mất kết nối hoặc hết thời gian chờ, hệ thống giữ lượt gửi để bạn **Đối soát lượt đăng ký** mà không tạo trùng hồ sơ.
- ![Màn hình S02 Form đăng ký](screenshots/s02-register.png)

### 3. Lưu mã truy cập riêng (US-03)
- Ngay sau khi đăng ký thành công, màn hình bàn giao hiển thị **Mã đối chiếu** và **Mã truy cập riêng** (gồm ID + chuỗi bí mật).
- Bấm **Sao chép** và lưu mã riêng ở nơi an toàn (ghi chú cá nhân).
- Tích chọn **"Tôi đã lưu mã riêng ngoài tab này"** rồi bấm **"Đã lưu, xem hồ sơ"** để mở trang chi tiết hồ sơ (`/events/{eventCode}/registration`).
- *Lưu ý:* Ở phiên bản hiện tại, nếu làm mất mã riêng, hệ thống chưa tự động cấp lại.
- ![Màn hình bàn giao mã riêng](screenshots/s03-handoff.png)

### 4. Tra cứu lại hồ sơ (US-04)
- Trên trang sự kiện, chọn **Tìm lại hồ sơ riêng** (`/events/{eventCode}/lookup`).
- Nhập mã riêng đã lưu để mở lại trạng thái hồ sơ hiện tại (**Đã đăng ký**, **Đã tham dự** hoặc **Đã hủy**). Phiên xem có hiệu lực trong **8 giờ**; bạn có thể bấm **Đăng xuất** để thu hồi phiên trên trình duyệt.
- ![Màn hình S04 Tra cứu hồ sơ](screenshots/s04-lookup.png)

![Màn hình S03 Chi tiết hồ sơ](screenshots/s03-registration.png)

### 5. Hủy đăng ký (US-05)
- Tại trang chi tiết hồ sơ (`/events/{eventCode}/registration`) khi trạng thái đang là **Đã đăng ký**, bấm nút hủy.
- Trong hộp thoại **"Hủy đăng ký này?"**, bấm **Giữ đăng ký** (hoặc phím `Escape`) nếu muốn giữ lại, hoặc bấm **Xác nhận hủy** để chuyển sang **Đã hủy**.
- *Lưu ý:* Sau khi hủy, không thể tự đăng ký lại bằng cùng email cho sự kiện đó.
- ![Hộp thoại xác nhận hủy đăng ký](screenshots/s03-cancel-dialog.png)

---

## Phần B. Dành cho Ban tổ chức (BTC)

### 1. Đăng nhập khu BTC (US-06)
- Truy cập `/btc/login`, nhập **Email** đã được cấp quyền và bấm **Gửi mã đăng nhập**.
- Mở hộp thư nhận mã OTP 6 số (trên môi trường dev/staging là Mailpit tại `http://127.0.0.1:8025`).
- Nhập mã 6 số để vào trang quản lý `/btc` (mã có hạn 10 phút, tối đa 5 lần sai, gửi lại sau 60 giây).
- ![Màn hình đăng nhập BTC OTP](screenshots/btc-login.png)

### 2. Quản lý sự kiện (D-14)
- Tại `/btc`, bấm vào thẻ sự kiện để mở không gian làm việc `/btc/events/{eventCode}` gồm các tab: **Tổng quan**, **Người đăng ký**, **Ban tổ chức**, **Báo cáo**.
- Với vai trò **Ban tổ chức** (Quản trị), bấm **"+ Tạo sự kiện"** (`/btc/events/new`), điền tên, mô tả, lịch giờ Việt Nam, địa điểm và tùy chọn **"Mở nhận đăng ký ngay"**. Đường dẫn công khai `/events/{mã}` sẽ tự động khả dụng.
- ![Màn hình danh sách sự kiện BTC](screenshots/btc-events.png)

### 3. Quản lý người dùng & phân quyền (D-12, D-10)
- Chỉ tài khoản **Ban tổ chức** truy cập được mục **Người dùng** (`/btc/users`).
- Bấm **"+ Thêm người dùng"** để cấp quyền cho thành viên mới bằng email, chọn vai trò (**Ban tổ chức** hoặc **Cộng tác viên**), phân công sự kiện và chọn chi tiết quyền (`read`, `check_in`, `undo_check_in`, `report`, `export`), hoặc **Khóa/Mở khóa** tài khoản.
- ![Màn hình quản lý người dùng BTC](screenshots/btc-users.png)

### 4. Tìm kiếm và lọc người đăng ký (US-07)
- Vào tab **Người đăng ký** (`/btc/events/{eventCode}/registrations`).
- Nhập tên, email hoặc mã đăng ký vào ô tìm kiếm và chọn chip lọc trạng thái (**Tất cả**, **Đã đăng ký**, **Đã tham dự**, **Đã hủy**).
- Bộ lọc được lưu trên URL để khi bấm **Chi tiết** và quay lại không bị mất ngữ cảnh.
- ![Màn hình S05 Danh sách người đăng ký](screenshots/btc-registrations.png)

### 5. Check-in tại cửa (US-08)
- Mở chi tiết một người đăng ký (`/btc/events/{eventCode}/registrations/{displayCode}`).
- Đối chiếu thông tin và bấm **"Xác nhận check-in"** (chỉ khả dụng khi hồ sơ đang `Đã đăng ký` và tài khoản có quyền `check_in`). Trạng thái sẽ chuyển sang **Đã tham dự** kèm thời điểm và người thực hiện.
- ![Màn hình S06 Chi tiết & Check-in](screenshots/btc-detail-checkin.png)

### 6. Hoàn tác Check-in (US-09)
- Với hồ sơ đang **Đã tham dự** và tài khoản có quyền `undo_check_in`, bấm nút hoàn tác để mở hộp thoại **"Hoàn tác ghi nhận tham dự?"**.
- Nhập lý do bắt buộc (1–300 ký tự) và xác nhận. Trạng thái trở về **Đã đăng ký**, đồng thời giữ nguyên toàn bộ lịch sử check-in và hoàn tác trong nhật ký.
- - *[Ghi chú: Thao tác hoàn tác mở hộp thoại xác nhận lý do từ cùng màn hình S06 ở trên]*

### 7. Xem báo cáo tổng hợp & Xuất CSV (US-10, US-11)
- Vào tab **Báo cáo** (`/btc/events/{eventCode}/report`).
- Xem 4 thẻ số liệu (**Tổng đăng ký**, **Đã đăng ký**, **Đã tham dự**, **Đã hủy**) và **Tỷ lệ tham dự** (`checked / (registered + checked)`).
- Nếu có quyền `export`, bảng **Xem trước và tải tệp báo cáo** hiển thị toàn bộ hồ sơ theo snapshot hiện tại. Bấm **Làm mới xem trước** để cập nhật dữ liệu mới nhất, hoặc bấm **Tải tệp CSV** để tải tệp `.csv` (UTF-8, 4 cột chuẩn, khớp 100% với bản xem trước).
- ![Màn hình S07 Báo cáo & Xuất CSV](screenshots/btc-report-export.png)

