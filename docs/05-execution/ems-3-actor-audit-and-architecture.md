---
title: Force — Audit, Kiến trúc & Lộ trình nâng cấp EMS 3 Actor
status: active
updated: 2026-12-24
tags: [force, ems, architecture, rbac]
---

# Báo cáo Audit & Kiến trúc Event Management System (EMS) 3 Actor

## Phase 1 — Audit hệ thống trước nâng cấp

**Công nghệ giữ nguyên:** Next.js 16.4.6 App Router, React 19.3.1, TypeScript 5.9.3, PostgreSQL 16 (`pg`), Vitest 4, Playwright.

| Nhóm | Đã có trước nâng cấp | Khoảng trống phát hiện |
| --- | --- | --- |
| **User (Sinh viên)** | Khám phá, đăng ký/hủy, vé QR, `/me` 4 tab, đánh giá 1–5 sao, đề xuất mở CLB | Thiếu yêu thích, chuông thông báo, hỏi đáp Q&A, báo cáo vi phạm, chứng nhận điện tử, Google Calendar, quyền riêng tư & sở thích gợi ý |
| **Club (CLB)** | Tạo/sửa sự kiện cô lập theo `club_id`, check-in QR, gửi duyệt, broadcast email, báo cáo CSV | Thiếu quản lý hồ sơ CLB tự phục vụ, mời thành viên CLB theo chức vụ (`lead`/`coordinator`/`staff`), uy tín CLB, xóa sự kiện nháp, nhắc lịch tự động, tỷ lệ hủy/vắng mặt, in PDF, quyền hiển thị `unlisted`, chứng nhận |
| **Admin (Quản trị)** | Duyệt CLB, duyệt sự kiện có cảnh báo trùng phòng/giờ, audit log cơ bản, test email | Thiếu quản lý người dùng ngay trong `/admin`, gắn nổi bật/ẩn vi phạm, xử lý báo cáo, kiểm duyệt đánh giá, quản lý danh mục, thông báo toàn hệ thống, biểu đồ tăng trưởng & top CLB/sự kiện |
| **RBAC / Multi-role** | Chặn cứng `participant` khỏi `/btc` | Một sinh viên được Chủ nhiệm CLB mời làm Ban điều hành/CTV không vào được khu CLB nếu không nâng vai trò toàn cục |

## Phase 2 — Thiết kế dữ liệu & Phân quyền chuẩn

Mô hình quan hệ chuẩn:

`User (btc_principals)` → `Club Membership (club_memberships: lead | coordinator | staff)` → `Club (clubs)` → `Event (events)` → `Registration (registrations)` → `Check-in / Certificate`

Migration `db/migrations/009_ems_enterprise_upgrade.sql` bổ sung:
- `club_memberships.club_role`: `lead` | `coordinator` | `staff` (hỗ trợ **Multi-role** cho tài khoản `participant`).
- `btc_principals`: `privacy_hide_email`, `interests[]`.
- `events`: `visibility` (`public` | `unlisted`), `featured`, `hidden_by_admin`, `materials`, `certificate_enabled`, `recurrence_rule`, `share_clicks`.
- `registrations`: `certificate_code UNIQUE`.
- `event_feedbacks`: `hidden`.
- Bảng mới: `event_favorites`, `event_discussions`, `event_reports`, `notifications`, `event_categories` (seed 6 danh mục mặc định).

## Phase 3 — Triển khai (Full-stack Database → API → UI)

- **Contracts & RBAC:** `src/contracts/btc-access.ts`, `src/contracts/registration.ts`, `src/domain/rbac.ts`, `src/domain/csv.ts`, `src/domain/btc-access.ts`.
- **Services & PostgreSQL Store:** `src/application/ems.ts`, `src/infrastructure/ems.ts`, `src/infrastructure/btc-access.ts`, `src/infrastructure/platform.ts`, `src/infrastructure/postgres.ts`.
- **14 API Routes mới / mở rộng:**
  - User: `/api/me/notifications`, `/api/me/favorites`, `/api/me/registrations/[eventCode]/[registrationId]/certificate`, `/api/events/[eventCode]/discussions`, `/api/events/[eventCode]/report`.
  - Club: `/api/btc/clubs/workspace`, `/api/btc/clubs/[slug]`, `/api/btc/clubs/[slug]/members`, `DELETE /api/btc/events/[eventCode]`, `/api/btc/events/[eventCode]/remind`.
  - Admin: `/api/admin/events/[eventCode]/moderate`, `/api/admin/reports/[id]`, `/api/admin/feedbacks/[id]`, `/api/admin/categories`, `/api/admin/announcements`.
- **Giao diện 3 Actor:**
  - **User:** Chuông thông báo + đa vai trò trong `SiteFrame.tsx`, sắp xếp `ExploreEvents.tsx`, Yêu thích + Google Calendar + Hỏi đáp Q&A + Báo cáo vi phạm trong `EventPanel.tsx`, tab Yêu thích + Chứng nhận điện tử PDF + Sở thích & Quyền riêng tư trong `MyEventsView.tsx`.
  - **Club:** `BtcClubs.tsx` (uy tín CLB, sửa hồ sơ, mời/gỡ thành viên), `BtcEvent.tsx` (Q&A reply, nhắc lịch tự động, xóa sự kiện nháp), `BtcReport.tsx` (tỷ lệ Check-in / Hủy / No-show, In PDF / CSV), `BtcCreateEvent.tsx` (`visibility`, `certificateEnabled`, `recurrenceRule`).
  - **Admin:** `AdminPortal.tsx` 6 tab (Tổng quan & Biểu đồ tăng trưởng, Người dùng, Duyệt CLB, Kiểm duyệt sự kiện, Nội dung & Vi phạm, Nhật ký hệ thống).

## Phase 4 & 5 — Mở rộng thực tế & Triển khai Cloud Production (24/12/2026)

Các migrations bổ sung (`010`–`015`):
- `010_event_materials_and_tickets.sql`: Bảng `event_materials` quản lý tài liệu/slide/recording theo quyền (`public` / `registered` / `checked_in`) và thời điểm phát hành (`before` / `during` / `after`).
- `011_fix_btc_command_receipts_constraint.sql`: Sửa `command_receipts` hỗ trợ đồng thời owner (`access_secret_hash`) và BTC (`principal_id bigint` + partial unique index).
- `012_club_identity_media.sql`: Bổ sung `short_name`, `logo_url`, `cover_image_url` cho danh bạ **21 CLB VKU** (`/clubs`, `/clubs/[slug]`, 35 ảnh tối ưu tại `public/images/clubs/`).
- `013_competition_and_policy.sql`: Chính sách/thể lệ PDF (`category='policy'`), 3 bảng cuộc thi (`competition_submissions`, `competition_evaluations`, `competition_results`), bổ sung quyền `judge` cho Giám khảo trong `event_memberships`.
- `014_ticket_email_tracking.sql`: Theo dõi gửi vé điện tử (`ticket_email_status`, `ticket_email_sent_at`, `ticket_email_error`, `ticket_email_attempts`, `ticket_email_provider_id`). Vé sinh QR PNG inline (CID) + PDF vector QR (`src/domain/ticket-artifacts.ts`) và gửi qua **Resend HTTP API** từ tên miền đã xác minh **`mail.force.ap.vn`** (`DKIM/SPF/DMARC Verified`).
- `015_cloud_ready_materials.sql`: Lưu nhị phân tệp `file_data bytea` ngay trong PostgreSQL cho môi trường Serverless (fallback `.data/materials/` ở local) và đảm bảo cột `audit_entries.registration_version` khớp với `src/infrastructure/btc-access.ts`.

**Kiến trúc Cloud Production:**
- **Frontend & API:** Vercel project `force` (Region **`sin1` Singapore**, `Node 24.x`), live tại `https://force-delta.vercel.app`. Hỗ trợ CSRF đa origin tin cậy (`APP_ORIGIN`, `APP_ORIGINS`, `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL`). Tên miền `force.ap.vn` đã trỏ DNS `A`/`CNAME` trên BKNS, chờ Vercel cập nhật PSL `.ap.vn`.
- **Database:** Supabase project **`force-events`** (Region **`ap-southeast-1` Singapore**, Postgres 17.12), kết nối IPv4 qua Supavisor Transaction Pooler `:6543` với SSL (`DATABASE_SSL=true`). Đã bật **RLS** toàn bộ bảng `public`, thu hồi quyền `anon`/`authenticated`, chỉ dùng role runtime tối thiểu **`force_app`** (role tạm `force_seeder` đã xóa ngay sau khi nạp dữ liệu).

## Giả định & Điểm để dành cho bản Pilot

- Chứng nhận điện tử phát hành bằng giao diện in/PDF trực tiếp kèm mã xác thực duy nhất (`CERT-...`).
- Nhắc lịch tự động được kích hoạt chủ động bởi Ban tổ chức qua API `/api/btc/events/[eventCode]/remind`; chưa gắn cron daemon nền trong môi trường dev cục bộ.
- Các câu hỏi mở pilot (`OQ-01…10`) vẫn giữ nguyên trạng thái mở trong [[docs/05-execution/decision-log|Decision Log]].
