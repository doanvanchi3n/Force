---
title: Force — Hướng dẫn Sử dụng cho 3 Actor (Product Usage Guide)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Hướng dẫn Sử dụng — Force EMS (3 Actor)

- **Địa chỉ Live:** **[https://force-delta.vercel.app](https://force-delta.vercel.app)**
- **Trang đăng nhập hợp nhất:** `/login` (hỗ trợ mật khẩu `scrypt`, đăng ký sinh viên mới, quên mật khẩu qua OTP 6 số).

## 1. Bảng tài khoản Demo (Chỉ dùng kiểm tra/trình bày)

| Vai trò | Email | Mật khẩu | Không gian làm việc |
| --- | --- | --- | --- |
| **Admin hệ thống** | `admin@force.local` | `Admin@123` | `/admin` (6 tab), `/btc/users` |
| **Chủ nhiệm CLB Lập trình (`VIC`)** | `clb.vic@force.local` | `Club@123` | `/btc` (cô lập riêng CLB `VIC`) |
| **Chủ nhiệm CLB Âm nhạc (`VMC`)** | `clb.vmc@force.local` | `Club@123` | `/btc` (cô lập riêng CLB `VMC`) |
| **Chủ nhiệm CLB Kỹ năng (`VSC`)** | `clb.kynang@force.local` | `Club@123` | `/btc` (7 sự kiện mẫu, đã xác minh) |
| **Cộng tác viên (`member`)** | `ctv@force.local` | `Club@123` | `/btc` (chỉ sự kiện `force-dev`) |
| **Giám khảo (`judge`)** | `giamkhao@force.local` | `Judge@123` | Chấm bài `/btc/events/vku-hackathon-2026/competition` |
| **Sinh viên (`participant`)** | `sinhvien@force.local` | `User@123` | `/me` (vé QR, lịch sử, đánh giá) |

*(Ngoài ra 18 CLB VKU còn lại có tài khoản trưởng/điều phối/CTV theo `scripts/demo-seed.mjs`.)*

---

## 2. Hướng dẫn cho Sinh viên / Người tham gia (`USER`)

1. **Khám phá sự kiện (`/`):** Tìm theo tên/địa điểm, lọc theo thể loại (icon SVG riêng), CLB, hình thức (`Trực tiếp`/`Trực tuyến`/`Kết hợp`), sắp xếp và thời gian.
   ![Trang chủ Khám phá sự kiện](screenshots/home-explore.png)
2. **Khám phá & theo dõi CLB (`/clubs`):** Duyệt danh bạ 20 CLB VKU đang hoạt động, xem hồ sơ chi tiết (`/clubs/[slug]`) và bấm Theo dõi.
   ![Danh bạ 20 câu lạc bộ VKU](screenshots/clubs-directory.png)
3. **Xem chi tiết, tải thể lệ PDF & đăng ký (`/events/[eventCode]`):** Đọc lịch trình, diễn giả, tài liệu/thể lệ PDF, đặt câu hỏi Q&A, lưu yêu thích, thêm Google Calendar hoặc **quét mã QR đăng ký bằng điện thoại**. Khi đăng ký thành công, hệ thống gửi **vé điện tử kèm QR PNG inline + PDF vé** qua Resend (`tickets@mail.force.ap.vn`).
   ![Trang chi tiết sự kiện VKU Hackathon 2026](screenshots/event-detail.png)
4. **Quản lý vé & chứng nhận (`/me`):** Mở mã QR check-in, hủy chỗ (nếu bận), gửi đánh giá 1–5 sao sau sự kiện, tải chứng nhận điện tử PDF và chỉnh quyền riêng tư.
5. **Tóm tắt AI & Trợ lý AI Force (`AI-01`, `AI-02`):** Ngay trên trang chi tiết sự kiện, bấm **Tóm tắt nhanh** để Gemini AI cô đọng mục tiêu, điều kiện, thể lệ và việc cần chuẩn bị. Ở góc dưới phải màn hình, mở **Trợ lý AI** để hỏi thêm bằng ngôn ngữ tự nhiên (tự nhận ngữ cảnh sự kiện đang xem và dẫn nguồn chính thức).

---

## 3. Hướng dẫn cho Câu lạc bộ / Ban tổ chức (`CLUB`) & Giám khảo (`JUDGE`)

1. Đăng nhập tại `/login` → hệ thống tự chuyển tới **`/btc`** đúng phạm vi CLB của bạn (dữ liệu đã cô lập hoàn toàn khỏi các CLB khác).
   ![Trang đăng nhập hợp nhất Force](screenshots/login-portal.png)
   ![Không gian quản lý CLB VIC cô lập dữ liệu](screenshots/btc-workspace.png)
2. **Tạo & vận hành sự kiện:** Bấm **+ Tạo sự kiện** (`/btc/events/new`), cấu hình lịch, sức chứa, chế độ duyệt/waitlist, tài liệu/thể lệ PDF, cuộc thi (`competition`), hoặc in/tải **QR Poster (.svg)**.
3. **Quản lý người đăng ký & Check-in:** Duyệt/từ chối hồ sơ, gửi email broadcast hoặc nhắc lịch, check-in bằng mã QR/tìm kiếm (chặn cộng lặp bằng `FOR UPDATE`), hoàn tác có lý do lưu audit.
4. **Báo cáo & Xuất file:** Theo dõi tổng hợp tỷ lệ Check-in / Hủy / Vắng mặt, xuất **CSV UTF-8** chống formula injection hoặc in báo cáo PDF.
5. **Chấm điểm cuộc thi (`judge`):** Giám khảo đăng nhập vào tab **Cuộc thi** để chấm bài nộp theo tiêu chí và ghi nhận xét.

---

## 4. Hướng dẫn cho Quản trị viên hệ thống (`ADMIN`)

Đăng nhập bằng `admin@force.local` để truy cập **`/admin`** gồm 6 khu vực:
![Cổng Quản trị viên Force EMS](screenshots/admin-portal.png)

1. **Tổng quan & Phân tích:** Xem KPI toàn trường (69 users, 21 CLB, 9 sự kiện, 116 đăng ký, 44 check-in), biểu đồ tăng trưởng, Top CLB/sự kiện và **gửi thử email thật** ngay trên thẻ Resend API.
2. **Người dùng (`/admin` & `/btc/users`):** Tìm/lọc, gán vai trò, phân công CLB/quyền, khóa hoặc mở khóa tài khoản.
3. **Duyệt CLB:** Phê duyệt đề xuất mở CLB mới, bật/tắt tích xanh Xác minh hoặc tạm khóa CLB vi phạm.
4. **Duyệt sự kiện:** Kiểm duyệt sự kiện gửi lên kèm cảnh báo tự động khi trùng phòng và khung giờ.
5. **Nội dung & Vi phạm:** Quản lý danh mục, gắn sự kiện nổi bật, ẩn/gỡ đánh giá hoặc xử lý báo cáo vi phạm từ sinh viên.
6. **Nhật ký hệ thống (`system_audit_logs`):** Truy vết toàn bộ thao tác nhạy cảm của Admin & CLB.
