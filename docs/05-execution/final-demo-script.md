---
title: Force — Kịch bản Demo cuối kỳ (Final Showcase Script)
status: draft
scope: force-core-2026-11-27
updated: 2026-12-21
tags: [force, demo, showcase]
---

# Kịch bản Demo cuối kỳ — Dự án Force (`#66`)

**Thời lượng đề xuất:** 6–8 phút (live demo trên môi trường Docker Compose + loopback `http://127.0.0.1:3000`, kèm Mailpit `http://127.0.0.1:8025`).  
**Nguyên tắc trình bày:** Minh bạch phạm vi **core dev dữ liệu hư cấu** (`example.test` / `example.com`), nêu rõ lý do tách biệt với bản pilot thật (`OQ-01…10`, chưa có UAT/KPI/pilot thật), và tập trung chứng minh **6 năng lực** của syllabus (Problem Discovery, Product Thinking, AI-Native Development, Engineering Excellence, Ownership, Agile Project Management).

---

## 0. Chuẩn bị trước giờ Demo (Checklist 5 phút trước trình bày)

1. Khởi động container & nạp dữ liệu trình bày (trên DB **dev**, tuyệt đối không chạy test lên `force_dev`):
   ```bash
   docker compose up -d --wait db db-test mail
   npm run db:migrate
   npm run db:seed
   npm run db:btc:admin -- --email btc-demo@example.com --name "Minh BTC"
   npm run db:demo
   npm run dev
   ```
2. Mở sẵn 3 tab trình duyệt (không lộ secret/token khi chiếu):
   - Tab 1: `http://127.0.0.1:3000/events/force-dev` (trang công khai Sinh viên).
   - Tab 2: `http://127.0.0.1:8025` (Mailpit — hộp thư thử OTP của BTC).
   - Tab 3: `http://127.0.0.1:3000/btc/login` (cửa vào Ban tổ chức).
3. Kiểm tra video quay sẵn dự phòng nếu môi trường trình chiếu không chạy được Docker.

---

## 1. Phần mở đầu — Bài toán, Bằng chứng & Phạm vi (1 phút)

- **Thông điệp chính:** Giải bài toán quản lý đăng ký và tham dự sự kiện CLB sinh viên (hiện trạng thủ công Forms + Sheets dễ trùng hồ sơ, khó tra cứu/hủy, dễ check-in lặp tại cửa và tốn công đối chiếu xuất danh sách).
- **Tính trung thực học thuật (Ownership):** Khẳng định dữ liệu khảo sát tuần 2 là tín hiệu khám phá ban đầu (`imported-unverified`), nhóm chủ động giữ nguyên 10 câu hỏi mở (`OQ-01…10`) và khóa phạm vi MVP core 11 story trên **dữ liệu hư cấu** thay vì thêm tràn lan MSSV/QR/waitlist khi chưa có client approval.

---

## 2. Luồng Demo 1 — Trải nghiệm Sinh viên (`E-01`: `US-01 → US-05`) (2 phút)

1. **Xem thông tin & Đăng ký (`S01` → `S02`):**
   - Tại `/events/force-dev`, chỉ ra múi giờ rõ ràng `Asia/Ho_Chi_Minh (UTC+07:00)` và thiết kế Campus Friendly + Bento.
   - Bấm **Đăng ký tham gia**, thử gửi email sai định dạng để cho thấy **ErrorSummary** focus và giữ dữ liệu nhập; sau đó nhập họ tên + email giả hợp lệ (vd: `ngoc.lan@example.test`) → tạo thành công hồ sơ `registered`.
   - Thử đăng ký lại bằng chính email đó → hệ thống từ chối trùng (`DUPLICATE_REGISTRATION`) nhưng **không làm lộ thông tin hồ sơ cũ**.
2. **Giữ mã riêng & Tìm lại hồ sơ (`S03` ↔ `S04`):**
   - Tại màn hình bàn giao, giải thích vai trò của **Mã truy cập riêng** 256-bit (chỉ lưu hash trong DB) vs mã đối chiếu `FORCE-xxx`.
   - Copy mã riêng, tick xác nhận đã lưu → mở trang hồ sơ `S03` (cookie `force_owner` HttpOnly 8 giờ).
   - *(Mở rộng nhanh nếu đủ thời gian):* Đọc lại qua `/events/force-dev/lookup` ở cửa sổ ẩn danh để chứng minh truy cập độc lập theo mã riêng.
3. **Xác nhận hủy an toàn (`US-05`):**
   - Bấm **Hủy đăng ký**, nhấn `Escape` để thấy dialog đóng an toàn không mutation; mở lại và xác nhận hủy → trạng thái chuyển **Đã hủy** (`cancelled`), không xóa dấu vết trong DB.

---

## 3. Luồng Demo 2 — Không gian BTC, Check-in & Hoàn tác (`E-02`: `US-06 → US-09`) (2.5 phút)

1. **Đăng nhập OTP & Phân quyền (`US-06`):**
   - Tại `/btc/login`, nhập `btc-demo@example.com` → chuyển sang Tab 2 (Mailpit) lấy mã 6 số → đăng nhập vào `/btc`.
   - Mở nhanh `/btc/users` chỉ ra phân quyền theo sự kiện (`Ban tổ chức` vs `Cộng tác viên`, 5 quyền chi tiết, khóa/mở tài khoản) — chứng minh không phải nút gạt role giả của prototype cũ (`DX-08`).
2. **Tìm, Lọc & Chi tiết (`US-07`):**
   - Chỉ ra thanh điều hướng BTC gồm đúng **4 tab** (`Tổng quan`, `Người đăng ký`, `Ban tổ chức`, `Báo cáo`; không còn `Check-in · Sắp có`).
   - Vào sự kiện chính → tab **Người đăng ký** (`S05`), lọc trạng thái **Đã hủy** thấy ngay hồ sơ vừa hủy ở Luồng 1; tìm một hồ sơ **Đã đăng ký** và nhấn mở chi tiết `S06` (bộ lọc trên URL được giữ nguyên; mở chi tiết không tự check-in).
3. **Check-in đúng 1 lần & Hoàn tác có dấu vết (`US-08`, `US-09`):**
   - Bấm **Xác nhận check-in** → trạng thái thành **Đã tham dự**, nút check-in bị khóa kèm thông báo **không cộng lặp** (`AC-08.2`).
   - Giả lập ghi nhầm: bấm **Hoàn tác ghi nhận tham dự**, thử gửi lý do trống để thấy validation giữ dialog → nhập lý do hợp lệ → hồ sơ trở về **Đã đăng ký** trong khi vẫn giữ nguyên dấu vết audit trước/sau.

---

## 4. Luồng Demo 3 — Báo cáo tổng hợp & Xuất CSV an toàn (`E-03`: `US-10 → US-11`) (1.5 phút)

1. Mở tab **Báo cáo** (`S07`):
   - Chỉ ra 5 thẻ số liệu (`Tổng đăng ký`, `Còn hiệu lực`, `Đã tham dự`, `Đã hủy`, `Tỷ lệ tham dự` tính đúng trên mẫu số còn hiệu lực, không gọi là `no-show`).
2. Xem trước & Tải CSV (`US-11`):
   - Chỉ ra vùng xem trước CSV 4 cột (bao gồm hồ sơ `Đã hủy`) và giải thích cơ chế **snapshot bất biến**: nút **Tải tệp CSV** xuất đúng từng byte nội dung đã kiểm tra (kèm vô hiệu hóa công thức `=`, `+`, `-`, `@` nếu có trong tên/email), không tự query ngầm làm lệch dữ liệu giữa lúc xem và lúc tải.

---

## 5. Phần kết — Quy trình AI-Native, Kiểm thử & Định hướng tiếp theo (1 phút)

- Nhấn mạnh quy trình SDLC có sự hỗ trợ của hệ skill BMAD + kiểm thử 3 tầng đã xác minh trên `force_test` cổng `55433`: `typecheck` pass, **`120/120` unit**, **`86/86` integration** (`npm run test:integration` kèm `--env-file=.env.test`) và **`62/62` Playwright E2E** (sau `npm run build` rebuild `.next`; gồm cạnh tranh `FOR UPDATE`, lỗi mạng/`503` giữ ngữ cảnh, `US-10` summary, và responsive `360px`/`640px`).
- Nêu rõ những việc còn mở nếu đưa vào triển khai thật với VSC (`OQ-01…10`: xác nhận client, UAT thật, baseline KPI, email thật, quy trình mất mã, hosting & bảo mật dữ liệu thật).
