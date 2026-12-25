---
title: Force — Kịch bản Live Demo 7 Phút & Bộ Q&A Bảo vệ
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Kịch bản Live Demo (7 Phút) & Bộ Q&A Bảo vệ

**Môi trường demo:** **[https://force-delta.vercel.app](https://force-delta.vercel.app)** *(chuẩn bị 2 cửa sổ trình duyệt: 1 thường + 1 ẩn danh để chuyển đổi nhanh giữa Sinh viên / CLB / Admin)*.

---

## 1. Kịch bản Demo 7 Phút (theo luồng 3 Actor)

### Phút 0:00 – 1:15 · Khám phá & Danh bạ CLB (Khách / Sinh viên)
1. Mở **`/`**: chỉ ra phong cách **Poster năng động + 11 họa tiết SVG duotone riêng** (không dùng emoji), lọc nhanh theo thể loại (Workshop, Cuộc thi, Thể thao…).
2. Cuộn xuống dải **`CÙNG NHAU TỎA SÁNG`** → nhấn **Khám phá 20 CLB** sang **`/clubs`** (đồng bộ nền kem + mosaic 4 ảnh CLB thật + dải xanh `#3B36F4`).
3. Mở **`/events/vku-hackathon-2026`**: cho Thầy xem **Thể lệ PDF** tải thật từ PostgreSQL Supabase (`bytea`) và **QR Poster đăng ký** quét được trực tiếp bằng camera điện thoại.

### Phút 1:15 – 2:45 · Đăng ký, Email vé thật & `/me` (Sinh viên)
1. Bấm đăng nhập tại `/login` bằng `sinhvien@force.local` / `User@123` (hoặc tự đăng ký email thật của Thầy/mình để **nhận email vé thật ngay tại chỗ!**).
2. Mở một sự kiện đang mở (ví dụ *Đêm giao lưu Tân sinh viên 2026*) → đăng ký → cho Thầy xem **email vé điện tử từ `tickets@mail.force.ap.vn`** (kèm ảnh QR PNG inline & file PDF vé đính kèm).
3. Mở **`/me`**: chỉ ra lịch sử đăng ký, mã QR check-in, tab Yêu thích, nút Google Calendar, Chứng nhận PDF và quyền riêng tư.

### Phút 2:45 – 4:45 · Cô lập CLB, Check-in & Giám khảo (`CLUB` / `JUDGE`)
1. Mở cửa sổ ẩn danh → `/login` bằng **`clb.vic@force.local` / `Club@123`** → vào **`/btc`**.
2. **Nhấn mạnh cô lập dữ liệu:** `Lê Minh Hoàng` (CLB Lập trình VKU) **chỉ thấy đúng 1 sự kiện của VIC** (`VKU Hackathon 2026`), không thấy 8 sự kiện của các CLB khác!
3. Mở chi tiết sự kiện → chỉ ra các tab vận hành (Tổng quan + QR Poster, Người đăng ký, Check-in, Cuộc thi, Báo cáo CSV/PDF, Broadcast email).
4. *(Nếu có thời gian)* Chuyển sang **`giamkhao@force.local` / `Judge@123`** xem màn hình chấm điểm cuộc thi (`judge`).

### Phút 4:45 – 6:15 · System Dashboard & Kiểm duyệt (`ADMIN`)
1. Đăng nhập **`admin@force.local` / `Admin@123`** → mở **`/admin`**.
2. Chỉ ra KPI trực tiếp từ Supabase (`69` người dùng, `21` CLB, `9` sự kiện, `116` đăng ký, `44` check-in) và ô **Trạng thái Mailer: Đang bật Email thật (Resend API)**.
3. Mở nhanh tab **Duyệt CLB** (`1` CLB chờ duyệt) và **Duyệt sự kiện** (`1` sự kiện chờ kiểm duyệt + cảnh báo trùng phòng/giờ), **Nhật ký hệ thống**.

### Phút 6:15 – 7:00 · Kết thúc & Mở Slide Trích dẫn
- Chuyển về **Slide 14** (`presentation/index.html`) tổng kết **36/36 hạng mục VKU Agile PM**, phân tách **Output vs Outcome**, và các điểm mở trung thực (`OQ-01…10`).

---

## 2. Bộ 10 Câu hỏi Vấn đáp Khó & Cách Trả lời Ngắn gọn

| # | Câu hỏi Thầy có thể hỏi | Câu trả lời cốt lõi (kèm nơi mở chứng minh) |
| --- | --- | --- |
| 1 | *Output khác Outcome ở đâu? Sao không ghi giảm 60% thời gian?* | **Output** là sản phẩm đã chạy live (`156` unit tests, 21 CLB, Resend thật). **Outcome** là tác động thật tại VSC (chưa có baseline/pilot) nên nhóm không bịa con số. Mở [product-value-assessment.md](product-value-assessment.md). |
| 2 | *Tại sao `OQ-01…10` vẫn còn mở khi web đã deploy?* | Deploy cloud phục vụ demo & kiểm thử kỹ thuật. Để thu dữ liệu thật của sinh viên VSC cần phê duyệt client, retention, backup và SLA (`OQ-01`, `OQ-08`, `OQ-10`). Mở [decision-log.md](decision-log.md). |
| 3 | *Làm sao đảm bảo CLB A không sửa trộm sự kiện CLB B?* | Chặn ở **backend/DB**, không chỉ ẩn nút UI: mọi API `/api/btc/*` kiểm `club_memberships` (`lead`/`coordinator`/`staff`) và `event_memberships`, sai phạm vi trả `403`. Demo trực tiếp `clb.vic@force.local`. |
| 4 | *Hai nhân sự cùng quét 1 vé QR hoặc hủy đua check-in thì sao?* | Transaction PostgreSQL khóa hàng bằng `SELECT ... FOR UPDATE`, ghi `registrations` + `audit_entries` + `command_receipts` nguyên tử cùng `requestKey`. Chỉ 1 request thắng (`200`), request sau nhận `409 STATE_CONFLICT`. |
| 5 | *Bảo mật Database trên Supabase thế nào?* | Đã bật **RLS** toàn bộ bảng `public`, thu hồi quyền `anon`/`authenticated`, runtime chỉ dùng role tối thiểu **`force_app`** qua pooler IPv4 `:6543` + SSL (`DATABASE_SSL=true`). Mở [deployment-guide.md](deployment-guide.md). |
| 6 | *Gửi mail thật có cần dịch vụ trả phí không? QR tạo thế nào?* | Dùng **Resend HTTP API** free tier với tên miền `mail.force.ap.vn` đã xác minh **DKIM/SPF/DMARC**. Mã QR chuẩn **ISO/IEC 18004** tự sinh PNG inline CID và PDF vector (không phụ thuộc thư viện nặng). |
| 7 | *Tại sao không dùng luôn `force.ap.vn` mà còn `force-delta.vercel.app`?* | DNS `A`/`CNAME` trên BKNS đã hợp lệ (`misconfigured: false`), nhưng Vercel chưa cập nhật **PSL** cho đuôi `.ap.vn` (`DEF-12`). Trong lúc chờ, `mail.force.ap.vn` đã gửi mail thật và QR tự nhận đúng origin HTTPS đang mở (`8bf1d7b`). |
| 8 | *AI Skills Kit của nhóm gồm những gì?* | Đủ **4/4 vai trò (PO · BA · Dev · QA)** bám sát **29 skill BMAD 6.12.4** + **UI UX Pro Max** cùng guardrail thực chiến riêng của Force (RBAC, RLS, SSL, QR, Playwright). Mở [ai-skills-kit.md](../04-engineering-rules/ai-skills-kit.md). |
| 9 | *File PDF thể lệ lưu ở đâu trên serverless?* | Vercel serverless không giữ ổ đĩa cục bộ nên migration `015` thêm `event_materials.file_data bytea` lưu thẳng trong PostgreSQL Supabase (`MATERIALS_STORAGE_MODE=db`). |
| 10 | *Nếu ngày mai đưa cho VSC dùng thật, việc đầu tiên là gì?* | Đóng `OQ-01` (ký xác nhận đầu mối + phạm vi), chạy lại full Integration/E2E trên Docker `_test` cho route `009`…`015`, thực hiện **Human UAT thực địa** đo baseline trước–sau, và bật backup định kỳ. |
