# Force / Chuyende3

Nền tảng quản lý & đăng ký sự kiện câu lạc bộ sinh viên **Force (EMS 3 Actor: Admin / Câu lạc bộ / Sinh viên)** xây dựng trên Next.js 16 + TypeScript + PostgreSQL (`pg`). Dự án đã hoàn thiện đầy đủ luồng đăng ký/tra cứu/hủy (US-01…05), vận hành BTC/check-in/báo cáo CSV (US-06…11), **Danh bạ 21 CLB VKU**, **Quản lý Tài liệu & Thể lệ PDF**, **Cuộc thi đa hình thức + Giám khảo (`judge`)**, **Email vé điện tử thật qua Resend** (`tickets@mail.force.ap.vn`, kèm QR PNG inline & PDF đính kèm), và triển khai live trên **Vercel (`sin1`) + Supabase (`ap-southeast-1`)**. Vẫn dùng bộ dữ liệu mẫu trình bày; chưa xác nhận phê duyệt chính thức từ VSC và `OQ-01…10` còn mở cho pilot dữ liệu thật.

Bắt đầu tại [docs/00-index.md](docs/00-index.md), rồi chọn việc ở [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Mở thư mục gốc bằng Obsidian như một vault; không cần plugin cộng đồng. Liên kết trong tài liệu dùng định dạng Obsidian, README này mở được trên GitHub.

Kho đã được tinh gọn ngày 01/12/2026 theo cấu trúc PDF: sản phẩm, kiến trúc, UX, kỹ thuật và thực thi. [Archive có checksum](docs/_archive/README.md) giữ hồ sơ cũ. VSC vẫn là client tiềm năng; việc triển khai dev không xác nhận client approval hoặc đóng các OQ cho dữ liệu thật.

- [Phạm vi và non-goals](docs/01-product/overview.md)
- **[Báo cáo & Đối chiếu 36/36 tiêu chí VKU Agile Project Management](docs/05-execution/checklist-evidence-map.md)** — [Slide HTML tương tác](docs/05-execution/presentation/index.html) · [Force-Final-Presentation.pdf](docs/05-execution/Force-Final-Presentation.pdf) · [Kịch bản Live Demo 7 phút & Q&A](docs/05-execution/final-demo-script.md)
- [QA, Release, Triển khai & Hướng dẫn 3 Actor](docs/05-execution/test-execution-report.md) · [AC→Test Matrix](docs/05-execution/ac-to-test-traceability.md) · [Defect Log](docs/05-execution/defect-log.md) · [UAT](docs/05-execution/uat-results.md) · [Deployment Guide](docs/05-execution/deployment-guide.md) · [Release Notes](docs/05-execution/release-notes.md) · [Usage Guide](docs/05-execution/product-usage-guide.md)
- [AI Skills Kit (4/4 vai trò)](docs/04-engineering-rules/ai-skills-kit.md) · [Product Value Assessment](docs/05-execution/product-value-assessment.md) · [Team Retrospective](docs/05-execution/team-retrospective.md)
- [11 story,36 AC và14 business rules](docs/01-product/acceptance-criteria.md)
- [Task checklist](docs/05-execution/tasks-checklist.md) và [quyết định/OQ](docs/05-execution/decision-log.md)
- [Bàn giao cho thành viên/AI tiếp tục](docs/05-execution/team-handoff.md) — cấu trúc nhánh (`main` / `outdatev1` / `olddate`), cách resume và xử lý lỗi môi trường
- [Audit & Kiến trúc EMS 3 Actor](docs/05-execution/ems-3-actor-audit-and-architecture.md) — thiết kế dữ liệu, phân quyền đa vai trò, migrations `009`…`015` và hạ tầng Cloud
- [Phạm vi & Kiến trúc tích hợp AI (Gemini · AI-01/02/03)](docs/02-architecture/ai-integration-scope.md) — nguyên tắc *AI Enhancement, Not Feature Duplication*, bảo mật key & cache `contentHash`
- [Hướng dẫn khu Ban tổ chức](docs/05-execution/btc-guide.md) — đăng nhập OTP, vai trò, tạo sự kiện, cách gắn US-07…11 vào guard và tab có sẵn
- [Prototype Campus Friendly](docs/03-ui-ux/prototypes/index.html) — HTML cục bộ có fixture và sai khác DX, không là ứng dụng vận hành
- [Cài BMAD/UI UX Pro Max và quy trình nhóm](docs/04-engineering-rules/coding-and-testing-rules.md)

Cài công cụ trên máy thành viên: `bash scripts/install-skills.sh`. Riêng design: `python3 scripts/install-design-skill.py`. Tuân thủ [AGENTS.md](AGENTS.md); upstream, render và skill cài đặt là hạ tầng, không phải tài liệu cần nạp hết khi code.

## Chạy core dev từ DB trống

Yêu cầu Node **24.23.0** (`.nvmrc`), npm **10.8.2**, Docker với Compose v2. Manifest/lockfile pin Next **16.4.6**, React **19.3.1**, TypeScript **5.9.3**, pg **8.23.1**; Compose pin PostgreSQL **16.16-alpine**. Không cần ORM hoặc font ngoài; mail OTP của BTC chỉ đi vào hộp thư thử Mailpit **v1.21** trong Compose.

```bash
nvm install
nvm use
npm install --global npm@10.8.2
npm ci
cp .env.example .env.local
docker compose up -d --wait db db-test mail
npm run db:migrate
npm run db:seed
npm run build
npm run dev
```

Mở `http://127.0.0.1:3000`. Sự kiện hư cấu nằm tại `/events/force-dev`; form tại `/events/force-dev/register`. Migration001…003 idempotent theo `schema_migrations`,003 thêm owner_sessions mà giữ dữ liệu Registration/audit/receipt cũ; seed không ghi đè cờ/lịch đang có. DB dev có volume bền vững. Credential trong Compose/`.env.example` chỉ dành cho fixture cục bộ, tuyệt đối không dùng cho môi trường dữ liệu thật.

Mở/đóng nhận bằng cấu hình server trong DB dev; không suy từ ngày fixture:

```bash
docker compose exec db psql -U force_admin -d force_dev -c "UPDATE events SET accepting_registrations = false WHERE public_code = 'force-dev'"
```

Đổi `false` thành `true` để mở lại. App role không có quyền đổi cờ. Một kết quả đã commit vẫn được replay bằng cùng key/secret dù sau đó đóng nhận.

Đăng nhập Ban tổ chức (US-06, D-10/D-12) bằng email + mã OTP gửi qua email, không mật khẩu. Tạo tài khoản Ban tổ chức đầu tiên (tạo sự kiện, thấy mọi sự kiện, quản lý người dùng):

```bash
npm run db:btc:admin -- --email ngan@example.com --name "Ngân" --password "mat-khau-manh"
```

Mở `/login` để đăng nhập ngay bằng **Email + Mật khẩu** (có tab **Đăng ký** tạo tài khoản sinh viên mới không cần OTP, và mục **Quên mật khẩu hoặc chưa đặt mật khẩu?** gửi mã OTP 6 số qua email thật). Đường dẫn cũ `/btc/login` vẫn giữ nguyên luồng OTP qua Mailpit/SMTP để tương thích ngược. Ban tổ chức bấm “+ Tạo sự kiện” để mở sự kiện mới (trang công khai `/events/{mã}` nhận đăng ký ngay nếu chọn mở), và thêm Ban tổ chức/cộng tác viên tại `/btc/users`: email, họ tên, mật khẩu tùy chọn, vai trò, CLB/sự kiện và quyền, khóa/mở tài khoản. Mã OTP có hạn 10 phút, tối đa 5 lần sai, gửi lại sau 60 giây.

Nạp dữ liệu trình bày cho DB dev (D-11): đổi nội dung `force-dev`, thêm hai sự kiện CLB, khoảng 100 lượt đăng ký mẫu và hai thành viên BTC mẫu với email `@example.com`; chạy lại không tạo trùng, script từ chối DB test:

```bash
npm run db:demo
```

Sau khi chạy `npm run db:demo`, bạn có thể đăng nhập ngay tại `/login` bằng bộ tài khoản mẫu đầy đủ 3 Actor (chỉ dùng cho DB dev cục bộ):

| Vai trò | Email | Mật khẩu | Phạm vi |
| --- | --- | --- | --- |
| **Quản trị viên (`admin`)** | `admin@force.local` | `Admin@123` | Toàn quyền tại `/admin` và `/btc/users` (có sẵn 1 CLB & 1 sự kiện chờ duyệt) |
| **Chủ nhiệm CLB Kỹ năng (`organizer`)** | `clb.kynang@force.local` | `Club@123` | CLB đã xác minh (`verified = true`), tự công bố sự kiện tại `/btc` |
| **Chủ nhiệm CLB Công nghệ & AI (`organizer`)** | `clb.ai@force.local` | `Club@123` | CLB chưa xác minh, cô lập dữ liệu riêng khỏi CLB Kỹ năng |
| **Cộng tác viên (`member`)** | `ctv@force.local` | `Club@123` | Chỉ truy cập sự kiện `force-dev` (xem, check-in, hoàn tác) |
| **Giám khảo (`member` + `judge`)** | `giamkhao@force.local` | `Judge@123` | Chấm điểm các cuộc thi được phân công (`/btc/events/vku-hackathon-2026/competition`) |
| **Người dùng / Sinh viên (`participant`)** | `sinhvien@force.local` | `User@123` | Trang cá nhân `/me` (vé QR, lịch sử, nộp bài thi, đánh giá sao) |

*(Ngoài ra 2 thành viên BTC cũ `hoang.nam@example.com`, `thu.ha@example.com` cũng dùng mật khẩu `Club@123`.)*

## Mô hình 3 Actor, Email thật & Quét QR đăng ký bằng điện thoại (D-19)

Nền tảng hỗ trợ đầy đủ 3 nhóm người dùng độc lập, đồng bộ phân quyền từ DB đến UI:

1. **Người dùng / Sinh viên (`/login`, `/me`, `/clubs/register`)**:
   - Đăng ký & đăng nhập thông thường bằng **Email + Mật khẩu** (`scrypt`) tại `/login` (không cần chờ OTP mỗi lần). **Quên / Đặt lại mật khẩu** vẫn gửi mã OTP 6 số qua email thật.
   - Thanh điều hướng **hiển thị đúng theo vai trò**: khách chưa đăng nhập chỉ thấy `Sự kiện`, `CLB`, `Đăng ký`, `Đăng nhập`; sinh viên thấy thêm `Của tôi` và `Đăng xuất`; CLB thấy thêm `Ban tổ chức`; chỉ Admin thấy `Quản trị`.
   - Quản lý lịch sử đăng ký tại `/me` (4 tab: Sắp tới, Đã tham dự, Đã qua chưa check-in, Đã hủy), mở vé **QR check-in**, tự hủy chỗ (tự đôn hàng chờ), **đổi/đặt mật khẩu** và gửi **đánh giá 1–5 sao** sau sự kiện.
   - Gửi đề xuất thành lập CLB mới tại `/clubs/register`. Khi Quản trị viên duyệt, người đề xuất tự động trở thành **Chủ nhiệm CLB (`organizer`)**.
2. **Câu lạc bộ chủ quản (`/btc`, `/btc/events`, `/btc/events/[code]`)**:
   - **Cô lập dữ liệu theo CLB**: Chủ nhiệm CLB (`organizer`) chỉ tạo và quản lý sự kiện thuộc CLB mình làm `lead`; Cộng tác viên (`member`) chỉ thao tác đúng sự kiện & 8 quyền chi tiết được giao.
   - CLB đã xác minh (`verified = true`) tự công bố sự kiện ngay; CLB chưa xác minh gửi sự kiện vào hàng đợi kiểm duyệt của Admin (`pending_review`).
   - Hỗ trợ **in/tải QR Poster đăng ký**, **gửi email thông báo hàng loạt (Broadcast)** tới người đã đăng ký, check-in QR tại cửa và xuất CSV kèm tổng hợp đánh giá sao.
3. **Quản trị viên hệ thống (`/admin`, `/btc/users`)**:
   - Duyệt đề xuất CLB mới, bật/tắt tích Xác minh CLB hoặc tạm khóa CLB vi phạm.
   - Kiểm duyệt sự kiện kèm **cảnh báo tự động khi trùng địa điểm & khung giờ** với sự kiện khác.
   - Phân quyền 3 Actor + gán CLB phụ trách tại `/btc/users`, xem nhật ký hệ thống (`system_audit_logs`) và kiểm tra gửi email thật trực tiếp tại `/admin`.

### Cấu hình gửi Email thật

Mặc định môi trường dev dùng Mailpit cục bộ (`http://127.0.0.1:8025`). Để gửi email tới địa chỉ thật (Gmail, Outlook, email trường học), chỉ cần chỉnh `.env.local` theo một trong hai kênh:

- **Gmail / Brevo / Outlook SMTP (STARTTLS 587 hoặc SMTPS 465)**:
  ```env
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=your-account@gmail.com
  SMTP_PASS=your-16-char-app-password
  MAIL_FROM=Force Events <your-account@gmail.com>
  ```
- **Resend HTTP API**:
  ```env
  RESEND_API_KEY=re_xxxxxxxxxxxxx
  MAIL_FROM=Force Events <events@yourdomain.com>
  ```

Sau đó đăng nhập `/admin` để kiểm tra trạng thái Mailer và bấm **Gửi email kiểm tra**.

## Triển khai Cloud Production (Vercel + Supabase + Resend)

Hệ thống đã được chuẩn hóa để chạy bền vững trên môi trường serverless:

- **Ứng dụng (Vercel):** project `force` (Region **`sin1` Singapore**, `Node 24.x`), bản live hiện tại tại `https://force-delta.vercel.app`.
  - Tên miền riêng `force.ap.vn` đã trỏ DNS `A @ -> 216.198.79.1` và `CNAME www` trên BKNS; hiện đang chờ Vercel cập nhật Public Suffix List (PSL) cho đuôi `.ap.vn`.
- **Cơ sở dữ liệu (Supabase):** project `force-events` (Region **`ap-southeast-1` Singapore**, PostgreSQL 17), kết nối IPv4 qua **Supavisor Transaction Pooler `:6543`**, bật **RLS** toàn bộ bảng `public`, thu hồi quyền `anon`/`authenticated`, chỉ dùng role runtime tối thiểu `force_app`.
  - File tài liệu & PDF thể lệ (`event_materials`) lưu trực tiếp vào cột `file_data bytea` trong PostgreSQL khi chạy serverless (`MATERIALS_STORAGE_MODE=db`), tránh mất tệp khi redeploy/cold start.
- **Email vé điện tử thật (Resend):** tên miền gửi **`mail.force.ap.vn`** đã xác minh đầy đủ DKIM/SPF/DMARC (`Verified`). Mỗi lượt đăng ký gửi kèm ảnh **QR PNG inline (`cid:ticket-qr`)** và tệp **PDF vé vector QR** từ `Force Events <tickets@mail.force.ap.vn>`.
- **Biến môi trường trên Vercel** *(tuyệt đối không lưu giá trị bí mật vào Git)*:
  - `DATABASE_URL` (`sensitive`), `DATABASE_SSL=true`
  - `RESEND_API_KEY` (`sensitive`), `MAIL_TRANSPORT=resend`, `MAIL_FROM=Force Events <tickets@mail.force.ap.vn>`
  - `MATERIALS_STORAGE_MODE=db`, `EVENT_PUBLIC_CODE=force-dev`
  - `APP_ORIGIN`, `APP_ORIGINS`, `NEXT_PUBLIC_APP_URL`
- **Lưu ý kết nối `pg` với Supabase:** không gắn `?sslmode=require` trong `DATABASE_URL` vì `pg-connection-string` sẽ ép `verify-full` và gây `SELF_SIGNED_CERT_IN_CHAIN`; sử dụng `DATABASE_SSL=true` để code dùng `ssl: { rejectUnauthorized: false }` đúng theo `src/infrastructure/postgres.ts`.

### Cấu trúc nhánh Git

- **`main`**: mã nguồn chính hiện hành (EMS 3 Actor, Danh bạ 21 CLB VKU, Tài liệu/Thể lệ PDF, Cuộc thi, Vé Resend, Cloud).
- **`outdatev1`**: bản lưu nguyên trạng của nhánh `main` cũ (gồm PR #71 và `checklist-evidence-map.md`) trước khi nâng cấp.
- **`olddate`**: bản lưu trữ kho cũ trước đợt tinh gọn ngày 01/12/2026.

### Quét mã QR bằng điện thoại để mở form đăng ký

Mỗi sự kiện đều tự động tạo mã **QR chuẩn ISO/IEC 18004** trỏ trực tiếp tới `${NEXT_PUBLIC_APP_URL}/events/${eventCode}/register` (hiển thị trên trang chi tiết sự kiện và tab Tổng quan BTC). Để điện thoại trong cùng mạng Wi-Fi quét được:

1. Thêm vào `.env.local`:
   ```env
   ALLOW_LAN_ORIGIN=true
   NEXT_PUBLIC_APP_URL=http://<IP-LAN-của-máy>:3000
   ```
2. Khởi chạy server lắng nghe mạng LAN:
   ```bash
   npm run dev:lan
   ```
3. Mở trang sự kiện (hoặc mục **Mã QR quét bằng điện thoại** trong `/btc/events/<mã>`), dùng camera điện thoại quét QR để mở thẳng form đăng ký.

## Kiểm thử

Tạo `.env.test` riêng từ mẫu đã theo dõi; `.env.local`/`.env.test` thật được gitignore:

```bash
cp .env.test.example .env.test
npm run db:test:setup
npx playwright install chromium
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npm run test:e2e
python3 scripts/check-doc-links.py
git diff --check
```

E2E tự chạy production server ở cổng3100 với `.env.test`. Có Chrome sẵn thì đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/đường/dẫn/chrome` để dùng thay browser tải bởi Playwright. Setup test và các suite kiểm cả app/admin cùng trỏ DB có tên kết thúc `_test`, TEST_DATABASE=true; guard setup chạy trước mở kết nối. Integration/e2e chạy tuần tự và **xóa hồ sơ fixture của DB test** giữa các ca; không chạy hai suite DB cùng lúc. DB test dùng tmpfs, dừng container sẽ mất dữ liệu test. Trace tắt để không ghi request secret vào artifact.

Bộ kiểm chứng sau review được ghi theo lần chạy cuối tại [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Các ca gồm validation/focus/giữ form; chặn UI/POST khi đóng; unique email kể cả cancelled và cạnh tranh12 request; replay10 request; rollback lỗi audit/receipt; API404/503; mất mạng/timeout/mất phản hồi sau commit; bàn phím/360px/khung640px tương đương reflow200%. Evidence và giới hạn được ghi tại [Data/API](docs/02-architecture/data-and-api-contracts.md), [Screen specs](docs/03-ui-ux/screen-specs.md), [pha hiện tại](docs/05-execution/current-sprint-or-phase.md).

Form giữ lượt chưa xác định (key, secret256bit, tên/email giả) trong `sessionStorage` riêng của tab trước gửi; reload hoặc rời form rồi quay lại có thể đối soát cùng lượt, kể cả sau đóng nhận. Không tự retry hoặc queue offline. Sau receipt hợp lệ, giữ handoff gồm mã riêng/receipt trong tab trước bỏ pending; lỗi xác định có thể bỏ pending;503,403/STATE_CONFLICT và phản hồi sai cấu trúc vẫn giữ pending. Handoff hiện/sao chép mã riêng và giữ qua reload. Sau khi xác nhận đã lưu mã ngoài tab và exchange thành công mới bỏ bản giữ. Mở `/events/force-dev/lookup` để nhập mã trên cùng/thiết bị khác; `/events/force-dev/registration` đọc trạng thái hiện tại qua cookie HttpOnly/SameSite=Strict, cố định8 giờ không gia hạn. Đăng xuất thu hồi phiên hiện tại; mã riêng dùng lại tới reset DB dev. Mất mã chưa cấp lại, hồ sơ cũ chỉ hash không phục hồi; dùng đăng ký giả mới. Mã đối chiếu không mở hồ sơ cũ. Endpoint tạo có cap kỹ thuật120 POST/phút trên toàn tiến trình dev, bộ đếm hữu hạn và429/Retry-After; form giữ lượt đang đối soát khi429. Exchange có cap30/phút toàn tiến trình,429/Retry-After giữ mã; Origin và Host phải khớp APP_ORIGIN. Đây chưa là chính sách hoặc bộ giới hạn dùng chung cho pilot; chỉ chạy cục bộ đến khi chốt OQ và các story quyền liên quan.

Sau đổi tài liệu chạy link checker và diff check ở trên. Bài tuần1–3, hai demo cũ, team/board/template và nguồn nghiên cứu giữ trong snapshot nén tại archive.
