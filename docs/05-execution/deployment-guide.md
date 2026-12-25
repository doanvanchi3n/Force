---
title: Force — Hướng dẫn Triển khai & Vận hành (Deployment Guide)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Deployment Guide — Dự án Force (Local & Cloud Production)

Tài liệu hướng dẫn triển khai dự án **Force EMS 3 Actor** ở cả hai môi trường: **Local Docker (Dev/Test)** và **Cloud Production thực tế (Vercel + Supabase + Resend)**.

> [!CAUTION]
> **Bảo mật:** Tuyệt đối không ghi mật khẩu DB, `RESEND_API_KEY`, chuỗi `DATABASE_URL` thật hoặc credential cá nhân vào Git hay tài liệu. Mọi biến bí mật chỉ được lưu ở `.env.local` (gitignore) và Vercel Encrypted Environment Variables.

---

## 1. Kiến trúc Cloud Production đang chạy (`https://force-delta.vercel.app`)

| Lớp | Dịch vụ | Cấu hình chính | Trạng thái (`2026-12-25`) |
| --- | --- | --- | --- |
| **Frontend & API** | **Vercel** (`force`) | Region **`sin1` (Singapore)**, `Node 24.x`, `Next.js 16.4.6` | **Live** tại `https://force-delta.vercel.app` |
| **Database** | **Supabase** (`force-events`) | Region **`ap-southeast-1` (Singapore)**, PostgreSQL `17.12`, IPv4 Supavisor pooler `:6543` | **Active Healthy** · RLS bật toàn bộ `public` |
| **DB Runtime Role** | `force_app` | Quyền tối thiểu (đọc/ghi nghiệp vụ, không DDL); role `force_seeder` đã xóa | **Active** |
| **File Storage** | PostgreSQL `bytea` | `event_materials.file_data` (`MATERIALS_STORAGE_MODE=db`) bền vững trên serverless | **Verified** (`940B %PDF-`) |
| **Email Vé thật** | **Resend HTTP API** | Tên miền **`mail.force.ap.vn`** (DKIM/SPF/DMARC) · `tickets@mail.force.ap.vn` | **Verified** |
| **Tên miền riêng** | **BKNS DNS** | `A force.ap.vn → 216.198.79.1`, `CNAME www → vercel-dns-017.com` | **DNS hợp lệ**, chờ Vercel cập nhật PSL `.ap.vn` |

## 2. Biến môi trường Cloud (Vercel)

Chỉ liệt kê **tên biến & vai trò** (không chứa giá trị bí mật):

| Biến môi trường | Loại | Vai trò |
| --- | --- | --- |
| `DATABASE_URL` | Sensitive | Chuỗi kết nối IPv4 Supavisor `:6543` của role `force_app` (**không** gắn `?sslmode=require`) |
| `DATABASE_SSL` | Config | `true` — kích hoạt `ssl: { rejectUnauthorized: false }` trong `src/infrastructure/postgres.ts` |
| `RESEND_API_KEY` | Sensitive | Khóa API gửi vé điện tử thật qua Resend |
| `MAIL_TRANSPORT` | Config | `resend` |
| `MAIL_FROM` | Config | `Force Events <tickets@mail.force.ap.vn>` |
| `MATERIALS_STORAGE_MODE` | Config | `db` (lưu PDF/tài liệu vào cột `bytea` của PostgreSQL) |
| `EVENT_PUBLIC_CODE` | Config | `force-dev` |
| `NEXT_PUBLIC_APP_URL` | Config | `https://force-delta.vercel.app` (chuyển sang `https://force.ap.vn` sau khi Vercel duyệt PSL) |
| `APP_ORIGIN` | Config | `https://force-delta.vercel.app` |
| `APP_ORIGINS` | Config | Danh sách origin tin cậy cho kiểm tra CSRF đa tên miền |

> [!WARNING]
> **Bẫy SSL với driver `pg` + Supabase:** Không thêm `?sslmode=require` vào `DATABASE_URL` vì `pg-connection-string` sẽ ép `verify-full` và gây lỗi `SELF_SIGNED_CERT_IN_CHAIN` trên Vercel. Giữ chuỗi sạch và dùng `DATABASE_SSL=true`.

## 3. Lệnh triển khai Vercel Production

```bash
# Đảm bảo kiểm tra sạch trước khi phát hành
npm run lint && npm run typecheck && npm test && npm run build

# Đẩy mã nguồn và deploy production
git push origin main
npx vercel --prod --yes
```

## 4. Triển khai Local Docker (Dev & Test độc lập)

```bash
cp .env.example .env.local
cp .env.test.example .env.test
docker compose up -d --wait db db-test mail
npm run db:migrate && npm run db:seed && npm run db:demo
npm run dev
```

- Ứng dụng chạy tại `http://127.0.0.1:3000`; hộp thư thử Mailpit tại `http://127.0.0.1:8025`.
- Quét QR bằng điện thoại trong mạng LAN: bật `ALLOW_LAN_ORIGIN=true`, đặt `NEXT_PUBLIC_APP_URL=http://<IP-LAN>:3000`, chạy `npm run dev:lan`.
- Kiểm thử cô lập DB `_test` (`55433`): chạy `npm run db:test:setup` rồi chạy tuần tự `npm run test:integration` và `npm run test:e2e`.

## 5. Sao lưu, Khôi phục & Rollback

- **Supabase Backup:** Sử dụng cơ chế snapshot/backup của dự án `force-events` trên dashboard Supabase trước khi chạy migration mới. Với local Docker dùng `pg_dump` / `pg_restore`.
- **Rollback ứng dụng:** Trên Vercel, dùng tính năng *Instant Rollback* về bản deploy ổn định trước đó hoặc `git revert` trên `main` rồi deploy lại.
- **Lưu ý dữ liệu thật (`OQ-10`):** Chưa mở thu thập dữ liệu sinh viên thật của VSC cho tới khi chốt quy trình backup định kỳ, retention và người trực vận hành.
