---
title: Force — Nhật ký Lỗi (Defect Log)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Defect Log — Dự án Force

Nhật ký ghi nhận **toàn bộ lỗi và giới hạn thực tế** phát hiện trong quá trình xây dựng Core Dev (`outdatev1`), nâng cấp EMS 3 Actor, triển khai Cloud Production và tinh chỉnh UI (`2026-12-18` → `2026-12-25`). Không tạo lỗi giả.

| Defect ID | Giai đoạn / Module | Mô tả lỗi | Mức độ | Trạng thái | Cách xử lý & Bằng chứng |
| --- | --- | --- | --- | --- | --- |
| **DEF-01** | Core Docs (`outdatev1`) | Tài liệu pha hiện tại, checklist và README bị trễ so với code `main` (`c8be2ce`). | Medium | **Resolved** | Đồng bộ tài liệu đợt Finalization `2026-12-18` (PR `#67`). |
| **DEF-02** | Test Env (`outdatev1`) | Trễ fixture sau migration `007` và `btc-registrations.spec.ts` làm cạn `btcLimiter` 30 OTP/phút. | High | **Resolved** | Sửa fixture `force-other`, cách ly session `btc_sessions`; đạt `86/86` Int & `60/60` E2E. |
| **DEF-03** | Tooling (`Windows`) | `python3` trên máy Windows cũ trỏ tới Store stub gây lỗi khi chạy `check-doc-links.py`. | Low | **Mitigated** | Môi trường Linux hiện tại chạy `python3 scripts/check-doc-links.py` trực tiếp ổn định. |
| **DEF-04** | Prototype vs Core | Sai khác `DX-01…08` ở prototype HTML cũ (`docs/03-ui-ux/prototypes/`). | Low | **Accepted / Documented** | Giữ nguyên prototype làm tham khảo lịch sử; app Next.js tuân thủ spec hiện hành. |
| **DEF-05** | Governance (`OQ-01…10`) | 10 câu hỏi mở với client VSC, retention dữ liệu và SLA pilot chưa được duyệt. | High | **Needs Human Approval** | Giữ dữ liệu mẫu; ghi minh bạch trong [decision-log.md](decision-log.md). |
| **DEF-06** | UI State (`src/ui/BtcEvent.tsx`) | Check-in rồi hoàn tác liên tiếp trên S06 không reload làm badge cũ che kết quả mới. | Medium | **Resolved** | So sánh `version` giữa `checkedResult` và `undoResult` ở `outdatev1` (`1543f59`). |
| **DEF-07** | DB Migration (`011`) | `011_fix_btc_command_receipts_constraint.sql` gọi `btrim(bigint)` gây lỗi khi migrate trên DB Supabase sạch. | High | **Resolved** | Sửa bỏ `btrim`, bỏ `NOT NULL` ở `access_secret_hash`, dùng partial unique index (`43ad54f`). |
| **DEF-08** | DB Schema (`015` / Supabase) | Thiếu cột `audit_entries.registration_version` trên DB sạch so với truy vấn của `btc-access.ts`. | High | **Resolved** | Bổ sung vào `015_cloud_ready_materials.sql` (`43ad54f`) và migration `017` trên Supabase `force-events`. |
| **DEF-09** | Cloud SSL (`pg` + Supabase) | Gắn `?sslmode=require` trong `DATABASE_URL` khiến driver `pg` ném lỗi `SELF_SIGNED_CERT_IN_CHAIN` qua Supavisor pooler. | Critical | **Resolved** | Gỡ `?sslmode=require` khỏi env Vercel, bật `DATABASE_SSL=true` để dùng `ssl: { rejectUnauthorized: false }` đúng `src/infrastructure/postgres.ts`. |
| **DEF-10** | QR Registration (`PosterUi.tsx`) | Quét mã QR đăng ký báo `PR_END_OF_FILE_ERROR` do `NEXT_PUBLIC_APP_URL` trỏ `force.ap.vn` trước khi Vercel xác minh PSL `.ap.vn`. | High | **Resolved** | Sửa `RegistrationQrPoster` ưu tiên HTTPS `window.location.origin` đang mở (`8bf1d7b`) và trỏ env Vercel về `https://force-delta.vercel.app`. |
| **DEF-11** | UI Consistency (`/` & `/clubs`) | Lệch phong cách giữa `/` và `/clubs`; icon emoji OS trên Poster cover trông thiếu chuyên nghiệp và lặp lại. | Medium | **Resolved** | Thay toàn bộ emoji bằng 11 họa tiết SVG duotone riêng (`EventArtwork.tsx`), khôi phục Poster UI năng động cho `/` và đồng bộ `/clubs` (`59046ec`). |
| **DEF-12** | Custom Domain (`force.ap.vn`) | DNS `A`/`CNAME` trên BKNS đã hợp lệ (`misconfigured: false`) nhưng Vercel báo `verified: false` do PSL chưa nhận đuôi `.ap.vn`. | Low | **Mitigated / External Wait** | Hệ thống chạy live ổn định tại `https://force-delta.vercel.app`; tên miền email `mail.force.ap.vn` đã `Verified` trên Resend. Đã gửi hỗ trợ Vercel Community và sẵn sàng bật bản ghi TXT `_vercel`. |

## Ghi chú phòng ngừa lỗi lặp lại

- Các ảnh trên `/clubs` dùng `loading="lazy"` và một số thẻ CLB hơi hẹp khiến nút `Xem chi tiết →` xuống dòng ở màn hình desktop — đây là cải tiến thẩm mỹ nhỏ (Enhancement), chưa cản trở nghiệp vụ.
- Hai warning `@next/next/no-img-element` tại `src/ui/ClubPages.tsx` được giữ nguyên có chủ đích để tránh phát sinh chi phí Image Optimization của Vercel cho ảnh nội bộ đã tối ưu sẵn.
