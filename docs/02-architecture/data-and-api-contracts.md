---
title: Force — Dữ liệu và hợp đồng ứng dụng
status: active
approval: pending
updated: 2026-12-18
tags: [force, contracts]
---

# Dữ liệu và hợp đồng ứng dụng

Kế thừa candidate kiến trúc 27/11; US-01…04 đã có schema/SQL/API core dev dùng dữ liệu giả theo D-07/08. Đây là nơi duy nhất định nghĩa model, chuyển trạng thái và semantics dùng chung. Các use case còn lại và auth adapter vẫn phải chốt theo [[docs/02-architecture/tech-stack-and-adr|OQ-02 và AD]]. Quy tắc nghiệp vụ có ID tại [[docs/01-product/acceptance-criteria|BR-01…14]].

## Transport đã triển khai cho US-01/02 · chỉ core dev

- `GET /api/events/{eventCode}` trả `{ data: EventDto, requestId }`: ID chuỗi, publicCode, name, description, startsAt/endsAt ISO UTC, timezone, location, acceptingRegistrations. Không tìm thấy trả404 thật, lỗi DB503; không dùng fixture fallback.
- `POST /api/events/{eventCode}/registrations` nhận JSON `{ name, email, requestKey, accessSecret }`. Server lấy event ID từ publicCode; không lấy role/quyền từ body. Tên/email dùng BR-02, key là UUIDv4, secret64 ký tự hex từ32 byte mật mã của browser. Body tối đa8192 byte; JSON/cross-origin sai bị từ chối. Browser Origin và HTTP Host phải khớp `APP_ORIGIN` cấu hình server (HTTP loopback dev); không tin X-Forwarded-Host/Proto, proxy/hosting chưa thuộc scope.
- Thành công/replay trả201 `{ data: { registrationId, displayCode, status: "registered", version: 1, createdAt }, requestId }` sau commit. Đây là snapshot kết quả create; không là quyền đọc hoặc trạng thái hiện tại của US-03/04. Lỗi chung `{ code, message, fieldErrors?, requestId }`; không PII/secret/hash/stack.
- Đóng nhận mới trả409 `REGISTRATION_CLOSED`. Receipt khớp vẫn replay được sau đóng nhận. API dùng `Cache-Control: no-store, private`; secret không URL/log/kết quả công khai.
- Với các bảng US-01/02, app PostgreSQL chỉ SELECT Event/Registration/receipt, INSERT Registration/audit/receipt và USAGE các sequence tương ứng; không UPDATE/DELETE/DDL. Quyền hẹp cho owner_sessions nằm ở phần US-03/04 bên dưới. Migration admin/credential và DB dev/test tách biệt. Schema hiện có ở `db/migrations/001_event.sql`, `002_registration.sql`; fixtures chỉ một event giả.
- Giao dịch READ COMMITTED ngắn: advisory lock theo eventCode/create/hash/key → đọc Event và receipt → `INSERT…SELECT` chỉ khi Event đang nhận tại snapshot của câu ghi → audit → receipt → commit. Unique event/email quyết định cạnh tranh; cờ đóng đã commit trước câu ghi sẽ chặn lượt mới. Cùng key chờ lượt thắng rồi đọc receipt tại snapshot mới, trước kiểm cờ đóng. Không ghi plaintext secret; fingerprint SHA-256 theo DTO chuẩn hóa/thứ tự khóa cố định.
- Cap kỹ thuật dev:120 POST/phút trên toàn tiến trình, bộ nhớ hai bộ đếm,429 kèm Retry-After giây. Chưa là policy/distributed limiter cho pilot. Không dùng key làm quyền hoặc tự xóa pending khi429.
- Browser giữ command chưa xác định trong `sessionStorage` riêng của tab trước khi gửi, gồm key/secret và tên/email giả. Timeout8 giây, lỗi503/mất phản hồi,403/STATE_CONFLICT hoặc receipt sai cấu trúc giữ đúng command, khóa sửa và chỉ cho đối soát thủ công cùng lượt. Reload khôi phục, kể cả sau khi đóng nhận; không queue/offline auto retry. Khi có receipt hợp lệ, ghi handoff gồm command/receipt vào sessionStorage trước khi xóa pending; handoff giữ mã riêng qua reload cho đến khi người dùng xác nhận đã lưu và mở phiên thành công. Chỉ xóa pending sau bước giữ handoff này hoặc lỗi xác định VALIDATION/DUPLICATE_REGISTRATION/REGISTRATION_CLOSED/NOT_FOUND. Nếu rời form trong lúc gửi, component cũ không xóa lượt đang giữ. Dữ liệu lưu hỏng chặn lượt mới; không áp expiry tùy ý cho receipt/secret.
- POST thành công và replay đều log requestId/action/result/registrationId để nối lượt gọi với hồ sơ; không log tên/email, payload, key hoặc secret. `db:test:setup` kiểm TEST_DATABASE=true và cả hai URL cùng DB `_test` trước mở kết nối; script chạy trực tiếp với TEST_DATABASE=true cũng phải qua guard.

Contract các use case phía dưới tiếp tục là candidate nếu chưa có story triển khai. Setup/lệnh thực tế tại [README](../../README.md).

## Transport quyền riêng US-03/04 · chỉ core dev

Quyết định D-08 ngày02/12/2026 chọn mã riêng `<registrationId>.<accessSecret>`: ID là chuỗi thập phân1…9223372036854775807, không số0 đầu; secret64 ký tự hex thường từ32 byte mật mã. Tổng độ dài tối đa84, cho trim khoảng trắng ngoài. ID chỉ định vị; exchange bắt buộc khớp cả publicCode sự kiện, ID và SHA-256 secret. Hash secret không unique và không được dùng làm khóa tra cứu duy nhất. Hồ sơ cũ mất secret không phục hồi; không đổi migration002 hoặc trả quyền từ email/MSSV/FORCE-ID.

- `POST /api/events/{eventCode}/owner-access`: JSON `{ accessCode }`, body tối đa8192 byte; kiểm Origin đúng `APP_ORIGIN` và Host đúng cấu hình, không tin Forwarded. Trống/sai định dạng422 `VALIDATION` với `fieldErrors.accessCode`; mã đúng định dạng nhưng sai quyền/sự kiện đều401 `NOT_AUTHENTICATED`, thông điệp chung. Cap30 exchange/phút toàn tiến trình dev, bộ nhớ hữu hạn,429/Retry-After; chưa là policy pilot.
- Thành công200 `{ data: { authenticated: true }, requestId }`; cookie `force_owner` là token256bit mới, HttpOnly, SameSite=Strict, Path=/, Max-Age=28800, không Domain; Secure trên HTTPS, ngoại lệ HTTP chỉ loopback dev. Token/secret không trả JSON, URL hoặc log. `owner_sessions` chỉ giữ SHA-256 token, FK hồ sơ, created_at/expires_at/revoked_at; hạn DB cố định8 giờ, query không gia hạn. Exchange thành công tạo phiên và thu hồi phiên cookie trước trong cùng transaction; thất bại giữ quyền cũ.
- `GET /api/events/{eventCode}/registration`: cookie hợp lệ trong DB và đúng event mới trả `{ data: { registrationId, displayCode, eventCode, status, version, createdAt, checkedAt }, requestId }` (`version` thêm từ US-05 để gửi `expectedVersion`). Không tên/email/hash/secret/receipt. Thiếu/sai/hết hạn/thu hồi/sai event đều401 và hết hạn cookie; GET chỉ đọc, state/thời điểm lấy hiện tại từ Registration. Không có cancelledAt vì chưa có dữ liệu đó. Tất cả response thành công/lỗi đều `Cache-Control: no-store, private`.
- `DELETE /api/events/{eventCode}/owner-access`: kiểm Origin+Host, thu hồi phiên hiện tại trong đúng event, hết hạn cookie;200 `{ data: { authenticated: false }, requestId }`. Mã riêng vẫn dùng lại tới reset DB dev. Cookie không là secret gốc; thất bại DB503 không báo đăng xuất xong.
- App role chỉ thêm SELECT owner_sessions, INSERT hai cột token_hash/registration_id và UPDATE cột revoked_at; created_at/expires_at dùng default DB, không INSERT hạn tùy ý/DELETE hoặc đổi registration_id/token_hash/expires_at. Migration003 thêm bảng/index FK, không xóa hoặc đổi hồ sơ/audit/receipt cũ. Reset fixture test cần truncate owner_sessions trước FK Registration. GET401 không phát Set-Cookie xóa phiên để tránh phản hồi cũ xóa cookie exchange mới; UI vẫn bỏ nội dung riêng. DELETE là đường thu hồi và xóa cookie.

**US-05 core dev (04/12/2026, chờ owner tích hợp xác nhận theo CORE-T02):**

- `POST /api/events/{eventCode}/registration/cancel`: cookie `force_owner`, JSON `{ expectedVersion, requestKey }` (version nguyên dương, UUID v4), kiểm Origin+Host như owner-access. Quyền là phiên của đúng hồ sơ/event; ID trong body bị bỏ qua. Thành công200 `{ data: { registrationId, status: "cancelled", version }, requestId }`. Phiên thiếu/sai/hết hạn/thu hồi/sai event401; body sai422; state ≠ registered, version lệch hoặc cùng key khác payload409 `STATE_CONFLICT`; lỗi DB503 không báo hủy xong.
- Giao dịch: khóa hàng Registration của phiên (`FOR UPDATE`) → tìm receipt `cancel` theo event + hash secret + request key (replay trước so state/version) → UPDATE có điều kiện `status='registered' AND version=expectedVersion` → audit `cancel` registered→cancelled → receipt, cùng commit. Migration004 chỉ mở CHECK action/next_status/command; app role thêm `UPDATE (status, version) ON registrations`, không DELETE hay UPDATE cột khác.
- Giả định dev chờ OQ-05: không hạn hủy; cờ ngừng nhận không chặn hủy; đã hủy giữ unique email nên không đăng ký lại. Spec: `_bmad-output/implementation-artifacts/spec-us-05-huy-dang-ky-core-dev.md`.

Browser giữ bản handoff trong tab trước bỏ pending create; reload khôi phục handoff. Người dùng xem/sao chép mã, xác nhận đã lưu ngoài tab; chỉ sau exchange thành công mới bỏ bản mã trong tab và sang S03. Clipboard lỗi có hướng sao chép thủ công, xác nhận không là chứng cứ đã lưu ngoài tab. Mất phản hồi/DB503/429 giữ mã và không báo mở quyền xong. S03 bỏ nội dung riêng khi tải lại/mất quyền, yêu cầu mã riêng khi401. S04 không phục hồi mã bằng email/MSSV/mã đối chiếu; mất mã chưa cấp lại. Đây là giới hạn dev, OQ-06 cho pilot vẫn mở.

## Transport quyền BTC US-06 · chỉ core dev

Quyết định D-09 ngày04/12/2026 chọn adapter dev cho quyền BTC; D-12 cùng ngày thay transport mã cấp sẵn bằng **email + mã OTP gửi qua email** và quản lý người dùng trong app. Không có mật khẩu, đăng ký tài khoản tự do hay đặt lại mật khẩu. OQ-02/07 vẫn mở; pilot phải chọn dịch vụ gửi mail thật và rà lại adapter.

- D-10 ngày04/12/2026: hai vai trò. `admin` (quản trị BTC, dự kiến 1–2 tài khoản) thấy mọi event, kể cả event thêm sau, với đủ năm quyền; `member` (thành viên BTC) chỉ event có membership. Vai trò đọc từ DB theo phiên, không từ client.
- Bảng `btc_principals` (email duy nhất chữ thường, display_name, role admin/member, disabled_at), `event_memberships` (PK principal+event; permissions không rỗng, bắt buộc `read`, chỉ read/check_in/undo_check_in/report/export), `btc_login_codes` (principal, code_hash SHA-256 gắn principalId, hạn mặc định10 phút, attempts0…5, consumed_at) và `btc_sessions` (token_hash, principal, hạn mặc định8 giờ, revoked_at) ở migration005; 004 chừa cho US-05. App role chỉ: SELECT/INSERT (email, display_name, role)/UPDATE (display_name, role, disabled_at) principal — không đổi email, không xóa; SELECT/INSERT/UPDATE quyền/DELETE membership; INSERT (principal_id, code_hash) và UPDATE (attempts, consumed_at) mã — không tự gia hạn; INSERT token_hash+principal_id và UPDATE revoked_at phiên.
- Quản trị đầu tiên: `npm run db:btc:admin -- --email … --name …` (role DB admin, upsert theo email, mở khóa nếu đang khóa). Mọi người dùng khác do quản trị thêm trong app.
- `POST /api/btc/login-code` `{ email }`: Origin+Host như owner, body8192 byte, cap30/phút toàn tiến trình dev (chung với session). Sai định dạng422; email hợp lệ luôn200 `{ data: { sent: true } }` dù email lạ, bị khóa hay đang trong 60 giây chờ gửi lại — chỉ email BTC đang hoạt động mới nhận mail. Mã 6 chữ số ngẫu nhiên, mã mới hủy mã cũ chưa dùng. Gửi mail lỗi →503 `TEMPORARY_FAILURE` không chi tiết. Log chỉ requestId, không email/mã.
- `POST /api/btc/session` `{ email, code }`: Origin+Host, cùng cap. Sai định dạng422; mã sai/hết hạn/đã dùng/hủy, email lạ hoặc principal bị khóa401 cùng thông điệp. Mỗi lần sai tăng attempts, đủ5 thì hủy mã. Đúng: hủy mã, tạo phiên200 `{ data: { authenticated: true } }`, cookie `force_btc` cùng thuộc tính `force_owner`; thu hồi phiên BTC trước trên trình duyệt trong cùng transaction; thất bại không đụng phiên cũ.
- Mail: `SMTP_HOST`/`SMTP_PORT`/`MAIL_FROM` (dev: Mailpit trong Compose, giao diện `http://127.0.0.1:8025`); `MAIL_TRANSPORT=file` + `MAIL_OUTBOX_DIR` ghi JSON cho E2E. Không gửi tới hộp thư thật trong core dev.
- `DELETE /api/btc/session`: thu hồi phiên hiện tại, hết hạn cookie,200 `{ data: { authenticated: false } }`.
- `GET /api/btc/events`: phiên hợp lệ → `{ principal: { displayName, email, role }, events: [{ eventCode, name, startsAt, endsAt, timezone, location, permissions }] }` admin thấy mọi event, member chỉ event có membership. `GET /api/btc/events/{eventCode}` cần `read` → `{ principal, event }`, event thêm `description`, `acceptingRegistrations` (D-13). `GET /api/btc/events/{eventCode}/registrations?q=&status=` cần `read` → `{ registrations: [{ displayCode, name, email, status, createdAt, checkedAt }], matched, eventTotal, limit }`: tìm không phân biệt hoa thường theo tên/email/mã (q tối đa 80 ký tự, thoát `%`/`_`; chưa bỏ dấu tiếng Việt), lọc trạng thái (giá trị lạ bỏ qua), mới nhất trước, tối đa 500 dòng; không trả hash/secret/version. `GET /api/btc/events/{eventCode}/team` cần `read` → `{ team: [{ displayName, email, role, permissions }] }` gồm quản trị đang hoạt động và thành viên có membership, không gồm tài khoản bị khóa. `GET /api/btc/events/{eventCode}/summary` cần `report` → `{ total, registered, checked, cancelled }` đếm Registration hiện tại của event; US-10 mở rộng báo cáo/xuất trên cùng guard.
- Tạo sự kiện (D-14, chỉ `admin` = Ban tổ chức, cộng tác viên403, không phiên401, Origin+Host): `POST /api/btc/events` `{ name 5–120, description 10–2000, startsAt, endsAt (`YYYY-MM-DDTHH:mm` giờ Asia/Ho_Chi_Minh), location 3–160, acceptingRegistrations }` →201 `{ eventCode }`. Bắt đầu phải ở tương lai, kết thúc sau bắt đầu và tối đa14 ngày; sai →422 fieldErrors. Mã từ tên bỏ dấu (≤60, `new` đổi thành `su-kien-new`), trùng thì thử `-2`…`-50` với `ON CONFLICT DO NOTHING`. App role chỉ INSERT các cột event + USAGE `events_id_seq`; không UPDATE/DELETE events.
- Quản lý người dùng (D-12, chỉ `admin`, thành viên403, không phiên401): `GET /api/btc/users` → `{ principal, users: [{ id, email, displayName, role, disabled, createdAt, memberships: [{ eventCode, eventName, permissions }] }] }`; `POST /api/btc/users` `{ email, displayName, role, memberships: [{ eventCode, permissions }] }` →201 `{ id }`; `PATCH /api/btc/users/{id}` `{ displayName, role, disabled, memberships }` (email không đổi) →200. Quyền luôn gồm `read` và sắp theo thứ tự chuẩn; admin bỏ membership. Email trùng, event không tồn tại, tự khóa/tự hạ quyền hoặc sửa làm mất quản trị hoạt động cuối →422 có fieldErrors; id không có404. Mutation kiểm Origin+Host; khóa người dùng chặn ngay phiên đang mở.
- Guard dùng chung `authorizeBtcRequest(request, eventCode, permission, mutation)` cho US-07…11: Origin/Host → phiên → membership đúng event và quyền, trước mọi truy vấn dữ liệu. Thiếu/sai/hết hạn/thu hồi phiên401 `NOT_AUTHENTICATED`; event khác, không tồn tại hoặc thiếu quyền cùng403 `FORBIDDEN`, không lộ event tồn tại. Receipt BTC dùng principalId từ guard, không từ body.
- Chi tiết hồ sơ BTC (US-07 core dev): `GET /api/btc/events/{eventCode}/registrations/{displayCode}` cần `read`, chuẩn hóa `FORCE-<số>` (sai định dạng `422 VALIDATION`, không có trong event `404 NOT_FOUND`) → `{ registrationId, displayCode, eventCode, name, email, status, version, createdAt, checkedAt }`; không lộ `access_secret_hash` hay `event_id`, đọc chi tiết không tự check-in.
- Check-in một lần (US-08 core dev, `006_check_in.sql`): `POST /api/btc/events/{eventCode}/check-in` qua `authorizeBtcRequest(request, eventCode, "check_in", true)`, body `{ registrationId, expectedVersion, requestKey }` (sai kiểu/định dạng `422 VALIDATION`). Giao dịch `READ COMMITTED`: `pg_advisory_xact_lock` theo `[eventCode, principalId, "check_in", requestKey]` → kiểm replay `command_receipts` theo BTC scope `(event_id, principal_id, command='check_in', request_key)` (`access_secret_hash IS NULL`; lệch fingerprint trả `409 STATE_CONFLICT`) trước so `status`/`version` → khóa hàng `registrations` bằng `FOR UPDATE` (không có trong event `404`; `checked`/`cancelled`/lệch `version` `409 STATE_CONFLICT`) → `UPDATE registrations SET status='checked', version=version+1, checked_at=clock_timestamp() ... RETURNING display_code, version, checked_at` → ghi `audit_entries` (`actor_id='btc:'||principalId`, `action='check_in'`, `previous_status='registered'`, `next_status='checked'`, `occurred_at` dùng đúng `checked_at` vừa `RETURNING`) + `command_receipts` cùng commit → `200` `{ registrationId, displayCode, status: "checked", version, checkedAt }`. Role `force_app` được nâng lên `GRANT UPDATE (status, version, checked_at) ON registrations`, không `DELETE` hay `UPDATE` cột khác.
- Hoàn tác check-in US-09 (`007_undo_check_in.sql`): `POST /api/btc/events/{eventCode}/undo-check-in` cần quyền `undo_check_in`, body `{ registrationId, expectedVersion, requestKey, reason }`. Lý do sau trim dài 1–300 Unicode code point; trống hoặc quá dài trả422 `VALIDATION`. Giao dịch replay trước, khóa hàng `FOR UPDATE`, chỉ cho `status='checked'` và version khớp, rồi `UPDATE` về `registered`, `version+1`, `checked_at=null`; ghi audit `undo_check_in` với actor/thời điểm/lý do/checked→registered và `registration_version` sau mutation cùng receipt BTC-scope trong một commit. Thành công `{ registrationId, displayCode, status: "registered", version, checkedAt: null }`; replay cùng payload trả kết quả gốc; cùng key khác fingerprint/registration trả409 `STATE_CONFLICT`. Migration không sửa `001`–`006`, thêm `reason` và `registration_version` nullable cho audit cũ nhưng bắt buộc cho undo.
- Báo cáo tổng hợp & Xuất CSV (US-10/11 core dev, không thêm migration): `GET /api/btc/events/{eventCode}/summary` trả `{ total, registered, checked, cancelled }`; domain `computeEventSummary` tính `active = registered + checked` và `attendanceRatePercent = active > 0 ? round(100 * checked / active) : 0` (mẫu số 0 kèm nhãn `"Không có đăng ký còn hiệu lực"`). `POST /api/btc/events/{eventCode}/exports` qua `authorizeBtcRequest(..., "export", true)`, `exportLimiter` 30 lượt/phút, đọc trong `REPEATABLE READ READ ONLY` chỉ 4 cột (`display_code`, `name`, `normalized_email`, `status`) theo `ORDER BY id ASC`, áp dụng `neutralizeFormulaCell` và `serializeExportCsv` thống nhất cho cả `rows` và `csv` trong `ExportSnapshotDto`, và log `prepare_export` không PII/secret.

## Thực thể và ràng buộc đề xuất

| Entity | Trường/trách nhiệm tối thiểu | Quan hệ/ràng buộc | Tạo khi |
| --- | --- | --- | --- |
| Event | id, publicCode, name/description, startsAt/endsAt, timezone, location, nhận đăng ký | Một Event có nhiều Registration và EventMembership; thông tin công khai không kèm danh sách | US-01, cấu hình trước |
| Registration | id, eventId, displayCode, name, normalizedEmail, accessSecretHash, status, version, createdAt, checkedAt hiện tại | FK Event; unique `(event_id, normalized_email)` **gồm cancelled** và `(event_id, display_code)`; status chỉ ba giá trị | US-02 |
| CommandReceipt | Scope event/principal/command, requestKey, payload fingerprint, result ID/snapshot | Unique scope + key; cùng transaction với mutation, giữ kết quả lần đầu để đối soát | US-02, dùng lại cho các mutation |
| EventMembership | principalId từ adapter auth, eventId, tập quyền | Principal + event xác định read/check_in/undo_check_in/report/export; không tin role/event từ client. Dev: `event_memberships` theo D-09 | US-06 |
| AuditEntry | eventId, registrationId, actorId, action, trạng thái trước/sau, timestamp, requestId, reason khi undo | FK hồ sơ/sự kiện; nhiều entry mỗi hồ sơ; không cascade xóa lịch sử cho tiện | Từ create US-02, mở rộng US-05/08/09 |

Core dev US-01/02 đã dùng ID DB `bigint identity`, timestamp `timestamptz`, state có constraint và index theo migration ở trên. API serialize ID thành **chuỗi** để không mất chính xác số nguyên JavaScript. Phần membership và mutation story sau còn là đề xuất; khóa chi tiết trước khi mở rộng schema.

- Thời điểm do server tạo UTC; API ISO 8601; UI `Asia/Ho_Chi_Minh`. Version tăng đơn điệu, không dùng giờ máy client làm phiên bản.
- Tên trim rồi gộp chuỗi khoảng trắng; 2–80 Unicode code point, không NUL. Email `trim().toLowerCase()`, tối đa 254 ký tự, kiểm định dạng unquoted thông dụng: phần trước @ không có đoạn chấm rỗng, domain có các nhãn hợp lệ; không nhận NUL/ký tự cú pháp sai. Giữ Unicode, dấu chấm và `+tag`, không suy alias là một người. `"  LAN@Example.test  "` → `lan@example.test`; `lan+clb@example.test` là địa chỉ khác. Đây là quy ước dev của sản phẩm, không là parser toàn bộ RFC, không khẳng định mọi nhà cung cấp coi email hoa/thường giống nhau hoặc chứng minh sở hữu email.
- Display code seed: `FORCE-` + ID pad tối thiểu 3 chữ số, không cắt khi dài hơn: 1 → FORCE-001, 1000 → FORCE-1000. Mã để đối chiếu, không là secret.
- Secret ngẫu nhiên mật mã 256 bit sinh trước gửi theo candidate AD-5; chỉ hash lưu DB. Không trả hash/secret trong list, log, CSV hoặc lỗi duplicate. Không dùng request key như bằng chứng quyền.
- Secret dev dùng lại đến reset DB và phiên8 giờ cố định theo D-08; retention receipt và chính sách pilot vẫn phải chốt cùng OQ-06/08/10 để retry không thành command mới.

## Actor và quyền

| Actor | Use case được phép | Giới hạn |
| --- | --- | --- |
| Chưa có phiên | GetEvent, CreateRegistration, ExchangeOwnerAccess trong giới hạn dò/tần suất | Không đọc danh sách hoặc mở hồ sơ cũ từ email/MSSV/mã hiển thị |
| Phiên chủ hồ sơ | GetOwnRegistration; CancelRegistration đúng hồ sơ của phiên | Không hủy người khác/check-in/undo; core chưa bắt buộc lý do hủy |
| BTC có membership sự kiện | List/detail theo read; CheckIn theo check_in; UndoCheckIn theo undo_check_in; GetSummary theo report; PrepareExport theo export | Không tự có quyền sự kiện khác, quyền export/undo hoặc hủy hộ |

Mọi query, command và **replay** đều kiểm tra quyền hiện tại trước đọc/trả dữ liệu. Phiên hết hạn từ chối. ExchangeOwnerAccess đổi secret lấy phiên cookie HttpOnly/Secure chỉ cho một hồ sơ; chống CSRF phù hợp session. Cấp lại quyền khi mất secret vẫn chờ OQ-06.

## Danh mục request/response logic

DTO dùng camelCase, enum/mã lỗi chung. Thành công có `data` tối thiểu và `requestId`; lỗi có `code`, `message` an toàn, `fieldErrors` nếu liên quan, `requestId`. Tên envelope là mô tả logic, cần khóa schema thực tế trước tách lane; không coi đây là OpenAPI đã triển khai.

| Use case | Request chính | Response logic / quyền |
| --- | --- | --- |
| GetEvent | eventId | Thông tin công khai và tình trạng nhận đăng ký; không danh sách |
| CreateRegistration | eventId, name, email, requestKey, accessSecret | Receipt của lượt gửi, registrationId/displayCode/status/version; validate/chuẩn hóa server; replay khớp secret gốc |
| ExchangeOwnerAccess | accessCode (ID chuỗi + secret) | Phiên giới hạn một hồ sơ; sai không tiết lộ chủ thể; rate limit |
| GetOwnRegistration | Phiên chủ hồ sơ | Đúng một hồ sơ thuộc phiên, trạng thái hiện tại; không query email/MSSV để vượt quyền |
| CancelRegistration | registrationId, expectedVersion, requestKey | cancelled + version hoặc lỗi; phiên chủ đúng hồ sơ |
| ListRegistrations | eventId, query, status | Projection tối thiểu registrationId/displayCode/name/email/status/version; read; query tên/email/mã, ba trạng thái; không hash/secret |
| CheckIn | eventId, registrationId, expectedVersion, requestKey | checked + version hoặc STATE_CONFLICT; check_in; audit cùng giao dịch |
| UndoCheckIn | Như CheckIn + reason | registered + version và audit mới; undo_check_in; giữ lịch sử cũ |
| GetSummary | eventId | counts, mẫu số/tỷ lệ, snapshotAt; report |
| PrepareExport | eventId; phạm vi core toàn bộ hồ sơ | snapshotAt/columns/rows bất biến trong tab; export; preview/tải cùng serializer |

Mutation không qua GET. Transport phải bổ sung cơ chế xác thực/quyền/CSRF theo lựa chọn thực tế; không dùng event/principal từ request như quyền đã được kiểm chứng.

| Mã lỗi | HTTP nếu chọn HTTP | Xử lý UI |
| --- | --- | --- |
| VALIDATION | 422 | Giữ dữ liệu, lỗi trường/summary |
| DUPLICATE_REGISTRATION | 409 | Thông báo chung/hỗ trợ; không trả tên/mã/token/link của hồ sơ cũ |
| STATE_CONFLICT | 409 | Đọc/đối soát trạng thái hiện tại; cùng key khác payload cũng xung đột |
| REGISTRATION_CLOSED | 409 | Không nhận lượt mới; về thông tin sự kiện; giữ khả năng replay lượt đã commit |
| NOT_AUTHENTICATED | 401 | Yêu cầu phiên hợp lệ; không tự gửi lại mutation cũ sau đổi principal |
| FORBIDDEN | 403 | Nêu thiếu quyền; không tự tăng quyền |
| NOT_FOUND | 404 | Hướng thử lại/hỗ trợ; chưa có quyền không phân biệt chủ thể tồn tại |
| RATE_LIMITED | 429 | Chờ/thử lại theo chính sách đã chốt, không vượt giới hạn dò |
| TEMPORARY_FAILURE | 503 | Giữ ngữ cảnh; nếu đã gửi mà mất phản hồi thì kết quả chưa xác định |

Không trả stack trace hoặc PII trong lỗi. Mất phản hồi sau commit khác lỗi chắc chắn chưa gửi: UI giữ request key/secret cần cho cùng lượt và đối soát bằng replay an toàn, không tạo lượt mới để “thử cho xong”.

## Chuyển trạng thái có thẩm quyền

| Command **mới** | Điều kiện trước | Sau / trường cập nhật | Trường hợp khác |
| --- | --- | --- | --- |
| CreateRegistration | Được nhận đăng ký; hợp lệ; chưa có email trong event | registered, version=1, createdAt=UTC server, checkedAt=null | Key/scope mới trùng email → DUPLICATE_REGISTRATION, không trả hồ sơ cũ |
| CancelRegistration | Owner đúng hồ sơ, registered, version khớp, điều kiện hủy đã chốt | cancelled, version+1, checkedAt=null | checked/cancelled hoặc version đổi → STATE_CONFLICT, không mutation |
| CheckIn | BTC check_in đúng event, registered, version khớp | checked, version+1, checkedAt=UTC server | checked/cancelled → STATE_CONFLICT, không cộng lặp |
| UndoCheckIn | BTC undo_check_in, checked, version khớp, reason trim 1–300 code point | registered, version+1, checkedAt=null; audit giữ thời điểm/lịch sử cũ | registered/cancelled, sai quyền/lý do/version → không mutation |

Không có cancelled → registered, hủy hộ, duyệt hoặc đôn chỗ trong core. Query, validation fail, command bị từ chối và replay không tăng version. Replay thành công cũ được xử lý **trước** so version/state; kết quả lượt cũ không bảo đảm state hiện tại chưa bị command khác thay đổi, nên đọc lại khi cần trạng thái hiện tại.

## Receipt, fingerprint và cạnh tranh

- Create scope: `(eventId, create, accessSecretHash, requestKey)` khi chưa có principal.
- Owner scope: `(eventId, ownerRegistrationId, command, requestKey)` sau xác thực.
- BTC scope: `(eventId, principalId, command, requestKey)` sau xác thực.
- Fingerprint SHA-256 trên DTO chuẩn hóa theo thứ tự khóa cố định: command, eventId, registrationId nếu có, expectedVersion nếu có, các trường nghiệp vụ, hash secret khi create. ID chuỗi, reason trim; không hash raw JSON với thứ tự tùy ý, không lưu secret plaintext. Request ID log khác idempotency key.
- Cùng scope/key/payload và quyền hiện tại → trả kết quả lượt gốc, không ghi lại audit. Cùng key sửa nội dung hoặc expectedVersion → STATE_CONFLICT; thao tác mới sau đọc lại dùng key mới.

Đường ghi: parse/validate → lấy principal/owner session tin cậy và kiểm tra quyền → tìm receipt → trong giao dịch ngắn so state/version và ghi có điều kiện → cập nhật hồ sơ + audit + receipt cùng commit. Create cũng nguyên tử cả ba; uniqueness DB quyết định race, không chỉ SELECT rồi INSERT.

Hai create cùng scope/key: chờ giao dịch thắng rồi đọc receipt/replay, không biến retry thành lỗi trùng vì nhánh insert thua. Scope/key khác nhưng cùng email: chỉ một hồ sơ được tạo, lượt kia nhận duplicate an toàn. Hai check-in hoặc check-in đối đầu hủy từ cùng version: chỉ một chuyển hợp lệ thắng. Audit/receipt lỗi phải rollback cả hồ sơ. Không gọi email/dịch vụ ngoài trong transaction.

## Summary và CSV

`total = registered + checked + cancelled`; `active = registered + checked`; tỷ lệ phần trăm nguyên `round(100 × checked / active)`, active=0 → 0% kèm nhãn không có đăng ký còn hiệu lực. Ví dụ kiểm tra r=2/c=1/x=1 → tổng4, active3, 33%. Không gọi là no-show.

GetSummary đọc một snapshot DB nhất quán. PrepareExport kiểm tra quyền export trước cấp snapshot bất biến gồm mọi hồ sơ event, **kể cả đã hủy**, bốn cột mã/tên/email/nhãn trạng thái, thứ tự/nội dung khớp preview. Preview và tải dùng chính snapshot/serializer đó; thay phạm vi hoặc làm mới cần snapshot mới, không query lại âm thầm lúc tải. Cấp export có log an toàn, không chứa PII.

UTF-8; quote/escape dấu nháy/phẩy/xuống dòng; vô hiệu giá trị có thể thành công thức kể cả sau khoảng trắng; áp dụng cùng cách cho preview/tệp. Không secret/hash; không xuất lý do undo như công thức/script. Mẫu cột/người nhận/mục đích/retention thực tế chờ OQ-08, không suy CSV demo là định dạng được trường chấp nhận.
