# Force / Chuyende3

Kho tri thức và core dev website đăng ký sự kiện CLB sinh viên. Core đã hoàn thành **US-01…11** (`force-core-2026-11-27`): xem sự kiện → đăng ký/giữ mã riêng → tra cứu/hủy (US-01…05), đăng nhập BTC bằng email + OTP Mailpit, quản lý sự kiện/người dùng, tìm/lọc, check-in một lần, hoàn tác có lý do, tổng hợp số liệu và xem trước/xuất CSV 4 cột (US-06…11), dùng dữ liệu hư cấu và chỉ bind loopback. Giao diện BTC gồm đúng 4 tab: **Tổng quan**, **Người đăng ký** (tích hợp chi tiết/check-in/hoàn tác), **Ban tổ chức** và **Báo cáo**. Chưa mở pilot, chưa nghiệm thu client VSC và chưa gửi email/QR thật.

Bắt đầu tại [docs/00-index.md](docs/00-index.md), rồi chọn việc ở [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Mở thư mục gốc bằng Obsidian như một vault; không cần plugin cộng đồng. Liên kết trong tài liệu dùng định dạng Obsidian, README này mở được trên GitHub.

Kho đã được tinh gọn ngày 01/12/2026 theo cấu trúc PDF: sản phẩm, kiến trúc, UX, kỹ thuật và thực thi. [Archive có checksum](docs/_archive/README.md) giữ hồ sơ cũ. VSC vẫn là client tiềm năng; việc triển khai dev không xác nhận client approval hoặc đóng các OQ cho dữ liệu thật.

- [Phạm vi và non-goals](docs/01-product/overview.md)
- [11 story,36 AC và14 business rules](docs/01-product/acceptance-criteria.md)
- [Task checklist](docs/05-execution/tasks-checklist.md), [quyết định/OQ](docs/05-execution/decision-log.md) và [truy vết AC-to-Test](docs/05-execution/ac-to-test-traceability.md)
- [Kiểm toán Syllabus 6 tuần](docs/05-execution/syllabus-audit-week-1-6.md), [AI Skills Kit BA & QA](docs/04-engineering-rules/ai-skills-kit-ba-qa.md) và [Kịch bản Demo cuối kỳ](docs/05-execution/final-demo-script.md)
- [Bàn giao cho thành viên/AI tiếp tục](docs/05-execution/team-handoff.md) — nhánh, mốc đã làm, cách resume và xử lý lỗi môi trường
- [Hướng dẫn khu Ban tổ chức](docs/05-execution/btc-guide.md) — đăng nhập OTP, vai trò, tạo sự kiện, quản lý người dùng và luồng US-07…11
- [Hồ sơ bàn giao Finalization](docs/05-execution/FINALIZATION-AUDIT.md) — kiểm toán, [QA Report](docs/05-execution/test-execution-report.md), [Release Notes](docs/05-execution/release-notes.md), [Deployment Guide](docs/05-execution/deployment-guide.md), [Usage Guide](docs/05-execution/product-usage-guide.md) và [AI Skills Kit](docs/04-engineering-rules/ai-skills-kit.md)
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

Mở `http://127.0.0.1:3000`. Sự kiện hư cấu nằm tại `/events/force-dev`; form tại `/events/force-dev/register`. Migration `001…007` idempotent theo `schema_migrations` (`003` thêm `owner_sessions`, `004` hủy đăng ký, `005` khu BTC, `006` check-in, `007` hoàn tác check-in có lý do); seed không ghi đè cờ/lịch đang có. DB dev có volume bền vững. Credential trong Compose/`.env.example` chỉ dành cho fixture cục bộ, tuyệt đối không dùng cho môi trường dữ liệu thật.

Mở/đóng nhận bằng cấu hình server trong DB dev; không suy từ ngày fixture:

```bash
docker compose exec db psql -U force_admin -d force_dev -c "UPDATE events SET accepting_registrations = false WHERE public_code = 'force-dev'"
```

Đổi `false` thành `true` để mở lại. App role không có quyền đổi cờ. Một kết quả đã commit vẫn được replay bằng cùng key/secret dù sau đó đóng nhận.

Đăng nhập Ban tổ chức (US-06, D-10/D-12) bằng email + mã OTP gửi qua email, không mật khẩu. Tạo tài khoản Ban tổ chức đầu tiên (tạo sự kiện, thấy mọi sự kiện, quản lý người dùng):

```bash
npm run db:btc:admin -- --email ngan@example.com --name "Ngân"
```

Mở `/btc/login`, nhập email, đọc mã 6 số trong hộp thư thử Mailpit tại `http://127.0.0.1:8025` (dịch vụ `mail` trong Compose, không gửi ra ngoài), nhập mã → `/btc`. Ban tổ chức bấm “+ Tạo sự kiện” để mở sự kiện mới (trang công khai `/events/{mã}` nhận đăng ký ngay nếu chọn mở), và thêm Ban tổ chức/cộng tác viên tại `/btc/users`: email, họ tên, vai trò, sự kiện và quyền, khóa/mở tài khoản. Mã có hạn 10 phút, tối đa 5 lần sai, gửi lại sau 60 giây.

Nạp dữ liệu trình bày cho DB dev (D-11): đổi nội dung `force-dev`, thêm hai sự kiện CLB, khoảng 100 lượt đăng ký mẫu và hai thành viên BTC mẫu với email `@example.com`; chạy lại không tạo trùng, script từ chối DB test:

```bash
npm run db:demo
```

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

E2E tự chạy production server ở cổng `3100` với `.env.test`. **Lưu ý bắt buộc khi chạy kiểm thử:**
- Luôn chạy **`npm run test:integration`** (script đã gắn `--env-file=.env.test`); không gọi trực tiếp `vitest` cho integration vì thiếu biến môi trường DB `_test` (cổng `55433`).
- Luôn chạy **`npm run build` ngay trước `npm run test:e2e`** sau mọi thay đổi code UI/API để rebuild `.next`, tránh Playwright chạy bản build cũ (và dừng `npm run dev` trước khi build).

Có Chrome sẵn thì đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/đường/dẫn/chrome` để dùng thay browser tải bởi Playwright. Setup test và các suite kiểm cả app/admin cùng trỏ DB có tên kết thúc `_test`, `TEST_DATABASE=true`; guard setup chạy trước mở kết nối. Integration/e2e chạy tuần tự và **xóa hồ sơ fixture của DB test** giữa các ca; không chạy hai suite DB cùng lúc. DB test dùng tmpfs, dừng container sẽ mất dữ liệu test. Trace tắt để không ghi request secret vào artifact.

Trên nhánh `docs/syllabus-alignment-ba-qa` (sau `1543f59` fix fixture `force-other` và rebuild `.next`), kết quả xác minh trên `force_test` cổng `55433` là `typecheck` pass, `120/120` unit, `86/86` integration và `62/62` E2E pass. Chi tiết từng ca và lịch sử PR xem [truy vết AC-to-Test](docs/05-execution/ac-to-test-traceability.md) và [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Các ca gồm validation/focus/giữ form; chặn UI/POST khi đóng; unique email kể cả cancelled và cạnh tranh 12 request; replay 10 request; rollback lỗi audit/receipt; API 404/503; mất mạng/timeout/mất phản hồi sau commit; check-in/hoàn tác cạnh tranh `FOR UPDATE`; báo cáo `BR-12` & xuất CSV bất biến 4 cột chống formula injection; bàn phím/360px/khung 640px tương đương reflow 200%. Evidence và giới hạn được ghi tại [Data/API](docs/02-architecture/data-and-api-contracts.md), [Screen specs](docs/03-ui-ux/screen-specs.md), [pha hiện tại](docs/05-execution/current-sprint-or-phase.md).

Form giữ lượt chưa xác định (key, secret256bit, tên/email giả) trong `sessionStorage` riêng của tab trước gửi; reload hoặc rời form rồi quay lại có thể đối soát cùng lượt, kể cả sau đóng nhận. Không tự retry hoặc queue offline. Sau receipt hợp lệ, giữ handoff gồm mã riêng/receipt trong tab trước bỏ pending; lỗi xác định có thể bỏ pending;503,403/STATE_CONFLICT và phản hồi sai cấu trúc vẫn giữ pending. Handoff hiện/sao chép mã riêng và giữ qua reload. Sau khi xác nhận đã lưu mã ngoài tab và exchange thành công mới bỏ bản giữ. Mở `/events/force-dev/lookup` để nhập mã trên cùng/thiết bị khác; `/events/force-dev/registration` đọc trạng thái hiện tại qua cookie HttpOnly/SameSite=Strict, cố định8 giờ không gia hạn. Đăng xuất thu hồi phiên hiện tại; mã riêng dùng lại tới reset DB dev. Mất mã chưa cấp lại, hồ sơ cũ chỉ hash không phục hồi; dùng đăng ký giả mới. Mã đối chiếu không mở hồ sơ cũ. Endpoint tạo có cap kỹ thuật120 POST/phút trên toàn tiến trình dev, bộ đếm hữu hạn và429/Retry-After; form giữ lượt đang đối soát khi429. Exchange có cap30/phút toàn tiến trình,429/Retry-After giữ mã; Origin và Host phải khớp APP_ORIGIN. Đây chưa là chính sách hoặc bộ giới hạn dùng chung cho pilot; chỉ chạy cục bộ đến khi chốt OQ và các story quyền liên quan.

Sau đổi tài liệu chạy link checker và diff check ở trên. Bài tuần1–3, hai demo cũ, team/board/template và nguồn nghiên cứu giữ trong snapshot nén tại archive.
