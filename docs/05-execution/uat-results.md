---
title: Force — Kết quả Kiểm chứng Live & UAT (UAT Results)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# UAT & Live Verification Results — Dự án Force

Tài liệu tách bạch trung thực giữa **kiểm chứng chức năng trực tiếp trên môi trường Cloud (`https://force-delta.vercel.app`)** do nhóm kỹ thuật thực hiện và **Human UAT chính thức cùng client VSC** (vẫn đang chờ xác nhận theo `OQ-01`).

---

## Phần A — Kiểm chứng Chức năng Trực tiếp trên Cloud (`24–25/12/2026`)

| Mã | Vai trò | Kịch bản kiểm chứng | Môi trường | Kết quả | Bằng chứng |
| --- | --- | --- | --- | --- | --- |
| **LIVE-01** | Khách / SV | Truy cập `/`, lọc thể loại SVG, xem `/clubs` (20 CLB hoạt động + mosaic 4 ảnh) và `/events/vku-hackathon-2026` | `https://force-delta.vercel.app` | **Pass** | HTTP `200`, `0` overflow desktop `1440px` & mobile `390px`, `6/6` logo CLB tải đủ |
| **LIVE-02** | Sinh viên | Tải tệp **Thể lệ PDF** từ trang sự kiện (lưu `bytea` trong PostgreSQL Supabase) | Vercel + Supabase | **Pass** | HTTP `200`, `940 bytes`, header `%PDF-` |
| **LIVE-03** | Sinh viên | Đăng ký sự kiện & nhận **vé điện tử thật qua Resend** (`mail.force.ap.vn`) | Resend API → Gmail | **Pass** | Inline CID `ticket-qr.png` (530B) + PDF vé đính kèm (`12,362B`), `messageId` thực |
| **LIVE-04** | Sinh viên | Quét **QR Poster đăng ký** bằng camera điện thoại | `RegistrationQrPoster` | **Pass** | Sau fix `8bf1d7b`, QR trỏ đúng `https://force-delta.vercel.app/events/.../register` |
| **LIVE-05** | CLB (`VIC`) | Đăng nhập `clb.vic@force.local` → mở `/btc`, kiểm tra cô lập dữ liệu khỏi 19 CLB khác | Vercel + Supabase | **Pass** | Chỉ thấy **1** sự kiện (`VKU Hackathon 2026`), 4/4 check-in (100%), banner xác nhận cô lập CLB |
| **LIVE-06** | CLB (`VMC`) | Đăng nhập `clb.vmc@force.local` → kiểm tra không thấy sự kiện của `VIC` | Vercel + Supabase | **Pass** | Cô lập hoàn toàn `club_memberships` giữa các CLB |
| **LIVE-07** | Admin | Đăng nhập `admin@force.local` → mở `/admin`, kiểm tra số liệu hệ thống & trạng thái Resend Mailer | Vercel + Supabase | **Pass** | 69 users, 21 clubs (20 active, 1 pending), 9 events, 116 regs, 44 check-ins, **Mailer: Đang bật Email thật (Resend API)** |

---

## Phần B — Kịch bản Human UAT chính thức với Client VSC (`Pending Client Confirmation`)

> [!IMPORTANT]
> **Ranh giới trung thực:** Nhóm chưa có biên bản ký nhận UAT từ đại diện thật của CLB Kỹ năng VKU (**VSC**) do `OQ-01` vẫn đang mở. Không đánh dấu *Pass* hay bịa điểm hài lòng CSAT/SUS cho các kịch bản dưới đây.

| Kịch bản | Actor | Mục tiêu kiểm thử thực địa | Trạng thái |
| --- | --- | --- | --- |
| **UAT-ST-01…05** | Sinh viên VSC | Xem lịch, đăng ký thật/lỗi nhập, giữ mã & xem `/me`, quét QR bằng điện thoại 4G, tự hủy chỗ | **Pending (`OQ-01`)** |
| **UAT-CL-01…04** | Ban chủ nhiệm CLB | Tạo sự kiện & gửi duyệt, duyệt người đăng ký, check-in thực tế tại cửa hội trường, xuất báo cáo CSV/PDF | **Pending (`OQ-01`)** |
| **UAT-JG-01** | Giám khảo | Chấm điểm bài thi nộp qua `/btc/events/vku-hackathon-2026/competition` | **Pending (`OQ-01`)** |
| **UAT-AD-01…03** | Quản trị viên trường / hệ thống | Duyệt đề xuất CLB mới, kiểm duyệt sự kiện trùng phòng/giờ, xử lý báo cáo vi phạm | **Pending (`OQ-01`)** |

## Mẫu biên bản UAT thực địa (dùng khi pilot)

```text
- Ngày thực hiện / Sự kiện pilot: [...]
- Người thử nghiệm (Tên / Vai trò tại VSC): [...]
- Thiết bị & Mạng (Desktop / Điện thoại 4G / Wi-Fi hội trường): [...]
- Kịch bản đã chạy: [UAT-XX-XX] -> Pass / Fail / Ghi chú
- Thời gian thao tác trung bình (so với quy trình Forms/Sheets cũ): [...]
- Điểm hài lòng (1-5) & Góp ý cải thiện: [...]
- Xác nhận của đại diện CLB: [Pending]
```
