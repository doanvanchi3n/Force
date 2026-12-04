# Force / Chuyende3

Kho tri thức và core dev website đăng ký sự kiện CLB sinh viên. Core hiện triển khai US-01…04: thông tin sự kiện → form tên/email → giữ mã riêng → tra cứu trạng thái qua phiên chủ hồ sơ, dùng dữ liệu hư cấu và chỉ bind loopback. Chưa mở pilot, auth BTC, hủy/check-in hoặc email/QR thật.

Bắt đầu tại [docs/00-index.md](docs/00-index.md), rồi chọn việc ở [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Mở thư mục gốc bằng Obsidian như một vault; không cần plugin cộng đồng. Liên kết trong tài liệu dùng định dạng Obsidian, README này mở được trên GitHub.

Kho đã được tinh gọn ngày 01/12/2026 theo cấu trúc PDF: sản phẩm, kiến trúc, UX, kỹ thuật và thực thi. [Archive có checksum](docs/_archive/README.md) giữ hồ sơ cũ. VSC vẫn là client tiềm năng; việc triển khai dev không xác nhận client approval hoặc đóng các OQ cho dữ liệu thật.

- [Phạm vi và non-goals](docs/01-product/overview.md)
- [11 story,36 AC và14 business rules](docs/01-product/acceptance-criteria.md)
- [Task checklist](docs/05-execution/tasks-checklist.md) và [quyết định/OQ](docs/05-execution/decision-log.md)
- [Bàn giao cho thành viên/AI tiếp tục](docs/05-execution/team-handoff.md) — nhánh, mốc đã làm, cách resume và xử lý lỗi môi trường
- [Prototype Campus Friendly](docs/03-ui-ux/prototypes/index.html) — HTML cục bộ có fixture và sai khác DX, không là ứng dụng vận hành
- [Cài BMAD/UI UX Pro Max và quy trình nhóm](docs/04-engineering-rules/coding-and-testing-rules.md)

Cài công cụ trên máy thành viên: `bash scripts/install-skills.sh`. Riêng design: `python3 scripts/install-design-skill.py`. Tuân thủ [AGENTS.md](AGENTS.md); upstream, render và skill cài đặt là hạ tầng, không phải tài liệu cần nạp hết khi code.

## Chạy core dev từ DB trống

Yêu cầu Node **24.23.0** (`.nvmrc`), npm **10.8.2**, Docker với Compose v2. Manifest/lockfile pin Next **16.4.6**, React **19.3.1**, TypeScript **5.9.3**, pg **8.23.1**; Compose pin PostgreSQL **16.16-alpine**. Không cần ORM, font ngoài hoặc dịch vụ email.

```bash
nvm install
nvm use
npm install --global npm@10.8.2
npm ci
cp .env.example .env.local
docker compose up -d --wait db db-test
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

Cấp mã BTC hư cấu (US-06, D-09/D-10); mã chỉ in một lần, DB giữ hash. Quản trị BTC thấy mọi sự kiện với đủ quyền:

```bash
npm run db:btc:grant -- --name "Quản trị thử" --role admin
```

Thành viên BTC chỉ thấy sự kiện được gán, quyền luôn gồm `read`:

```bash
npm run db:btc:grant -- --name "BTC trực cửa" --events force-dev --permissions read,check_in
```

Đăng nhập tại `/btc/login` → `/btc` chọn sự kiện → Tổng quan. Không commit hoặc chia sẻ mã công khai.

Nạp dữ liệu trình bày cho DB dev (D-11): đổi nội dung `force-dev`, thêm hai sự kiện CLB và khoảng 100 lượt đăng ký mẫu với email `@example.com`; chạy lại không tạo trùng, script từ chối DB test:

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

E2E tự chạy production server ở cổng3100 với `.env.test`. Có Chrome sẵn thì đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/đường/dẫn/chrome` để dùng thay browser tải bởi Playwright. Setup test và các suite kiểm cả app/admin cùng trỏ DB có tên kết thúc `_test`, TEST_DATABASE=true; guard setup chạy trước mở kết nối. Integration/e2e chạy tuần tự và **xóa hồ sơ fixture của DB test** giữa các ca; không chạy hai suite DB cùng lúc. DB test dùng tmpfs, dừng container sẽ mất dữ liệu test. Trace tắt để không ghi request secret vào artifact.

Bộ kiểm chứng sau review được ghi theo lần chạy cuối tại [pha hiện tại](docs/05-execution/current-sprint-or-phase.md). Các ca gồm validation/focus/giữ form; chặn UI/POST khi đóng; unique email kể cả cancelled và cạnh tranh12 request; replay10 request; rollback lỗi audit/receipt; API404/503; mất mạng/timeout/mất phản hồi sau commit; bàn phím/360px/khung640px tương đương reflow200%. Evidence và giới hạn được ghi tại [Data/API](docs/02-architecture/data-and-api-contracts.md), [Screen specs](docs/03-ui-ux/screen-specs.md), [pha hiện tại](docs/05-execution/current-sprint-or-phase.md).

Form giữ lượt chưa xác định (key, secret256bit, tên/email giả) trong `sessionStorage` riêng của tab trước gửi; reload hoặc rời form rồi quay lại có thể đối soát cùng lượt, kể cả sau đóng nhận. Không tự retry hoặc queue offline. Sau receipt hợp lệ, giữ handoff gồm mã riêng/receipt trong tab trước bỏ pending; lỗi xác định có thể bỏ pending;503,403/STATE_CONFLICT và phản hồi sai cấu trúc vẫn giữ pending. Handoff hiện/sao chép mã riêng và giữ qua reload. Sau khi xác nhận đã lưu mã ngoài tab và exchange thành công mới bỏ bản giữ. Mở `/events/force-dev/lookup` để nhập mã trên cùng/thiết bị khác; `/events/force-dev/registration` đọc trạng thái hiện tại qua cookie HttpOnly/SameSite=Strict, cố định8 giờ không gia hạn. Đăng xuất thu hồi phiên hiện tại; mã riêng dùng lại tới reset DB dev. Mất mã chưa cấp lại, hồ sơ cũ chỉ hash không phục hồi; dùng đăng ký giả mới. Mã đối chiếu không mở hồ sơ cũ. Endpoint tạo có cap kỹ thuật120 POST/phút trên toàn tiến trình dev, bộ đếm hữu hạn và429/Retry-After; form giữ lượt đang đối soát khi429. Exchange có cap30/phút toàn tiến trình,429/Retry-After giữ mã; Origin và Host phải khớp APP_ORIGIN. Đây chưa là chính sách hoặc bộ giới hạn dùng chung cho pilot; chỉ chạy cục bộ đến khi chốt OQ và các story quyền liên quan.

Sau đổi tài liệu chạy link checker và diff check ở trên. Bài tuần1–3, hai demo cũ, team/board/template và nguồn nghiên cứu giữ trong snapshot nén tại archive.
