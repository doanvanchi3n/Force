---
title: 'US-03/04 — Xem lại hồ sơ bằng quyền riêng'
type: feature
created: 2026-12-02
status: done
baseline_commit: cc0896ca337907dd301548fec717fc1ac7b02778
route: dispatch
review_loop_iteration: 0
context:
  - '{project-root}/docs/02-architecture/data-and-api-contracts.md'
  - '{project-root}/docs/03-ui-ux/screen-specs.md'
  - '{project-root}/docs/04-engineering-rules/security-and-dod.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

Sau create chưa giữ được quyền để xem lại hồ sơ. Làm US-03/04: bàn giao cách truy cập riêng → S04 trao đổi quyền → S03 đọc trạng thái hiện tại qua reload; chỉ core dev/dữ liệu giả.

## Boundaries & Constraints

**Luôn:** BR-04/05/11/14, AD-1/2/5/6/8; đúng một hồ sơ/event, kiểm quyền server, secret256bit chỉ hash DB; UX hiện hành. Giữ hai thay đổi Obsidian.

**Không:** pilot, BTC, hủy/check-in, email/QR thật; không dùng email/MSSV/FORCE-ID như quyền. Không cấp lại secret của hồ sơ cũ đã mất; không sửa migration đã áp dụng hoặc phá replay US-02.

**Đã chốt 02/12/2026:** người dùng tự lưu mã riêng, xác nhận đã lưu trước bỏ bản giữ trong tab; nhập mã trên thiết bị khác, mất mã chưa cấp lại. Phiên8 giờ cố định, đăng xuất thu hồi; mã riêng dùng lại đến reset DB dev. Không áp vòng đời này cho pilot.

## I/O & Edge-Case Matrix

- Create/replay hợp lệ → bàn giao quyền trước khi bỏ dữ liệu cần phục hồi; receipt cũ không giả state mới.
- Quyền đúng → mã/event/state/createdAt/checkedAt từ DB; checked/cancelled không ghi thêm. Không dựng thời điểm hủy.
- Trống/sai mã → lỗi an toàn, giữ trường/focus summary; không xác nhận chủ thể tồn tại.
- Cookie thiếu/sai/hết hạn/thu hồi/sai event →401, xóa nội dung riêng cũ; ID đơn lẻ không mở hồ sơ.
- Lỗi mạng/DB/429 → giữ ngữ cảnh, không báo mở quyền xong; retry exchange không đổi Registration/audit/receipt.
- Reload/đổi thiết bị/đổi phiên → theo quyết định vòng đời bên dưới;360px/reflow640 và bàn phím dùng được.

</frozen-after-approval>

## Code Map

- `src/ui/RegistrationForm.tsx`: pending và receipt; bảo toàn các nhánh unknown/unmount. `EventPanel.tsx`, `PageHeading.tsx`, `PendingLink.tsx`: tái dùng token/focus.
- `src/application/registrations.ts`, `src/infrastructure/postgres.ts`: giữ create; owner có cổng/adapter riêng. `src/infrastructure/http.ts`, `create-limiter.ts`: tái dùng envelope/no-store/limiter.
- `db/migrations/002_registration.sql`: secret hash không unique; không lookup chỉ bằng hash. `tests/integration/registration.test.ts`, `tests/e2e/registration.spec.ts`: hồi quy bắt buộc.

## Tasks & Acceptance

- [x] `src/contracts/owner-access.ts`, `src/domain/owner-access.ts`: mã riêng gói ID chuỗi + secret; ID chỉ locator, validate bigint/định dạng/giới hạn; lỗi có tên trường.
- [x] `db/migrations/003_owner_session.sql`, `scripts/migrate.mjs`: session token256bit chỉ hash, liên kết hồ sơ, hạn/thu hồi; index/FK/quyền app tối thiểu, không xóa dữ liệu cũ.
- [x] `src/application/owner-access.ts`, `src/infrastructure/owner-access.ts`: exchange khớp event/id/hash; query state bằng session có hiệu lực, không bằng receipt; logout thu hồi phiên hiện tại.
- [x] `app/api/events/[eventCode]/owner-access/route.ts`, `app/api/events/[eventCode]/registration/route.ts`: POST exchange/DELETE logout/GET own; Origin+Host, JSON/body cap,429, lỗi an toàn; cookie không trả JS/URL/log.
- [x] `app/events/[eventCode]/lookup/page.tsx`, `app/events/[eventCode]/registration/page.tsx`, `src/ui/{OwnerAccessForm,OwnRegistration,RegistrationForm,EventPanel}.tsx`: S04/S03 và handoff đã chọn; hiện/sao chép mã, xử lý clipboard lỗi; focus/loading/empty/error/disabled và mất phiên.
- [x] `tests/unit/owner-access.test.ts`, `tests/integration/owner-access.test.ts`, `tests/e2e/owner-access.spec.ts`: matrix/quyền trực tiếp, event khác, secret tái dùng, hết/thu hồi phiên, CSRF/log/cache, handoff reload/lỗi và mobile; cập nhật reset fixture cho session FK.
- [x] `docs/01-product/acceptance-criteria.md`, `docs/02-architecture/`, `docs/03-ui-ux/screen-specs.md`, `docs/01-product/user-flows-and-screens.md`, `docs/05-execution/`, `README.md`: hợp nhất contract/UX/quyết định và evidence; không mở nguồn chuẩn thứ hai.

Cho trước fixture, khi chạy xuyên create→giữ quyền→lookup→reload, thì AC-03.1…3/04.1…3 có evidence; API sai quyền không lộ hồ sơ. Bộ US-01/02 vẫn qua; OQ pilot và story khác giữ mở.

## Implementation Notes

- Sau review3 lớp đã sửa mounted guard của S04/handoff, GET401 không xóa cookie mới, xác thực envelope logout/DTO status, MIME chính xác, bỏ raw maxLength dư và INSERT session đúng hai cột. Root hoàn tất phần patch/test sau khi agent implementation bị giới hạn lượt dùng; không mở agent implementation mới. Kiểm chứng cuối trên Node24.23.0: lint/typecheck/build exit0,60 unit/33 DB/API/32 E2E đều qua, không skip. Chạy DB/API rồi E2E tuần tự trên `_test`; migration từ DB test trống đã áp001…003 thành công. Các ca thêm phủ hai gap VG-01/02 và các regression UI đã tái hiện trước sửa.
- Yêu cầu bổ sung của người dùng: push GitHub kèm môi trường/bàn giao. Đã thêm mẫu `.env.test.example`, [bàn giao nhóm](../../docs/05-execution/team-handoff.md), nối từ index/README/pha và cập nhật quy tắc đang nhắc bootstrap cũ. Phiên bản/lệnh vẫn thuộc README/manifest, trạng thái thuộc pha; không tạo knowledge/spec sản phẩm cạnh tranh. Push nhánh dev theo yêu cầu rõ của người dùng, không merge main hoặc đổi Issue/Board.
- 02/12/2026, audit matrix trước review tái hiện race logout: focus trong lúc DELETE chờ kích hoạt GET, ghi lại hồ sơ sau khi UI báo thu hồi. [OwnRegistration](../../src/ui/OwnRegistration.tsx) khóa load/refresh từ lúc bắt đầu logout và giữ khóa sau thành công, bỏ GET cũ qua AbortController/identity, xóa state khi thành công và không render khi mất quyền. Nếu DELETE lỗi, mở khóa để người dùng thử lại.
- [Regression Playwright](../../tests/e2e/owner-access.spec.ts) giữ DELETE, phát focus và chờ GET phát sinh hoàn tất trước khi nhả DELETE. Trên build trước sửa, assertion không còn FORCE-007 thất bại (nhận1 thay vì0). Sau sửa đã chạy xanh4/4 ca liên quan (race focus/DELETE, lỗi logout/retry, hết phiên/đổi thiết bị,503/xóa cookie); lint hai tệp sửa, typecheck, build, link checker và diff check qua. Ca kèm theo kiểm DELETE503 vẫn cho retry, chỉ báo thu hồi sau200; không đổi intent đã duyệt. Bộ full nay có25 E2E, giao owner tích hợp kiểm chứng toàn bộ sau handoff.

- Owner tích hợp đã đọc toàn bộ diff ban đầu và các phần thay đổi sau handoff; chạy độc lập lint/typecheck/build,60 unit,31 DB/API và25 E2E: tất cả exit0, không skip. DB dev đã migrate003/seed thành công; không đổi dependency. Badge checked khớp token và contrast6,36:1.
- Audit6 dòng matrix: handoff/replay→E2E create + lỗi storage; state hiện tại→DB checked/cancelled + S03; mã sai→21 unit + API422/401 + keyboard; cookie/event/expiry/revoke→DB + E2E hết phiên/clearcookie/logout race; mạng/DB/429→trigger session rollback + E2E503/network/Retry-After; reload/thiết bị/vòng đời/reflow→cookie8 giờ trong DB + browser context khác/360/640. Từng ca đều chạy trong bộ đầy đủ.

## Spec Change Log

## Review Triage Log

- BH-01 — **medium → patch**. `OwnerAccessForm` và `OwnerHandoff` tiếp tục `router.push`/xóa handoff sau await mà không kiểm component còn hiện hành. Tái hiện Chrome giữ POST, bấm về sự kiện, nhả phản hồi: URL bị kéo lại `/registration`; dùng guard mounted đang có ở `RegistrationForm`, không thêm flow.
- BH-02 — **medium → patch**. GET401 luôn phát cookie xóa ở route registration. Tái hiện giữ phản hồi GET401 thật, cấp cookie mới rồi nhả phản hồi: cookie từ có thành mất. Bỏ tác động cookie khỏi GET;401 vẫn xóa nội dung UI, DELETE vẫn thu hồi/xóa cookie.
- BH-03 — **low → reject**. DELETE event B với token event A không revoke A nhưng xóa cookie và trả200; SQL lọc event và application không nhận rowCount xác nhận điều này. Chỉ xuất hiện khi gọi API sai event thủ công, UI đang có quyền luôn dùng event của trang; sửa cần thêm nhánh/phân biệt kết quả logout, không đáng mở rộng cho trường hợp hiếm của dev.
- BH-04 — **medium → patch**. Logout chỉ kiểm HTTP200. Chrome trả `{authenticated:true}` vẫn thấy “Đã đăng xuất và thu hồi”; cần kiểm đúng envelope `authenticated:false`/requestId trước thông báo, giữ đường retry hiện có khi sai.
- BH-05 — **low → reject**. Tab luôn focus qua8 giờ không có timer xóa snapshot; chỉ sự kiện đọc lại mới kiểm quyền server. Quyền DB/cookie vẫn hết hạn cố định, không có truy cập mới; tình huống giữ tab dev liên tục8 giờ hiếm và sửa cần thêm timer/transport hạn phiên, không thêm trong lát cắt này.
- BH-06 — **low → patch**. `startsWith("application/json")` nhận cả `application/jsonp` và từ chối `Application/JSON`; đọc hàm xác nhận claim. Thay phép so sánh media type chính xác, không thay API/error surface; thêm kiểm chứng hai phía và charset.
- BH-07 — **low → patch**. `maxLength=84` giới hạn raw trước `trim`, làm mã ID bigint19 chữ số kèm khoảng trắng ngoài bị cắt khi dán. Contract/parser cho trim ngoài; bỏ attribute dư, giữ parser giới hạn84 sau trim và body cap server, thêm ca input dài hợp lệ.
- BH-08 — **medium → patch**. `GRANT INSERT ON owner_sessions` cho phép ghi `expires_at` tùy ý, trong khi caller chỉ INSERT token_hash/registration_id; bất biến8 giờ có thể bị caller tương lai vô tình phá. Thu INSERT toàn bảng và cấp đúng hai cột, kiểm INSERT hạn tùy ý bị từ chối; không đổi schema/API.
- BH-09 — **low → reject**. Cleanup storage sau exchange nằm chung catch nên lỗi cleanup có thể báo chưa mở được hồ sơ dù phiên đã cấp; script tiêm lỗi riêng lần xóa pending còn chứng minh handoff đã bỏ trước thông báo. Tình huống lỗi xóa storage trong phiên dev hiếm, mã vẫn ở component và đã được xác nhận lưu ngoài tab; sửa cần tách nhánh xác thực/dọn storage, vượt trực tiếp một phép sửa/xóa.
- BH-10 — **low → patch**. Pha/checklist/traceability còn ghi chờ kiểm chứng độc lập, trái bằng chứng root60/31/25 trong README/AC. Sửa trực tiếp câu trạng thái sau vòng kiểm chứng cuối; vẫn giữ chờ review/client/merge đúng thực tế, không đổi nghĩa AC.
- EC-01 — **medium → patch**, cùng nguyên nhân BH-02. GET401 cũ xóa cookie mới; tái hiện Chrome `cookieBeforeOldResponse:true`, `cookieAfterOldResponse:false`. Bỏ Set-Cookie trên GET và kiểm regression thứ tự phản hồi.
- EC-02 — **medium → patch**, cùng nguyên nhân BH-01. Caller S04/handoff không guard sau POST; Chrome chứng minh rời S04 vẫn bị kéo lại S03, handoff có cùng continuation sau await. Guard component hiện hành trước tác động UI/storage.
- EC-03 — **low → patch**. Parser S03 dùng `String(row.status)`, array `["cancelled"]` vượt includes rồi render fallback “Đã đăng ký”; Chrome đã xác nhận. Bỏ ép String trong phép membership, giữ strict runtime type và lỗi có sẵn; không thêm trạng thái mới.
- EC-04 — **low → patch**, cùng nguyên nhân BH-07. maxLength áp trên raw trước trim, mã bigint tối đa có khoảng trắng ngoài bị cắt; parser cho phép nguyên mã sau trim. Bỏ attribute dư và kiểm chứng trên input/browser.
- VG-01 — **medium → patch** (gap đã được lớp verification-gap xác minh). Chưa có assertion tự refresh khi quay tab với phiên còn hoạt động; test focus chỉ chứng minh không đọc khi logout. Thêm ca đổi DB state rồi phát sự kiện, tiếp đến hết quyền và phát sự kiện, không bấm nút refresh.
- VG-02 — **medium → patch** (gap đã được lớp verification-gap xác minh). Ca9000 ký tự mã sai vẫn422 nếu bỏ cap8192 vì parser từ chối; chưa bảo vệ cap. Dùng mã thật + padding quá8192, kiểm422/không cookie/không phiên mới, kèm request nhỏ làm đối chứng.

Nhóm xử lý: mounted (BH-01/EC-02), GET401 cookie (BH-02/EC-01), envelope logout (BH-04), MIME (BH-06), raw input (BH-07/EC-04), INSERT hẹp (BH-08), trạng thái tài liệu (BH-10), DTO status (EC-03), hai gap độc lập (VG-01/02). Không intent_gap/bad_spec hoặc defer; các patch đều sửa trực tiếp trạng thái/guard đã chứng minh, không thêm public surface.

## Design Notes

Cookie opaque HttpOnly/SameSite=Strict, không Domain; Secure trên HTTPS, ngoại lệ HTTP chỉ loopback dev đã dùng. DB session là quyền có thể thu hồi; cookie không chứa secret gốc. Phiên mới thay quyền cũ sau exchange thành công; thất bại không nâng quyền. Giới hạn dò hữu hạn trong tiến trình dev, không gọi là policy pilot. GET chỉ đọc; không PII/hash/secret trong DTO ngoài dữ liệu owner tối thiểu. Handoff không coi click xác nhận là bằng chứng đã lưu ngoài tab. Hồ sơ cũ chỉ hash không thể phục hồi secret; dùng đăng ký giả mới, không fallback công khai.

## Verification

`npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:e2e`, `python3 scripts/check-doc-links.py`, `git diff --check`: đều phải qua; DB suites tuần tự trên `_test`. Kiểm migration mới từ DB trống và nâng từ002 giữ hồ sơ/receipt.
