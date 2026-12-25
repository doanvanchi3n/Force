---
title: Force — Ghi chú Phát hành (Release Notes)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Release Notes — Force EMS

## Phiên bản hiện hành: `v1.0.0` (Cloud Production Demo — `2026-12-25`)

- **Nhánh / Commit:** `main` @ **`59046ec`** *(lưu ý: chưa gắn Git tag phát hành chính thức; dữ liệu vẫn là dữ liệu mẫu trình bày)*
- **Địa chỉ Live:** **[https://force-delta.vercel.app](https://force-delta.vercel.app)**

### Tính năng nổi bật

1. **Hệ sinh thái EMS 3 Actor hoàn chỉnh (`D-18…D-20`):**
   - **Sinh viên (`/`, `/events/[code]`, `/me`):** Đăng nhập mật khẩu `scrypt`, khám phá & lọc sự kiện, đăng ký/hủy, vé QR cá nhân, yêu thích, hỏi đáp Q&A, báo cáo vi phạm, chứng nhận điện tử PDF, Google Calendar, chuông thông báo và cài đặt quyền riêng tư.
   - **Câu lạc bộ (`/btc`, `/btc/clubs`):** Cô lập dữ liệu chặt chẽ theo `club_memberships` (`lead` / `coordinator` / `staff`), tạo/sửa/xóa nháp, gửi duyệt, duyệt người tham gia, QR Poster đăng ký, broadcast email, nhắc lịch, check-in QR, thống kê tỷ lệ Check-in/Hủy/No-show và xuất CSV/PDF.
   - **Quản trị viên (`/admin`, `/btc/users`):** Dashboard tổng quan & tăng trưởng, duyệt CLB & xác minh, kiểm duyệt sự kiện kèm cảnh báo trùng phòng/giờ, xử lý báo cáo vi phạm, quản lý danh mục, thông báo hệ thống, kiểm tra mailer Resend và nhật ký audit.
2. **Danh bạ 21 CLB VKU, Tài liệu PDF & Cuộc thi đa hình thức (`D-21`):**
   - `/clubs` & `/clubs/[slug]` với 35 ảnh nội bộ tối ưu; **20 CLB hoạt động**, **1 CLB chờ duyệt**, **60 memberships**, **233 lượt theo dõi**.
   - Quản lý tài liệu & **thể lệ PDF** (`category='policy'`), lưu nhị phân `file_data bytea` trong PostgreSQL.
   - Nghiệp vụ cuộc thi nộp bài cá nhân/đội và vai trò **Giám khảo (`judge`)** tái sử dụng `event_memberships`.
3. **Email vé điện tử thật qua Resend (`D-22`):**
   - Tên miền **`mail.force.ap.vn`** đã xác minh DKIM/SPF/DMARC (`Verified`).
   - Tự động gửi **QR PNG inline (CID)** + **PDF vé vector QR** kèm theo dõi trạng thái gửi và gửi lại từ BTC.
4. **Cloud Production Vercel + Supabase (`D-23`):**
   - Vercel `sin1` (`Node 24.x`) + Supabase `force-events` `ap-southeast-1` (`PostgreSQL 17.12`, Supavisor `:6543`, bật RLS toàn bộ bảng `public`, role tối thiểu `force_app`).
5. **UI Poster năng động + Bộ icon & artwork SVG mới (`D-24`, `59046ec`):**
   - Khôi phục phong cách Poster năng động (`Anton` + highlight nghiêng + thẻ vé răng cưa + sticker) cho `/` và đồng bộ `/clubs` trên cùng dải màu xanh `#3B36F4` & nền kem `#E8E5DF`.
   - Thay thế toàn bộ emoji OS bằng **11 họa tiết SVG duotone riêng** trong `src/ui/EventArtwork.tsx`.
6. **AI Enhancement — `AI-01` & `AI-02` với Google Gemini (`D-25`):**
   - **`AI-02` Tóm tắt sự kiện có cấu trúc (`GET /api/events/[eventCode]/ai-summary`):** nút *Tóm tắt nhanh* theo yêu cầu (tiết kiệm Free Tier), cache theo `contentHash` (`SHA-256`), tự làm mới khi BTC sửa nội dung/thể lệ.
   - **`AI-01` Trợ lý AI Force (`POST /api/ai/assistant`):** nút nổi toàn khu công khai, tự nhận ngữ cảnh sự kiện đang xem, giải thích thể lệ/điều kiện/thuật ngữ từ dữ liệu chính thức và trích dẫn link nguồn.
   - Chi tiết kiến trúc & đánh giá `AI-03` (`P2`) tại [ai-integration-scope.md](../02-architecture/ai-integration-scope.md).

### Sửa lỗi chính trong đợt phát hành

- `DEF-07` & `DEF-08`: Sửa migration `011` (`btrim(bigint)`) và bổ sung `audit_entries.registration_version` (`015` / Supabase `017`).
- `DEF-09`: Khắc phục lỗi SSL `SELF_SIGNED_CERT_IN_CHAIN` khi dùng `pg` với Supabase pooler bằng `DATABASE_SSL=true`.
- `DEF-10`: Sửa `RegistrationQrPoster` ưu tiên HTTPS `window.location.origin` đang mở để quét QR không lỗi.
- `DEF-11`: Đồng bộ UI `/` & `/clubs` và loại bỏ toàn bộ emoji cũ trên cover sự kiện.

---

## Mốc tiền nhiệm: `v0.1.0-rc` (Core Dev `US-01…11` — nhánh `outdatev1`)

Hoàn thành trọn vẹn 11 User Story lõi (`FR-01…12`, `36 AC`, `14 BR`) với Docker PostgreSQL `16.16`, Mailpit, `120` Unit, `86` Integration và `60–62` E2E tests (merge PR `#44` → `#64`, finalization PR `#67`).

## Giới hạn đã biết (Known Limitations)

- **Tên miền riêng `force.ap.vn` (`DEF-12`):** DNS `A`/`CNAME` trên BKNS đã hợp lệ nhưng đang chờ Vercel cập nhật Public Suffix List (PSL) cho đuôi `.ap.vn`. Hiện dùng ổn định `https://force-delta.vercel.app`.
- **Dữ liệu mẫu & Governance (`OQ-01…10`):** Chưa có xác nhận hợp tác/Human UAT ký nhận từ **VSC**; chưa mở thu thập dữ liệu cá nhân thật ngoài demo.
