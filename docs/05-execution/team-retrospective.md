---
title: Force — Tổng kết Nhóm & Bài học Kinh nghiệm (Team Retrospective)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Team Retrospective — Dự án Force (6 Tuần)

## 1. Dòng thời gian thực tế theo lịch sử Git

| Thời điểm | Mốc chính | Bằng chứng Git / Tài liệu |
| --- | --- | --- |
| `2026-11-10` → `11-18` | Chọn đề tài sự kiện CLB (`D-01`), nghiên cứu bàn giấy & khảo sát Tuần 2 (`TV04`/`TV05`), chuẩn hóa UX (`D-02`) | `b1b9338`, `docs/_archive/` |
| `2026-12-01` | Tinh gọn Knowledge Vault theo cấu trúc PDF; chốt Next.js/TS/PostgreSQL (`D-05`) | `0947989`, `decision-log.md` |
| `2026-12-02` → `12-12` | Hoàn tất Core Dev `US-01…11` theo lát cắt (PR `#44` → `#64`, `c8be2ce`) | Nhánh `outdatev1` |
| `2026-12-18` | QA/CI/Release/Audit đợt 1 (`DEF-01`, `DEF-02`, `DEF-06`, PR `#67`–`#71`) | `07e154f`, `db0e0d4` |
| `2026-12-22` → `12-23` | Bản mẫu `/mock` → áp dụng UI Poster + nâng cấp **EMS 3 Actor** (`D-15…D-20`) | `c955a81`, `43ad54f` |
| `2026-12-24` | Danh bạ 21 CLB VKU, thể lệ PDF, cuộc thi + `judge`, **Resend `mail.force.ap.vn`**, deploy **Vercel + Supabase** (`D-21…D-23`) | `57cc837`, `8bf1d7b`, `35f89ea` |
| `2026-12-25` | Khôi phục **Poster UI năng động** + 11 **SVG artwork mới** (`D-24`), hoàn thiện **36/36 tài liệu** & Slide báo cáo bảo vệ | `59046ec` |

## 2. What Went Well (Điểm làm tốt)

- **Triển khai theo từng lát cắt giá trị:** Đi vững từ `E-01 → E-02 → E-03`, giữ sạch kiến trúc 5 tầng nên khi mở rộng lên 3 Actor, 21 CLB, Cuộc thi và Cloud không phải viết lại lõi.
- **Kỹ thuật thực chiến & bảo mật:** Áp dụng đúng `FOR UPDATE` chống race condition, idempotency `requestKey`, CSV snapshot `REPEATABLE READ`, Supabase RLS + `force_app`, Resend DKIM/SPF/DMARC thật và QR ISO/IEC 18004 quét bằng điện thoại.
- **Kiểm chứng trực quan liên tục:** Kết hợp Playwright kiểm tra cả Desktop (`1440px`) lẫn Mobile (`390px`) giúp phát hiện sớm lỗi logo lazy-load, tràn ngang và lệch phong cách `/clubs` vs `/`.
- **Trung thực chứng cứ:** Luôn phân tách rõ *Product Output* vs *Product Outcome* và không tự đóng `OQ-01…10`.

## 3. What Went Wrong & Vướng mắc đã gặp

- **Trễ đồng bộ tài liệu sau mỗi đợt merge nhanh:** Khi gom nhánh từ `feat/event-platform-ui` sang `main`, một số tài liệu tuần 5–6 và `.github/workflows/ci.yml` nằm lại ở `outdatev1` → đã khôi phục và cập nhật đầy đủ ngày `25/12/2026`.
- **Bẫy môi trường Cloud (`DEF-07…10`, `DEF-12`):** Lỗi migration trên DB sạch (`011`/`015`), lỗi SSL `pg` với `?sslmode=require`, QR trỏ nhầm tên miền chưa qua PSL `.ap.vn` → đã khắc phục triệt để và ghi vào AI Skills Kit.
- **Vòng lặp UX (2 lượt hiểu nhầm ý người dùng):** Ban đầu đồng bộ `/` theo kiểu `/clubs` quá phẳng, sau đó tiết chế cả hai; đến khi đối chiếu lại ảnh gốc thì nhận ra người dùng thích style Poster năng động ban đầu, chỉ muốn bỏ emoji cũ → đã khôi phục đúng tinh thần + SVG artwork mới (`59046ec`).

## 4. Action Items (Cải tiến cho giai đoạn tiếp theo)

| Mã | Hành động | Chủ sở hữu | Trạng thái |
| --- | --- | --- | --- |
| **AI-01** | Khôi phục CI GitHub Actions & đồng bộ đủ 36/36 tài liệu trên `main` | Nhóm kỹ thuật | **Done (`2026-12-25`)** |
| **AI-02** | Chạy lại DB Integration & E2E trên Docker `_test` cho các API mở rộng (`009`…`015`) | QA / Dev | **Next Step** |
| **AI-03** | Theo dõi Vercel PSL duyệt tên miền `force.ap.vn` & chuyển `NEXT_PUBLIC_APP_URL` | DevOps | **Waiting External** |
| **AI-04** | Tối ưu `loading="eager"` cho ảnh đầu trang `/clubs` và căn hàng nút chân thẻ | Frontend | **Backlog (Minor)** |
| **AI-05** | Xin xác nhận đầu mối & chạy **Human UAT thực địa** cùng VSC (`OQ-01…10`) | PO / Trưởng nhóm | **Open** |

## 5. Ý kiến cá nhân thành viên (`Pending Team Input`)

*Ghi nhận trung thực: phần cảm nhận cá nhân từng thành viên để trống cho nhóm tự điền sau buổi bảo vệ.*

```text
- Thành viên / Vai trò: [...]
- Điều tâm đắc nhất sau 6 tuần: [...]
- Bài học lớn nhất & đề xuất cải tiến: [...]
```
