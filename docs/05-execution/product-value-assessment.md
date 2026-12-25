---
title: Force — Đánh giá Giá trị Sản phẩm (Output vs. Outcome)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Product Value Assessment — Dự án Force

Theo đúng khung đánh giá Tuần 6 (*VKU Agile Project Management Syllabus*), báo cáo này **phân tách rạch ròi giữa Product Output (thứ nhóm đã xây và chứng minh được)** với **Product Outcome (tác động thực tế lên người dùng VSC — hiện chưa được đo ngoài thực địa)**.

---

## 1. Product Output (Đã xây & Xác minh kỹ thuật)

| Nhóm Output | Số liệu / Bằng chứng thực tế (`2026-12-25`) |
| --- | --- |
| **Phạm vi nghiệp vụ** | **11 Core User Stories (`US-01…11`)** + **EMS 3 Actor** + **21 CLB VKU** + **Cuộc thi & Giám khảo (`judge`)** + **Vé điện tử PDF/QR thật** |
| **Quy mô mã nguồn** | **`38` App pages**, **`69` API route handlers**, **`15` SQL migrations (`001`–`015`)**, `11` SVG artwork riêng (`EventArtwork.tsx`) |
| **Dữ liệu trình diễn live** | `69` người dùng, `21` CLB (`20` hoạt động, `1` chờ duyệt), `60` memberships, `233` lượt theo dõi, `9` sự kiện, `116` đăng ký, `44` check-in |
| **Chất lượng & Bảo mật** | `0` ESLint errors, `0` TS errors, **`156/156` Unit tests passed**, `FOR UPDATE` chống check-in lặp, Supabase RLS + role `force_app`, Resend DKIM/SPF/DMARC `Verified` |
| **Hạ tầng Cloud Live** | Vercel (`sin1`, `Node 24.x`) + Supabase (`ap-southeast-1`, Postgres `17.12`) + Resend (`mail.force.ap.vn`) live tại `https://force-delta.vercel.app` |

### 1.1. Synthetic Performance Benchmark (Mốc đo kỹ thuật Core Dev `outdatev1`)

*Ghi chú trung thực:* Bảng dưới được giữ từ lần đo Playwright 5 vòng lặp trên bản production cục bộ (`force_dev`, `34–38` bản ghi, `2026-12-18`). Đây là **benchmark kỹ thuật tổng hợp**, **không phải SLA hay thời gian thao tác của sinh viên thật**.

| Luồng | Min (ms) | Median (ms) | P95 (ms) | Max (ms) |
| --- | ---: | ---: | ---: | ---: |
| `S01` Chi tiết sự kiện | 121 | **133** | 219 | 219 |
| `S02` Đăng ký → bàn giao mã riêng | 164 | **179** | 266 | 266 |
| `S04→S03` Tra cứu hồ sơ riêng | 194 | **214** | 228 | 228 |
| `S05` Tìm & lọc danh sách BTC | 282 | **295** | 321 | 321 |
| `S06` Xác nhận check-in tại cửa | 152 | **208** | 215 | 215 |
| `S07` Báo cáo & Snapshot CSV | 147 | **150** | 155 | 155 |

---

## 2. Product Outcome (Giá trị kỳ vọng & Chỉ số chờ đo với VSC)

| Tiêu chí giá trị | Giả thuyết cải thiện so với Forms/Sheets | Cách đo khi pilot (`OQ-01`, `OQ-09`) | Trạng thái đo lường |
| --- | --- | --- | --- |
| **Giảm trùng lặp & sai lệch danh sách** | Ràng buộc DB unique `(event, email)` & 1 nguồn dữ liệu duy nhất | Tỷ lệ bản ghi lỗi/trùng trên cùng sự kiện trước & sau | **Cơ chế đã verify; tác động thực tế chưa đo** |
| **Tăng tốc độ check-in tại cửa** | Quét QR cá nhân / tìm nhanh + khóa `FOR UPDATE` | Giây trung bình mỗi lượt SV khi dùng mạng hội trường | **Pending Pilot (`OQ-09`)** |
| **Giảm thời gian tổng hợp báo cáo** | Tổng hợp tự động + xuất CSV/PDF snapshot 1 bấm | Thời gian từ kết thúc sự kiện tới gửi báo cáo BCN | **Pending Pilot (`OQ-08/09`)** |
| **Trải nghiệm SV nhận vé & tra cứu** | Vé email PDF/QR thật + `/me` xem lịch sử & hủy chỗ | Tỷ lệ mở/nhận email không rơi Spam + SUS/CSAT | **Email kỹ thuật Verified; CSAT chưa đo** |
| **Chứng nhận & công tác CLB** | Cô lập dữ liệu đa CLB + duyệt tập trung ở `/admin` | Số CLB dùng thực tế ≥ 1 sự kiện/học kỳ | **Pending Client Approval (`OQ-01`)** |

## 3. Kết luận đánh giá giá trị

- **Mức độ hoàn thiện sản phẩm (Output):** Đáp ứng vượt mức phạm vi MVP học phần (từ 1 sự kiện local lên nền tảng EMS 3 Actor chạy live cloud + gửi email vé thật).
- **Kỷ luật sản phẩm (Product Thinking):** Không biến số test pass hay thời gian ms tổng hợp thành cam kết *"giảm 60% thời gian"* hay *"50% no-show"* khi chưa có baseline thực địa từ VSC.
