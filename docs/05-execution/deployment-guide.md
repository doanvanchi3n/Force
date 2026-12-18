---
title: Force — Hướng dẫn Triển khai & Vận hành (Deployment Guide)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Deployment Guide — Dự án Force

Tài liệu này hướng dẫn cấu hình và triển khai ứng dụng **Force** trên môi trường **Local / Staging nội bộ dùng dữ liệu giả**, đồng thời nêu rõ các điều kiện còn thiếu trước khi mở Public Production.

> [!WARNING]
> Tuyệt đối không dùng credential mẫu trong `.env.example`, `.env.test.example` hoặc `compose.yaml` cho môi trường dữ liệu thật. Không public ứng dụng lên internet hoặc gửi email thật khi chưa đóng `OQ-01`, `OQ-02`, `OQ-10`.

---

## 1. Yêu cầu Hạ tầng & Phiên bản

- **Node.js:** `24.23.0` (`.nvmrc`) | **npm:** `10.8.2`
- **Next.js:** `16.4.6` | **React:** `19.3.1` | **TypeScript:** `5.9.3`
- **PostgreSQL:** `16.16-alpine` (`pg` `8.23.1`)
- **Mail thử (Dev/Staging):** Mailpit `v1.21` (SMTP `1025`, Web UI `8025`)

## 2. Biến môi trường (Environment Variables)

Sao chép `.env.example` thành `.env.local` (tệp thật được `.gitignore`):

| Biến | Mục đích | Giá trị mẫu (Local Dev) |
| --- | --- | --- |
| `DATABASE_URL` | Kết nối runtime (role quyền tối thiểu `force_app`) | `postgresql://force_app:force_dev_app@127.0.0.1:55432/force_dev` |
| `MIGRATION_DATABASE_URL` | Kết nối chạy migration/seed (`force_admin`) | `postgresql://force_admin:force_dev_admin@127.0.0.1:55432/force_dev` |
| `APP_DB_PASSWORD` | Mật khẩu role `force_app` khi khởi tạo migration | `force_dev_app` |
| `EVENT_PUBLIC_CODE` | Mã sự kiện mặc định khi redirect từ `/` | `force-dev` |
| `APP_ORIGIN` | Origin hợp lệ để kiểm tra CSRF (`Origin`/`Host`) | `http://127.0.0.1:3000` |
| `SMTP_HOST` / `SMTP_PORT` | Máy chủ gửi OTP BTC | `127.0.0.1` / `1025` |
| `MAIL_FROM` | Địa chỉ người gửi OTP | `Force <no-reply@force.local>` |

*(Môi trường kiểm thử dùng `.env.test` riêng với `TEST_DATABASE=true`, DB kết thúc bằng `_test`, `APP_ORIGIN=http://127.0.0.1:3100`, `MAIL_TRANSPORT=file`.)*

## 3. Quy trình Triển khai Local / Staging (Dữ liệu giả)

```bash
# 1. Cài dependencies theo lockfile
npm ci

# 2. Tạo file cấu hình môi trường
cp .env.example .env.local

# 3. Khởi động PostgreSQL & Mailpit
docker compose up -d --wait db db-test mail

# 4. Chạy migration 001..007 & nạp dữ liệu mẫu
npm run db:migrate
npm run db:seed

# 5. (Tùy chọn) Nạp bộ dữ liệu trình diễn ~100 hồ sơ mẫu
npm run db:demo

# 6. Tạo tài khoản Ban tổ chức đầu tiên
npm run db:btc:admin -- --email ngan@example.com --name "Ngân"

# 7. Build và khởi chạy bản Production
npm run build
npm run start
```

Truy cập ứng dụng tại `http://127.0.0.1:3000` và hộp thư OTP tại `http://127.0.0.1:8025`.

## 4. Kiểm tra Bảo mật, Health Check & Backup/Recovery

- **Authentication & Email OTP:** BTC đăng nhập không mật khẩu qua OTP 6 số (hạn 10 phút, tối đa 5 lần sai, gửi lại sau 60 giây, DB chỉ lưu hash). Sinh viên dùng mã riêng 256-bit đổi cookie `HttpOnly; SameSite=Strict` 8 giờ.
- **Security:** `APP_ORIGIN` bắt buộc khớp `Origin`/`Host` cho các endpoint mutation; role `force_app` không có quyền DDL hoặc xóa/sửa ngoài phạm vi cho phép.
- **Health Check:** Hiện ứng dụng chưa có route `/api/health` chuyên biệt; có thể kiểm tra sống bằng HTTP `200` tại `/events/force-dev` hoặc `pg_isready` ở mức container PostgreSQL.
- **Backup, Recovery & Rollback Strategy (PostgreSQL):**
  - Sao lưu trước khi nâng cấp migration: `docker compose exec db pg_dump -U force_admin -d force_dev -F c -f /tmp/force_backup.dump`
  - Khôi phục / Rollback: Các migration `001`–`007` theo hướng tiến (forward-only, idempotent qua `schema_migrations`). Khi cần rollback phiên bản DB, khôi phục từ bản snapshot `pg_restore -U force_admin -d force_dev --clean /tmp/force_backup.dump` kết hợp chuyển lại mã nguồn/container bản trước đó.
  - **Lưu ý:** Không chạy `docker compose down -v` trên môi trường đang giữ dữ liệu thử nghiệm vì sẽ xóa volume `force_dev`.

## 5. Phương án Local Docker Demo Chuẩn hóa (Showcase Runbook)

Khi chưa có Staging URL công khai hoặc dịch vụ SMTP thật, sử dụng **Local Docker Demo** với dữ liệu giả ổn định:

```bash
# Khởi chạy DB + Mailpit và nạp dữ liệu trình diễn (~100 hồ sơ mẫu, 3 sự kiện)
docker compose up -d --wait db mail
npm run db:migrate
npm run db:seed
npm run db:demo
npm run db:btc:admin -- --email ngan@example.com --name "Ngân"
npm run build
npm run start
```

- **Kiểm tra Health sau khởi chạy:**
  - `GET http://127.0.0.1:3000/api/events/force-dev` trả về HTTP `200` JSON thông tin sự kiện.
  - Mailpit tại `http://127.0.0.1:8025` nhận được OTP khi đăng nhập `/btc/login`.
  - Dừng server sạch bằng `Ctrl+C`; không chạy `docker compose down -v` nếu muốn giữ dữ liệu demo.

## 6. Điều kiện Còn thiếu trước khi Staging / Public Production

1. **Hosting, CI/CD Deploy & TLS (`OQ-02`, `OQ-10`):** Repository đã có CI kiểm thử tự động (`.github/workflows/ci.yml`), nhưng chưa có tài khoản hosting (VPS/PaaS), tên miền HTTPS và người chịu trách nhiệm vận hành/chi phí.
2. **Dịch vụ Email thật (`OQ-02`):** Cần thay Mailpit bằng SMTP provider thực tế (có SPF/DKIM/DMARC) khi triển khai cho BTC thật.
3. **Diễn tập Backup/Restore & SLA (`OQ-09`, `OQ-10`):** Chưa đo baseline tải thực tế trên mạng công khai và chưa diễn tập khôi phục dữ liệu trên hạ tầng production.
4. **Phê duyệt Nghiệp vụ & Dữ liệu thật (`OQ-01`, `OQ-03`…`08`):** Chờ xác nhận từ VSC/nhóm.

