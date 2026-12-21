---
title: Force — Bản nháp Hướng dẫn sử dụng sản phẩm (Product Usage Guide)
status: draft
scope: force-core-2026-11-27
updated: 2026-12-21
tags: [force, guide, release]
---

# Hướng dẫn sử dụng Force (Bản nháp `#65` — Core Dev dữ liệu hư cấu)

Tài liệu hướng dẫn thao tác cho hai nhóm người dùng (**Sinh viên tham gia** và **Ban tổ chức / Cộng tác viên**) trên môi trường **Core Dev dùng dữ liệu giả**. Để cài đặt môi trường kỹ thuật, xem [README.md](../../README.md) và [btc-guide.md](btc-guide.md).

> [!WARNING]
> **Không dùng dữ liệu cá nhân thật:** Phiên bản dev chỉ chạy cục bộ (`http://127.0.0.1:3000`) với dữ liệu mẫu (`example.test` / `example.com`) và hộp thư thử Mailpit (`http://127.0.0.1:8025`), chưa gửi email thật, chưa có QR/camera hay tích hợp MSSV.

---

## 1. Dành cho Sinh viên tham gia (`E-01`)

### 1.1. Xem thông tin & Đăng ký sự kiện (`S01` → `S02`)
1. Mở trang sự kiện công khai, ví dụ `http://127.0.0.1:3000/events/force-dev`.
2. Đọc tên sự kiện, mô tả, lịch diễn ra (múi giờ `Asia/Ho_Chi_Minh (UTC+07:00)`), địa điểm và trạng thái **Đang nhận đăng ký** / **Đã đóng đăng ký**.
3. Bấm **Đăng ký tham gia** → nhập **Họ và tên** (2–80 ký tự) và **Email** hợp lệ (chỉ dùng dữ liệu giả trong môi trường dev) → bấm gửi.
4. **Xử lý khi gặp sự cố:**
   - **Nhập sai / thiếu trường:** Hệ thống giữ nguyên dữ liệu hợp lệ và đưa con trỏ về hộp tóm tắt lỗi kèm liên kết tới đúng trường cần sửa.
   - **Mất mạng hoặc quá thời gian chờ (`8 giây`):** Hệ thống giữ lượt gửi đang chờ trong tab (không tự xếp hàng offline) và hiển thị nút đối soát cùng lượt để kiểm tra xem hồ sơ đã được ghi nhận hay chưa — **không tạo lượt đăng ký mới** trước khi đối soát.

### 1.2. Giữ mã truy cập riêng, Tra cứu & Hủy đăng ký (`S03` ↔ `S04`)
1. Sau khi đăng ký thành công, màn hình bàn giao hiển thị **Mã đối chiếu công khai** (dạng `FORCE-001`) và **Mã truy cập riêng** (dạng `<id>.<secret>`).
2. **Quan trọng:** Sao chép và lưu **Mã truy cập riêng** ra ngoài tab trình duyệt, tick xác nhận đã lưu rồi bấm **Đã lưu, xem hồ sơ** để mở phiên làm việc (hiệu lực **8 giờ**). Mã hiển thị `FORCE-001` chỉ để đối chiếu tại bàn, không thay thế mã truy cập riêng.
3. Khi cần xem lại từ tab hoặc thiết bị khác: mở `/events/{eventCode}/lookup`, dán **Mã truy cập riêng** để đọc trạng thái hiện tại từ máy chủ (**Đã đăng ký**, **Đã tham dự**, hoặc **Đã hủy**). *(Trong bản dev, nếu làm mất mã truy cập riêng thì chưa có chức năng cấp lại — `OQ-06`.)*
4. **Hủy đăng ký (`US-05`):** Nếu hồ sơ đang ở trạng thái **Đã đăng ký**, bấm **Hủy đăng ký**, đọc hộp thoại xác nhận **“Hủy đăng ký này?”**:
   - Bấm **Giữ đăng ký** hoặc phím `Escape` để đóng mà không làm thay đổi trạng thái.
   - Bấm **Xác nhận hủy** để chuyển sang **Đã hủy**. Hồ sơ đã hủy không xóa khỏi hệ thống và không tự đăng ký lại bằng cùng email trong sự kiện đó.

---

## 2. Dành cho Ban tổ chức & Cộng tác viên (`E-02` & `E-03`)

### 2.1. Đăng nhập không gian BTC (`/btc/login`)
1. Tạo tài khoản Ban tổ chức đầu tiên qua CLI (nếu DB mới): `npm run db:btc:admin -- --email ten@example.com --name "Tên BTC"`.
2. Mở `http://127.0.0.1:3000/btc/login`, nhập email → bấm **Gửi mã đăng nhập**.
3. Mở hộp thư thử **Mailpit** tại `http://127.0.0.1:8025` để lấy mã OTP **6 chữ số** (có hạn **10 phút**, tối đa **5 lần nhập sai**, chờ **60 giây** giữa 2 lần gửi lại).
4. Nhập mã OTP để vào bảng điều khiển `/btc`.

### 2.2. Quản trị sự kiện, Phân quyền & Điều hướng 4 tab hiện hành
- **Điều hướng sự kiện BTC (`/btc/events/{eventCode}`):** Giao diện hiện hành có đúng **4 tab** (`src/ui/BtcEvent.tsx`): **Tổng quan** (`/btc/events/{eventCode}`), **Người đăng ký** (`/registrations`), **Ban tổ chức** (`/team`) và **Báo cáo** (`/report`). **Không còn tab `Check-in · Sắp có`** — thao tác check-in và hoàn tác nằm trực tiếp trong trang chi tiết của từng người đăng ký (`S06`).
- **Ban tổ chức (`admin`):** Thấy mọi sự kiện, có nút **+ Tạo sự kiện** (`/btc/events/new`: nhập tên, mô tả, giờ bắt đầu/kết thúc theo giờ Việt Nam, địa điểm, trạng thái mở đăng ký) và vào mục **Người dùng** (`/btc/users`) để thêm thành viên theo email, gán vai trò (**Ban tổ chức** / **Cộng tác viên**), phân công từng sự kiện cùng 5 quyền (`Xem danh sách`, `Ghi nhận tham dự`, `Hoàn tác tham dự`, `Xem báo cáo`, `Xuất dữ liệu`), hoặc khóa/mở khóa tài khoản.
- **Cộng tác viên (`member`):** Chỉ thấy và thao tác trên đúng các sự kiện và quyền được phân công.

### 2.3. Tìm kiếm, Check-in & Hoàn tác có dấu vết (`S05` → `S06`)
1. Trong sự kiện được phân công, mở tab **Người đăng ký** (`S05`):
   - Tìm theo tên, email hoặc mã `FORCE-…` (nhấn `Enter` để tìm ngay hoặc chờ 300ms) và lọc theo 3 trạng thái (**Đã đăng ký**, **Đã tham dự**, **Đã hủy**).
   - Nếu gặp lỗi kết nối khi làm mới danh sách, hệ thống giữ lại danh sách cũ kèm nhãn **“chưa làm mới”** và nút **Thử lại**.
2. Chọn một người (chuột hoặc `Tab`/`Enter`) để mở trang chi tiết `S06`. Bộ lọc trên URL được giữ nguyên khi bấm **← Quay lại danh sách**. Mở chi tiết **không** tự động check-in.
3. **Ghi nhận tham dự (`US-08`, cần quyền `Ghi nhận tham dự`):**
   - Đối chiếu họ tên, email, mã với người có mặt rồi bấm **Xác nhận check-in**.
   - Hồ sơ đã **Đã tham dự** vẫn hiển thị nút **Xác nhận check-in** ở trạng thái khóa kèm thông báo **“không cộng lặp”** (`AC-08.2`); hồ sơ **Đã hủy** cũng khóa nút check-in. Nếu hai người thao tác cùng lúc hoặc sinh viên vừa hủy, hệ thống báo xung đột (`409`) và đọc lại trạng thái mới nhất.
   - Nếu mạng chập chờn/`503`, bấm **Đối soát lượt check-in** để kiểm tra lại đúng lượt vừa gửi.
4. **Hoàn tác ghi nhận nhầm (`US-09`, cần quyền `Hoàn tác tham dự`):**
   - Trên hồ sơ **Đã tham dự**, bấm **Hoàn tác ghi nhận tham dự** (hiển thị tách biệt phía dưới nút check-in đã khóa), nhập lý do bắt buộc (**1–300 ký tự**) rồi xác nhận. Dấu vết check-in cũ vẫn được giữ nguyên trong bảng audit.

### 2.4. Tổng hợp số liệu & Xuất báo cáo CSV (`S07`)
1. Mở tab **Báo cáo** (`/btc/events/{eventCode}/report`):
   - Nếu có quyền **Xem báo cáo**: xem 5 thẻ số liệu (**Tổng đăng ký**, **Còn hiệu lực**, **Đã tham dự**, **Đã hủy**, **Tỷ lệ tham dự**) và bảng đối chiếu đọc cùng snapshot. Khi số còn hiệu lực là `0`, tỷ lệ hiển thị `0%` kèm nhãn **“Không có đăng ký còn hiệu lực”**.
   - Nếu có quyền **Xuất dữ liệu**: hệ thống tạo snapshot xem trước gồm toàn bộ hồ sơ sự kiện (kể cả **Đã hủy**) với đúng 4 cột (`Mã đăng ký`, `Họ và tên`, `Email`, `Trạng thái`).
2. Bấm **Tải tệp CSV** để tải đúng bản xem trước đang hiển thị (không truy vấn lại ngầm); nếu vừa check-in/hủy mới, bấm **Làm mới xem trước** để tạo snapshot mới trước khi tải.

### 2.5. Xem đội ngũ phụ trách (`Ban tổ chức` — `/btc/events/{eventCode}/team`)
- Hiển thị danh sách thành viên **Ban tổ chức** và **Cộng tác viên** được phân công trên sự kiện hiện tại kèm quyền cụ thể; tài khoản **Ban tổ chức** có lối tắt sang trang **Người dùng** (`/btc/users`) để chỉnh phân quyền.
