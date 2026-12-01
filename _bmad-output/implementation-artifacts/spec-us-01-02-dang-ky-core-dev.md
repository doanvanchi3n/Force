---
title: 'US-01/02 — Xem sự kiện và gửi một đăng ký'
type: feature
created: 2026-12-01
status: done
baseline_commit: 0947989686af5976cafd0d6e20f62bcd90991bf1
route: dispatch
review_loop_iteration: 0
context:
  - '{project-root}/docs/02-architecture/data-and-api-contracts.md'
  - '{project-root}/docs/03-ui-ux/design-system.md'
  - '{project-root}/docs/03-ui-ux/screen-specs.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Vấn đề:** Chưa có core chạy được. US-01 cần US-02 để kiểm chứng chặn đăng ký trực tiếp khi đóng.

**Cách làm:** Bootstrap Next.js App Router/TypeScript/PostgreSQL; triển khai S01→S02→kết quả lượt gửi. Chỉ dev và dữ liệu giả, theo BR-01/02/03/10/11/14, AD-1/2/3/5/6/8 tại vault.

## Boundaries & Constraints

**Luôn:** Một sự kiện cấu hình trước; mở/đóng bằng cờ server. Tên/email; unique event/email gồm cancelled. Hồ sơ/audit/receipt nguyên tử; secret 256 bit lưu hash. Campus Friendly/Bento và token hiện hành; 360px, zoom200%, bàn phím.

**Ngoài phạm vi:** Pilot, auth BTC, tra cứu/hủy, US-03…11, email thật, MSSV, QR, capacity/waitlist. Kết quả lượt gửi chỉ chứng minh registered; không giả quyền tra cứu hoặc nhận đủ US-03. Giữ hai thay đổi Obsidian.

## I/O & Edge-Case Matrix

- Event có/thiếu/lỗi DB → thông tin đủ múi giờ /404 thật/503 an toàn; không fallback.
- Đóng nhận → chặn UI và POST; hướng về thông tin sự kiện.
- Tên/email sai →422, fieldErrors và summary focus; giữ form.
- Hợp lệ →một registered, mã và kết quả sau commit.
- Cạnh tranh cùng email →một thắng; duplicate không lộ hồ sơ cũ.
- Cùng key/secret/payload →replay; khác payload →409; secret khác không lấy receipt cũ.
- Mất mạng/timeout →giữ lượt gửi; báo chưa xác định, đối soát cùng key trước lượt mới; không queue offline.

</frozen-after-approval>

## Code Map

- `docs/01-product/acceptance-criteria.md`: AC-01.1…3, AC-02.1…5; nguồn nghiệm thu.
- `docs/01-product/evidence-and-traceability.md`: namespace force-core; chưa client approval.
- `docs/02-architecture/`: contract và chiều phụ thuộc; hiện chưa có code.
- `docs/03-ui-ux/prototypes/`: chỉ tham khảo hình thức; DX-01…08 không kế thừa nghiệp vụ.
- `.obsidian/appearance.json`, `.obsidian/graph.json`: không sửa.

## Tasks & Acceptance

**Thực hiện:**
- [x] `package.json`, lockfile, cấu hình Next/TS/lint/test, `.env.example`, `compose.yaml`, `README.md`: pin runtime/dependency; chạy local tái lập.
- [x] `db/`, `scripts/`: migration versioned Event rồi Registration/audit/receipt; fixture, dev/test tách; app role tối thiểu.
- [x] `src/contracts/`, `src/domain/`, `src/application/`, `src/infrastructure/`: DTO, validation, GetEvent/CreateRegistration, transaction/replay; SQL tham số hóa.
- [x] `app/`, `src/ui/`: S01/S02, API GET event/POST registration, kết quả gửi; lỗi/loading/empty/disabled; secret không URL/log/cache công khai.
- [x] `tests/`: unit các biên; DB race/replay/rollback; API đóng/duplicate; e2e form, mạng, bàn phím/mobile.
- [x] `docs/`: cập nhật quyết định, contract/lệnh thật và bằng chứng AC đúng tệp sở hữu.

**Nghiệm thu:**
- Cho trước PostgreSQL trống, khi setup theo README, thì migration/seed/build chạy được.
- Cho trước fixture, khi chạy kiểm thử US-01/02, thì chứng minh toàn bộ tám AC; thiếu bằng chứng phải báo rõ.
- Cho trước kết quả lưu, khi đọc DB bằng kiểm thử, thì registered/version1/checkedAt null, đúng một audit/receipt và không secret plaintext.

## Implementation Notes

- Bootstrap Node24.23.0/npm10.8.2, Next16.4.6 App Router/React19.3.1/TS5.9.3, pg8.23.1, PostgreSQL16.16-alpine. Dùng pg trực tiếp, không ORM hoặc font/dịch vụ ngoài. README hướng dẫn từ DB trống; hai DB loopback/credential và app role tách khỏi migration admin.
- Tạo S01 `/events/force-dev`, S02 `/events/force-dev/register`; kết quả create chỉ trong tab sau commit. GET/POST API tại `/api/events/{eventCode}` và `/registrations`. Event thiếu404 thật; DB lỗi API503, page hiển thị lỗi an toàn không dựng fixture.
- Race bảo vệ bằng unique event/email gồm cancelled. Cùng scope/key được advisory lock ngắn; receipt đọc sau lượt thắng, replay trước kiểm cờ đóng nhận. INSERT…SELECT đọc cờ nhận tại snapshot câu ghi, chặn cờ đóng đã commit trước câu đó. Registration/audit/receipt cùng commit; SQL tham số hóa; displayCode sinh tại DB, ID chuỗi, UTC server.
- Browser sinh secret32 byte và UUIDv4, chỉ hash lưu DB. Pending sessionStorage trước fetch; timeout8 giây, lỗi mạng/503/429,403/STATE_CONFLICT và receipt sai giữ đúng command, không queue. Rời form khi gửi không xóa pending. Lượt lưu hỏng chặn lượt mới; chỉ receipt hợp lệ/lỗi xác định mới xóa pending. Không owner/exchange, tra cứu, hủy hoặc coi mã hiển thị là quyền.
- APP_ORIGIN cố định so với Origin/HTTP Host, không tin X-Forwarded-* hoặc hostname nội bộ Next. Cap dev120 POST/phút toàn tiến trình, hai bộ đếm hữu hạn,429/Retry-After; chưa policy/shared store cho pilot. Log lỗi chỉ requestId/mã an toàn; log thành công/replay thêm action/result/registrationId, không PII/command. Trace Playwright tắt; setup test kiểm hai URL cùng DB_test trước connect.
- Giữ token Campus Friendly/Bento; lỗi focus summary/link trường, focus h1/kết quả, required semantics, input/nút44px, responsive360px/khung640px. Link báo pending khi chờ RSC, giữ404 thật. Đã kiểm ảnh360px và tính contrast chữ/điều khiển. Khung640px kiểm reflow tương đương200%; chưa chứng nhận zoom browser/thiết bị khác hoặc WCAG toàn bộ.
- Hai tệp Obsidian không sửa. Cập nhật đúng owner docs: D-07, Data/API, module boundaries, flow, screen specs, AC và traceability. Chưa nghiệm thu client/merge; chưa đổi Issue/PR/Board hoặc đóng OQ pilot.

## Spec Change Log

- 01/12/2026: Không đổi intent/phạm vi đóng băng. Ghi lựa chọn bootstrap/transport/limiter dev và bằng chứng thực thi tại Implementation Notes và docs sở hữu.

## Review Triage Log

- B1 · blind · `medium` · patch: Nhánh4xx xóa pending kể cả403/STATE_CONFLICT. Đã tái hiện commit/mất phản hồi→403: một hồ sơ còn nhưng pending biến mất; phải giữ quyền đối soát khi lỗi không xác định được kết quả gốc.
- B2 · blind · `medium` · patch: HTTP200 `{data:null}` sau commit làm xóa pending nhưng không có receipt hiển thị; đã tái hiện trên Chrome. Kiểm cấu trúc receipt trước khi kết luận thành công.
- B3 · blind · `medium` · patch: Validation nhận tên/email chứa NUL; POST thật trả503/TEMPORARY_FAILURE thay vì422. Lỗi từ encoding PostgreSQL, cần chặn tại validation và giữ lỗi gắn trường.
- B4 · blind · `medium` · patch: Hàm hiện nhận `a..b@example.test`, `a<>@example.test`, `a@example!.test`; SQL chỉ kiểm độ dài/chuẩn hóa nên không chặn định dạng. Sửa parser định dạng, giữ dấu và +tag; không thêm trường hoặc xác minh sở hữu email.
- B5 · blind · `medium` · patch: Đã xen một UPDATE đóng nhận commit giữa SELECT event và INSERT; create vẫn trảregistered khi cờ false. Kiểm cờ tại điểm ghi bằng điều kiện SQL nguyên tử, giữ app role không có UPDATE Event.
- B6 · blind · `medium` · patch: `db:test:setup` gọi migrate/seed trước guard của suite; hai script chỉ đọc URL admin rồi mutation. Cấu hình nhầm có thể đổi schema/password DB dev; guard cả app/admin DB_test phải chạy trước connect/mutation của lệnh test.
- B7 · blind · `medium` · patch: Giữ request RSC khi bấm CTA: trang cũ còn, không status/aria-busy; form chuẩn bị chỉ có sau query. Bổ sung thông báo pending cho điều hướng S01/S02 hiện hữu, giữ404 thật, không thêm route/API hoặc spinner giả.
- B8 · blind · `low` · patch: DOM xác nhận hai input không required/aria-required, dù label có chữ bắt buộc. Thêm semantics HTML trực tiếp, giữ noValidate và summary.
- B9 · blind · `low` · patch: `handle` chỉ console.error ở nhánh lỗi; POST thành công/replay không log requestId/action/result. RequestId replay không nối được audit gốc khi debug; bổ sung log kỹ thuật an toàn kèm registrationId, không payload/secret.
- B10 · blind · `low` · rejected: Ledger chỉ so tên nên không phát hiện sửa nội dung migration đã áp dụng; hậu quả chỉ xuất hiện khi vi phạm cách dùng migration versioned (phải thêm tệp mới). Không gặp trong luồng apply bình thường; thêm checksum/DDL/chuyển ledger là logic phòng lỗi mới, vượt sửa trực tiếp cho lỗi hiếm ở lát cắt này.
- E1 · edge · `medium` · patch: Đã giữ201 sau commit, rời form rồi nhả response; closure component cũ vẫn xóa sessionStorage nhưng receipt không hiển thị. Giữ pending nếu component đã unmount, thêm regression về điều hướng lúc gửi.
- E2 · edge · `medium` · patch: Cùng root cause B3; parseCreate nhận NUL, PostgreSQL text từ chối22021. Xử lý ở validation, không biến input lỗi thành vòng đối soát503.
- E3 · edge · `medium` · patch: Cùng root cause B5; repro có cờ false commit trước INSERT nhưng vẫn tạo hồ sơ. Điều kiện tại INSERT phải đọc cờ hiện hành; không cần mở quyền sửa event cho app.
- V1 · verification-gap · `medium` · patch: Gap đã được reviewer tìm/đọc toàn bộ references: POST503 JSON chưa đi qua browser test; hiện chỉ network abort/timeout/429 và GET503. Thêm kiểm giữ command gốc/khóa sửa/retry cùng lượt.
- V2 · verification-gap · `medium` · patch: Store replay sau đóng đã kiểm, browser pending khi đóng chưa kiểm. Thêm mất phản hồi commit→đóng nhận→reload→đối soát được, đúng một hồ sơ/audit/receipt.
- V3 · verification-gap · `low` · patch: Test “JSON sai” hiện dùng JSON.stringify nên không thử syntax lỗi. Thêm raw JSON thiếu giá trị,422/VALIDATION và ba bảng không ghi.

Nhóm sau khi chấm riêng: B3/E2 dùng chung lỗi NUL; B5/E3 dùng chung race cờ đóng. Các finding khác giữ riêng vì khác nguyên nhân. Tất cả nhóm còn lại là patch nhỏ cho logic/trạng thái/kiểm chứng hiện có, không đổi intent hoặc public route/contract; B10 bị loại theo quy tắc low/ít gặp/phức tạp hơn sửa trực tiếp. Không có intent_gap, bad_spec hoặc defer.

Sau sửa:13 nhóm patch đã được đối chiếu với diff và ca hồi quy; root chạy lại toàn bộ Verification bên dưới. Không thay frozen intent hoặc tăng review_loop_iteration.

## Verification

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:e2e`: phải thành công; lệnh được khai báo khi bootstrap.
- `python3 scripts/check-doc-links.py`, `git diff --check`: không lỗi.

Kết quả triển khai ngày01/12/2026:

- `npm ci`: exit0,397 package; cảnh báo peer từ plugin lint upstream chưa khai ESLint10, `npm run lint` vẫn exit0.
- `npm run db:migrate`, `npm run db:seed`, `npm run db:test:setup`: exit0 từ hai PostgreSQL trống; hai migration được áp dụng đúng thứ tự. `npm run build`: exit0.
- Sau patch review, root chạy độc lập `npm run lint`, `npm run typecheck`, `npm run build`: exit0. `npm test`:39/39. `npm run test:integration`:20/20. `npm run test:e2e`:14/14 trên Chrome headless thật/production server/DB test, không ca skip.
- Integration: race12 create/email, race10 same receipt, cancelled/event khác, rollback lỗi audit và receipt, role tối thiểu, API404/503/422/409/429, Origin/Host, NUL/raw JSON422, đóng nhận giữa SELECT/INSERT và log không PII. Unit guard kiểm cấu hình sai dừng trước connect và setup dev vẫn được kết nối. E2e: bàn phím/required/focus,360/reflow640, đóng nhận, offline/timeout/double click, mất phản hồi commit→đóng nhận→reload/replay,429/503/403/STATE_CONFLICT/receipt sai giữ pending, rời form khi chờ201 và loading điều hướng/404.
- Runtime máy kiểm: `/tmp/force-runtime/node_modules/node/bin/node` v24.23.0, Chrome `/opt/google/chrome/chrome`; `PATH=/tmp/force-runtime/node_modules/node/bin:$PATH`, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/google/chrome/chrome`. Build/DB/browser cần quyền ngoài sandbox; build trong sandbox làm stdout tiến trình TypeScript con rỗng, đã tái hiện và dùng build ngoài sandbox.
- Ảnh production sau patch tại `test-results/form-360.png`, `form-640.png` (gitignore); root đã xem ảnh360px. Từng AC ánh xạ tại `docs/01-product/acceptance-criteria.md`; lệnh tái lập trong README, kết quả root ghi từ lần chạy toàn bộ sau patch.
- Agent tích hợp đã đọc diff và patch, kiểm manifest/registry/integrity của lockfile. Đã đối chiếu đủ7 dòng matrix với test đã chạy. Hoàn thiện trạng thái thực tế trong AGENTS/checklist/quy tắc kỹ thuật, giữ story chờ bàn giao/merge.
- Sau patch, `npm run db:test:setup`: exit0; guard không cản setup hợp lệ. Link checker:22 Markdown/92 local links/0 broken; `git diff --check` từ baseline không lỗi. Review kỹ thuật hoàn tất, không defer; story chưa merge hoặc nghiệm thu client.
