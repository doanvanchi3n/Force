---
title: Force — Hướng dẫn Triển khai & Vận hành (Deployment Guide)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Deployment Guide — Dự án Force

Tài liệu này hướng dẫn triển khai **Local Docker Demo dùng dữ liệu giả**. Tại lần rà soát ngày `2026-12-18`, repository chưa có hosting, staging environment, deploy workflow, deployment secret hay biến cấu hình hosting; chưa có bằng chứng về staging công khai.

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

## 3. Quy trình Triển khai Local Docker (Dữ liệu giả)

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
  - Tạo bản dump custom-format trong container DB rồi sao chép ra máy chủ; thay tên file bằng tên duy nhất theo thời gian và lưu ngoài Git:
    ```bash
    docker compose exec -T db pg_dump -U force_admin -d force_dev -Fc -f /tmp/force_dev.dump
    docker compose cp db:/tmp/force_dev.dump ./force_dev.dump
    ```
  - Kiểm tra khả năng đọc archive và thử restore vào **database scratch riêng**, không đụng `force_dev`:
    ```bash
    docker compose cp ./force_dev.dump db:/tmp/force_restore_check.dump
    docker compose exec -T db createdb -U force_admin force_restore_check
    docker compose exec -T db pg_restore -U force_admin --no-owner -d force_restore_check /tmp/force_restore_check.dump
    docker compose exec -T db psql -U force_admin -d force_restore_check -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
    docker compose exec -T db dropdb -U force_admin --force force_restore_check
    docker compose exec -T db rm -f /tmp/force_restore_check.dump
    ```
    Chọn tên scratch duy nhất; chỉ xóa đúng database scratch vừa tạo. Không chạy restore vào `force_dev` để kiểm tra định kỳ.
  - **Kết quả kiểm tra local ngày `2026-12-18`:** `pg_dump` tạo archive 49,917 byte; `pg_restore` khôi phục thành công 10 bảng public vào database scratch rồi scratch được xóa. Đây chỉ xác minh thao tác local với dữ liệu giả, không phải production restore drill, SLA, RPO/RTO hay backup ngoài host.
  - **Khôi phục thật:** Dừng ứng dụng, xác nhận đúng đích/backup và có bản sao an toàn hiện trạng. Tạo database thay thế và restore chỉ khi đã được operator phê duyệt; thao tác drop/recreate phá hủy toàn bộ dữ liệu hiện có ở đích:
    ```bash
    docker compose exec -T db dropdb -U force_admin --force force_dev
    docker compose exec -T db createdb -U force_admin force_dev
    docker compose exec -T db pg_restore -U force_admin --no-owner -d force_dev /tmp/force_dev.dump
    ```
    Các lệnh trên là ví dụ khôi phục có chủ đích, không chạy trong kiểm tra thường kỳ. Với môi trường thật cần thủ tục dừng ghi, xác thực backup và phê duyệt riêng.
  - **Rollback ứng dụng:** Chọn lại image/commit ứng dụng đã biết; migration `001`–`007` là forward-only. Khôi phục DB từ snapshot là thao tác disaster recovery, không phải rollback migration tự động.
  - **Lưu ý:** Không chạy `docker compose down -v` trên môi trường đang giữ dữ liệu thử nghiệm vì sẽ xóa volume `force_dev`. Không đưa file dump chứa dữ liệu vào Git.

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

## 6. Đánh giá Staging và Điều kiện Còn thiếu trước Public Deployment

1. **Hạ tầng đã kiểm tra:** Repository là public nhưng GitHub Actions secrets, repository variables và GitHub deployment environments hiện không có cấu hình; chỉ có workflow kiểm thử. Không tìm thấy hosting/deploy workflow hoặc domain/TLS được cấu hình.
2. **Local Docker Demo có đáp ứng Deployed MVP không?** Đáp ứng được demo/rehearsal trên máy đã cài Docker và cung cấp evidence ứng dụng/API hoạt động cục bộ; không đáp ứng môi trường staging chia sẻ hoặc deployment công khai có thể truy cập từ máy khác. Vì vậy checklist Deployed MVP giữ `PARTIAL` cho đến khi bên nghiệm thu xác nhận Local Demo đủ phạm vi hoặc nhóm duyệt/thiết lập staging.
3. **Phương án miễn phí và an toàn:** Chưa triển khai staging. GitHub Pages chỉ phục vụ static assets; ứng dụng hiện cần Next.js server, PostgreSQL và Mailpit/SMTP nên không thể thay staging bằng Pages. Một free-tier PaaS có thể phát sinh yêu cầu tài khoản, secrets, giới hạn/điều khoản và persistence; không có thông tin đăng nhập/hạ tầng hiện hữu để kiểm tra, nên không tự tạo account/service hoặc public app. Nhóm có thể quyết định nhà cung cấp sau khi rà điều khoản, bảo mật dữ liệu, quota, persistence, TLS và chi phí.
4. **Hosting, CI/CD Deploy & TLS (`OQ-02`, `OQ-10`):** Chưa có tài khoản hosting, domain HTTPS hay người chịu trách nhiệm vận hành/chi phí. CI workflow là verification, không phải deployment.
5. **Dịch vụ Email thật (`OQ-02`):** Cần SMTP provider được nhóm duyệt (SPF/DKIM/DMARC) nếu triển khai cho BTC thật.
6. **Diễn tập Backup/Restore & SLA (`OQ-09`, `OQ-10`):** Chưa đo baseline tải thực tế trên mạng công khai hoặc diễn tập recovery trên hạ tầng Pilot.
7. **Phê duyệt Nghiệp vụ & Dữ liệu thật (`OQ-01`, `OQ-03`…`08`):** Chờ xác nhận từ VSC/nhóm.
