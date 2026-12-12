---
title: 'US-11 — Lấy đúng tệp báo cáo đã xem trước (core dev)'
type: feature
created: 2026-12-09
updated: 2026-12-12
status: in-review
baseline_commit: 908a6bd
branch: feat/us-11-export-dev
namespace: force-core-2026-11-27
route: dispatch
review_loop_iteration: 0
depends_on:
  - US-06 (auth và quyền BTC — đã merge vào main tại c5dc5da)
  - US-07/08/09 (danh sách, check-in, hoàn tác — đã merge vào main tại 1920a27/41f4ada/3b0ca7b)
  - US-10 (tổng hợp số liệu S07 — đã merge vào main tại 908a6bd)
context:
  - '{project-root}/docs/01-product/acceptance-criteria.md'
  - '{project-root}/docs/01-product/evidence-and-traceability.md'
  - '{project-root}/docs/01-product/user-flows-and-screens.md'
  - '{project-root}/docs/02-architecture/data-and-api-contracts.md'
  - '{project-root}/docs/02-architecture/module-boundaries.md'
  - '{project-root}/docs/02-architecture/tech-stack-and-adr.md'
  - '{project-root}/docs/03-ui-ux/design-system.md'
  - '{project-root}/docs/03-ui-ux/screen-specs.md'
  - '{project-root}/docs/04-engineering-rules/security-and-dod.md'
---

# Spec US-11 — Xem trước và xuất CSV cùng snapshot (core dev)

Bản làm việc BMAD (khóa spec trước code). Nguồn chuẩn của dự án vẫn là `docs/`; chỉ hợp nhất phần contract/UX/evidence đã kiểm chứng vào `docs/` sau khi triển khai trên đầy đủ dependency và qua quy trình review/merge của nhóm.

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

BTC có quyền `export` của một sự kiện cần xem trước dữ liệu báo cáo trên S07 và tải đúng tệp CSV UTF-8 gồm 4 cột core cùng phạm vi/thứ tự/nội dung đã đối chiếu (bao gồm hồ sơ đã hủy). Chỉ triển khai cho **core dev dùng dữ liệu giả** theo FR-12, BR-09/11/13/14, AD-4/6/7/8 và UJ-04.

**Quyết định người dùng chốt ngày 09/12/2026:**
1. Chỉ khóa spec US-11 trước, **dừng viết code** cho đến khi dependency **US-06** và **US-10** được merge vào `main` (và shared contract được owner tích hợp xác nhận theo CORE-T02).
2. `PrepareExport` trả **snapshot bất biến 1 lần trong tab** (gồm `rows` và chuỗi `csv` sinh từ **cùng một bộ serializer**, 4 cột core, sắp xếp cố định `ORDER BY id ASC`, **không thêm migration DB**); server ghi log cấp quyền xuất an toàn, không chứa PII.

## Boundaries & Constraints

**Luôn:**
- BR-09/11/13/14, AD-4/6/7/8, NFR-01/03/04/05/06, UX-DR06/07.
- Kiểm phiên `force_btc` và quyền `export` theo đúng `eventCode` ở server **trước** mọi truy vấn dữ liệu hồ sơ (kế thừa guard `authorizeBtc` từ US-06).
- Toàn bộ hồ sơ thuộc sự kiện (cả `registered`, `checked`, `cancelled`), sắp xếp xác định `ORDER BY id ASC`, đọc trong một snapshot nhất quán của PostgreSQL.
- Đúng 4 cột core: `Mã đăng ký`, `Họ và tên`, `Email`, `Trạng thái` (nhãn: `Đã đăng ký`, `Đã tham dự`, `Đã hủy`).
- Cùng một bộ chuẩn hóa/vô hiệu hóa công thức và serialize cho cả preview và tệp CSV tải về; bấm tải dùng chính snapshot bất biến đang hiển thị, **không query lại DB âm thầm lúc tải**.
- Bàn phím, focus, reflow `360px` và khung `640px` (tương đương zoom `200%` trên viewport `1280px`), wrap mã/email dài, token Campus Friendly hiện hành.

**Không:**
- Không mở pilot hoặc xuất dữ liệu cá nhân thật; **OQ-08** (mẫu cột/người nhận/mục đích/retention thật) và **OQ-10** (vận hành/backup/khôi phục) vẫn mở.
- Không kế thừa **DX-05** của prototype HTML: bỏ cột `MSSV`, `Thời điểm đăng ký`, `Thời điểm check-in` và trạng thái `waitlist`.
- Không kế thừa **DX-08**: không dùng DemoToolbar/flag client để giả lập quyền xuất; không tự gửi email/chia sẻ tệp ra ngoài hệ thống.
- Không đưa `access_secret_hash`, `token_hash`, `accessSecret`, cookie hoặc lý do undo chưa thoát an toàn vào DTO, preview, CSV, URL, public cache hay log.
- Không thêm bảng/migration DB mới cho snapshot, không nâng quyền app role `force_app`, không sửa migration `001`…`005` đã áp dụng, không bootstrap lại ứng dụng hoặc tạo vault thứ hai.

## I/O & Edge-Case Matrix

| Tình huống | Kỳ vọng hệ thống |
| --- | --- |
| Phiên `force_btc` hợp lệ + quyền `export` của đúng sự kiện, có hồ sơ đủ 3 trạng thái (`registered`, `checked`, `cancelled`) | `200`, trả snapshot bất biến gồm `snapshotAt` (UTC ISO 8601), 4 cột core, toàn bộ hồ sơ theo `ORDER BY id ASC`, `rows` và `csv` dùng cùng bộ serializer; tải tệp dùng đúng `snapshot.csv`, khớp 100% preview. |
| Dữ liệu DB thay đổi (thêm đăng ký/check-in/hủy) sau khi đã tạo preview | Bấm "Tải tệp CSV" vẫn tải đúng snapshot cũ đang hiển thị, không gọi thêm API; chỉ khi bấm "Làm mới xem trước" mới gọi `PrepareExport` lấy snapshot mới (cập nhật đồng bộ cả preview và tệp tải). |
| Giá trị chứa dấu phẩy `,`, ngoặc kép `"`, xuống dòng `\n`/`\r\n`, ký tự Unicode tiếng Việt | Được quote/escape theo RFC 4180 (`"` → `""`, bọc `"..."`, kết thúc dòng `\r\n`), giữ nguyên dấu tiếng Việt UTF-8; preview và tệp giống hệt nhau. |
| Giá trị bắt đầu bằng công thức `=`, `+`, `-`, `@`, `\t`, `\r` — kể cả đứng sau khoảng trắng dẫn đầu (`"  =SUM(A1)"`, `"\t+cmd"`, `"\u00A0@x"`, `"\uFEFF-1"`) | Được vô hiệu hóa thực thi công thức bằng tiền tố `'` trước khi quote/escape; áp dụng **cùng bộ xử lý** cho cả `rows` preview và `csv` tải về. |
| Danh sách hồ sơ sự kiện rỗng (`0` bản ghi) | `200`, `rowCount: 0`, `rows: []`, `csv` chỉ gồm 1 dòng tiêu đề 4 cột; UI nêu rõ 0 bản ghi và tệp chỉ có tiêu đề, không tạo hàng giả, vẫn tải được tệp chỉ header. |
| Chưa đăng nhập / cookie sai / phiên hết hạn / phiên thu hồi / principal bị khóa | `401 NOT_AUTHENTICATED` trước truy vấn sự kiện/hồ sơ; UI xóa mọi snapshot đang giữ trong tab và điều hướng luồng đăng nhập BTC. |
| BTC chỉ có quyền `read` hoặc `report` (không có `export`), hoặc đổi `eventCode` sang sự kiện khác / sự kiện không tồn tại | Cùng trả `403 FORBIDDEN` (không lộ sự tồn tại sự kiện hay PII); UI hiển thị trạng thái thiếu quyền, nút xuất bị vô hiệu hóa có lý do. |
| Origin/Host không khớp `APP_ORIGIN` hoặc `Sec-Fetch-Site: cross-site` | `403 FORBIDDEN`, không đọc/trả dữ liệu. |
| Vượt cap tần suất dev (`429 RATE_LIMITED`) | Trả `429` kèm `Retry-After` (giây); UI giữ preview cũ (nếu còn quyền), khóa nút làm mới trong thời gian chờ. |
| Lỗi DB (`503 TEMPORARY_FAILURE`), lỗi mạng/timeout khi làm mới, hoặc lỗi tạo Blob khi tải | Không xóa snapshot preview hợp lệ đang có (khi vẫn còn quyền), không giả báo đã làm mới hoặc tải xong, hiển thị thông báo rõ và cho thử lại. |
| Đổi principal hoặc đăng xuất trong khi tab giữ preview | Xóa ngay snapshot khỏi bộ nhớ UI; bỏ qua phản hồi `PrepareExport` trễ từ request cũ (mounted/abort/sequence guard). |
| Kiểm tra bí mật & log | DTO, `rows`, `csv`, response lỗi và server log đều không chứa `access_secret_hash`, `token_hash`, cookie; server log cấp export chỉ gồm `requestId`, `action`, `result`, `eventCode`, `principalId`, `rowCount`, `snapshotAt` (không tên/email/nội dung CSV). |

</frozen-after-approval>

## Điều kiện mở khóa trước khi triển khai

Trạng thái đối chiếu ngày 12/12/2026 trên `main` (`908a6bd`):

1. **US-06 đã merge (`c5dc5da`):** Có sẵn `db/migrations/005_btc_access.sql`, cookie `force_btc`, `src/contracts/btc-access.ts`, guard `authorizeBtcRequest(request, eventCode, permission, mutation)` tại `src/infrastructure/btc-guard.ts` và AppShell BTC.
2. **US-10 đã merge (`908a6bd`):** Có sẵn trang S07 (`app/btc/events/[eventCode]/report/page.tsx`), `src/domain/summary.ts` và `src/ui/BtcReport.tsx`.
3. **Phạm vi file US-11 (nhánh riêng `feat/us-11-export-dev`):** Thêm contract độc lập `src/contracts/export.ts` (không sửa signature trong `registration.ts`, `owner-access.ts`, `btc-access.ts`), route `app/api/btc/events/[eventCode]/exports/route.ts`, domain/application/infrastructure riêng (`src/domain/export.ts`, `src/application/export.ts`, `src/infrastructure/export.ts`), UI `src/ui/ReportExportPanel.tsx` gắn vào `src/ui/BtcReport.tsx`, CSS `.btc-export-*` trong `app/globals.css`, test `tests/{unit,integration,e2e}/export.*`. Shared contract chờ owner tích hợp review khi merge PR.
4. **Môi trường kiểm chứng:** chạy đầy đủ `lint`, `typecheck`, `test`, `build`, `check-doc-links.py`, `git diff --check`; DB integration và E2E chạy tuần tự trên `_test` khi máy có PostgreSQL 16 (ghi nhận trung thực kết quả thực tế nếu thiếu Docker/PostgreSQL trên máy hiện tại).

## Hợp đồng đề xuất (chờ owner tích hợp khóa)

### 1. DTO (`src/contracts/export.ts` — dự kiến)

```ts
export const EXPORT_COLUMNS = [
  "Mã đăng ký",
  "Họ và tên",
  "Email",
  "Trạng thái",
] as const;

export type ExportColumn = (typeof EXPORT_COLUMNS)[number];
export type ExportStatusLabel = "Đã đăng ký" | "Đã tham dự" | "Đã hủy";

export type ExportRowDto = {
  displayCode: string;
  name: string;
  email: string;
  statusLabel: ExportStatusLabel;
};

export type ExportSnapshotDto = {
  eventCode: string;
  snapshotAt: string; // ISO 8601 UTC từ DB
  rowCount: number;
  columns: readonly ["Mã đăng ký", "Họ và tên", "Email", "Trạng thái"];
  rows: ExportRowDto[]; // các ô đã qua neutralizeFormulaCell
  csv: string;          // sinh bởi chính serializeExportCsv từ cùng rows
};
```

### 2. Transport API (`POST /api/btc/events/[eventCode]/exports`)

- **Method:** `POST` (chống CSRF theo session `force_btc`, không dùng `GET` để tránh kích hoạt/cache ngoài ý muốn khi cấp dữ liệu xuất và ghi log truy cập).
- **Headers kiểm tra:** `checkBtcRequest(request, true)` kiểm `Origin` và `Host` khớp `APP_ORIGIN`, chặn `Sec-Fetch-Site: cross-site`.
- **Body:** rỗng hoặc `{}` (nếu gửi body thì phải đúng `application/json`, tối đa `8192` byte; mọi trường ngoài phạm vi như `eventId`/`role`/`filter` không được dùng làm quyền hay đổi phạm vi core).
- **Rate limit (cap kỹ thuật dev):** tái dùng bộ giới hạn bộ nhớ hữu hạn ở tiến trình dev (đề xuất `30` lượt/phút toàn tiến trình), vượt ngưỡng trả `429 RATE_LIMITED` kèm `Retry-After`. Chưa là chính sách pilot.
- **Response headers:** `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`.
- **Thành công `200`:** `{ data: ExportSnapshotDto, requestId }`.
- **Lỗi chuẩn:** `401 NOT_AUTHENTICATED`, `403 FORBIDDEN`, `422 VALIDATION`, `429 RATE_LIMITED`, `503 TEMPORARY_FAILURE` — envelope `{ code, message, requestId }`, không PII/stack.

### 3. Quy tắc serialize CSV (`src/domain/export.ts`)

- **Ánh xạ trạng thái:** `registered` → `"Đã đăng ký"`, `checked` → `"Đã tham dự"`, `cancelled` → `"Đã hủy"`. Từ chối (fail-closed) nếu gặp trạng thái ngoài 3 giá trị hợp lệ.
- **Vô hiệu hóa công thức (`neutralizeFormulaCell(raw: string)`):**
  - Chuẩn hóa kiểm tra: nếu `raw` bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` HOẶC chuỗi sau khi loại bỏ khoảng trắng dẫn đầu (`/^[\p{White_Space}\uFEFF]+/u`) bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` → trả về `'${raw}`; ngược lại giữ nguyên `raw`.
  - Áp dụng cho cả 4 cột (đặc biệt `name`, `email`, và phòng thủ cả `displayCode`, `statusLabel`).
- **Quote/escape (`formatCsvCell(safeValue: string)`):** thay mọi `"` thành `""` và bọc trong cặp `"..."`.
- **Ghép bảng (`serializeExportCsv(rows: readonly ExportRowDto[])`):**
  - Dòng 1: 4 tiêu đề từ `EXPORT_COLUMNS` qua `formatCsvCell`, nối bằng `,`.
  - Các dòng sau: `[row.displayCode, row.name, row.email, row.statusLabel]` (đã qua `neutralizeFormulaCell`), qua `formatCsvCell`, nối bằng `,`.
  - Ký tự xuống dòng giữa các dòng: `\r\n` (RFC 4180). Không thêm dấu xuống dòng thừa gây hàng rỗng giả.
- **Tạo tệp tải tại trình duyệt:**
  - `new Blob(["\uFEFF", snapshot.csv], { type: "text/csv;charset=utf-8" })` (UTF-8 kèm BOM để mở trực tiếp trên Excel không lỗi dấu tiếng Việt; phần nội dung sau BOM trùng khít từng byte với `snapshot.csv`).
  - Tên tệp gợi ý: `force-${eventCode}-${timestampSafe}.csv` (dẫn xuất từ `snapshotAt`, chỉ ký tự an toàn `[a-z0-9-]`).

### 4. Dữ liệu & truy vấn PostgreSQL (`src/infrastructure/export.ts`)

- **Không thêm migration DB.** Không thêm quyền mới cho `force_app` (dùng quyền `SELECT` đã có trên `events`, `registrations` cùng quyền phiên/membership của US-06).
- **Truy vấn snapshot nhất quán:** chạy trong `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY` (từ pool `force_app`):
  1. Lấy `snapshot_at` (`to_char(now() AT TIME ZONE 'UTC', ...)` hoặc `now()` trả ISO UTC).
  2. Truy vấn duy nhất chỉ 4 cột cần thiết:
     ```sql
     SELECT r.display_code, r.name, r.normalized_email, r.status
     FROM registrations r
     WHERE r.event_id = $1
     ORDER BY r.id ASC
     ```
  3. **Tuyệt đối không** `SELECT *` hoặc chọn `access_secret_hash`.
- **Log cấp export an toàn ở server:**
  ```ts
  console.info(JSON.stringify({
    requestId,
    action: "prepare_export",
    result: "ok",
    eventCode,
    principalId,
    rowCount,
    snapshotAt,
  }));
  ```

### 5. UX bề mặt S07 (`src/ui/ReportExportPanel.tsx` gắn vào S07 của US-10)

- **Năm trạng thái bắt buộc (đối chiếu [screen-specs.md](../../docs/03-ui-ux/screen-specs.md)):**
  - **Loading:** Thông báo `"Đang chuẩn bị bản xem trước CSV…"` (`aria-busy="true"`), vô hiệu hóa nút làm mới và nút tải trong khi đang chờ phản hồi. Dùng `AbortController`, request sequence và mounted guard để bỏ qua phản hồi cũ.
  - **Empty (`rowCount === 0`):** Hiển thị nhãn rõ `"0 bản ghi · Phạm vi: toàn bộ hồ sơ sự kiện (gồm đã hủy) · Tệp tải về chỉ có dòng tiêu đề."`; khung xem trước hiển thị dòng header 4 cột; nút `"Tải tệp CSV"` vẫn hoạt động để tải tệp chỉ tiêu đề (AC-11.3).
  - **Error:**
    - `401`: Xóa ngay snapshot khỏi state UI, chuyển hướng đăng nhập BTC.
    - `403`: Xóa dữ liệu nếu có, hiện `Notice` `"Bạn chưa có quyền thực hiện thao tác này."`.
    - Mạng/timeout (`8s`)/`503`/`429`/lỗi tạo Blob: Giữ preview đang có (khi còn quyền), hiện `Notice` lỗi có ghi rõ dữ liệu đang xem chưa được làm mới (nếu lỗi refresh) và nút thử lại.
  - **Disabled:** Khi `event.permissions` không có `"export"` → không tự gọi `PrepareExport`, hiển thị nút ở trạng thái disabled kèm lý do ngay cạnh nút (`"Tài khoản của bạn chỉ có quyền xem số liệu, chưa có quyền xuất CSV."`). Server vẫn là chốt chặn cuối cùng (AC-11.3).
  - **Active:** Hiển thị:
    - Mốc thời điểm snapshot định dạng `Asia/Ho_Chi_Minh (UTC+07:00)` + số bản ghi (`tabular-nums`) + phạm vi `"Toàn bộ hồ sơ sự kiện (gồm đã hủy) · 4 cột core · UTF-8"`.
    - Bảng `ReportTable` hiển thị `snapshot.rows` (đã qua `neutralizeFormulaCell`) và vùng `<pre tabindex="0" aria-label="Nội dung CSV sẽ tải">` hiển thị nguyên văn `snapshot.csv` để BTC đối chiếu đúng từng dòng/ký tự.
    - Hai nút hành động native `<button>`: `"Tải tệp CSV"` (tải trực tiếp từ `snapshot.csv` hiện tại, không gọi server) và `"Làm mới xem trước"` (gọi `POST /exports` để tạo snapshot mới).
- **Tiếp cận & Responsive:** Không tràn ngang ở `360px` và khung `640px`, wrap mã/email dài, thao tác đủ bằng `Tab`/`Enter`/`Space`, live region ngắn gọn khi snapshot sẵn sàng hoặc lỗi tải (không đọc lại bảng).

## Code Map dự kiến & phân ranh giới lane (CORE-T02)

| Lane | Tệp dự kiến tạo / sửa (chỉ sau khi mở khóa dependency) | Lưu ý ranh giới |
| --- | --- | --- |
| **I — Integration** | `src/contracts/export.ts`, `app/api/btc/events/[eventCode]/exports/route.ts`, ghép vào `app/btc/events/[eventCode]/report/page.tsx` (US-10), `app/globals.css` (nếu cần class bảng/preview), cập nhật `docs/` sau nghiệm thu | Duy nhất lane I sửa `src/contracts/**`, `app/**` và `docs/**` chung |
| **D — Domain/Data** | `src/domain/export.ts`, `src/application/export.ts`, `src/infrastructure/export.ts`, `tests/unit/export.test.ts`, `tests/integration/export.test.ts` | Không import Next/cookie trong domain; không sửa shared contract hoặc migration |
| **U — UI** | `src/ui/ReportExportPanel.tsx` (dùng token [design-system.md](../../docs/03-ui-ux/design-system.md) và DTO đã khóa) | Không gọi DB; không tự đổi DTO |
| **Q — QA/E2E** | `tests/e2e/export.spec.ts` | Chạy tuần tự trên `_test` cùng hồi quy US-01…10 |

## Kế hoạch kiểm chứng (sau khi mở khóa và triển khai)

- **Unit (`tests/unit/export.test.ts`):**
  - 4 cột core, nhãn 3 trạng thái (`registered`/`checked`/`cancelled`), từ chối state lạ.
  - Quote/escape dấu phẩy, ngoặc kép, `\n`/`\r\n`, tiếng Việt Unicode.
  - Vô hiệu hóa công thức `=`, `+`, `-`, `@`, `\t`, `\r` ở đầu chuỗi và sau nhiều dạng khoảng trắng (`" "`, `"\t"`, `"\u00A0"`, `"\uFEFF"`).
  - Chứng minh `rows` preview và `csv` sinh từ cùng hàm chuẩn hóa/serializer; danh sách rỗng chỉ trả dòng tiêu đề.
  - Guard không chấp nhận trường bí mật trong input/output.
- **Integration PostgreSQL/API (`tests/integration/export.test.ts` trên `_test`):**
  - AC-11.1: Có đủ `registered`/`checked`/`cancelled` → trả đủ cả 3 trạng thái, đúng 4 cột, đúng `ORDER BY id ASC`; DB thay đổi sau `PrepareExport` không làm đổi snapshot đã trả; `PrepareExport` lần 2 phản ánh dữ liệu mới.
  - AC-11.2: Hồ sơ DB chứa công thức sau khoảng trắng / dấu phẩy / ngoặc kép → `rows` và `csv` đều đã vô hiệu hóa và escape đồng nhất; kiểm tra không có `access_secret_hash`/`token_hash` trong response và server log không có tên/email/CSV.
  - AC-11.3: Sự kiện 0 hồ sơ → `rowCount: 0`, `csv` chỉ header; không cookie / hết hạn / thu hồi / principal khóa → `401`; BTC chỉ có `read`/`report` không có `export` → `403`; đổi `eventCode` sang event khác hoặc event không tồn tại → cùng `403`; Origin/Host sai → `403`; vượt rate limit → `429` + `Retry-After`; header `Cache-Control: no-store, private`.
- **E2E Playwright (`tests/e2e/export.spec.ts` trên production server + `_test`):**
  - Đăng nhập BTC có quyền `export` → mở S07 → xem preview → thay đổi DB ngầm → bấm `"Tải tệp CSV"` → chặn/kiểm chứng **0** request API mới phát sinh, nội dung tệp tải về (bỏ UTF-8 BOM) khớp từng byte với preview cũ → bấm `"Làm mới xem trước"` → preview và tệp tải mới khớp dữ liệu mới.
  - Danh sách rỗng → UI nêu 0 bản ghi, tải về tệp chỉ có tiêu đề.
  - BTC chỉ có quyền `report` (không `export`) → nút tải bị vô hiệu hóa có lý do, gọi API trực tiếp bị `403`.
  - Lỗi `503`/mạng khi làm mới → giữ preview cũ, có thông báo chưa làm mới và thử lại được; hết phiên `401` → xóa preview khỏi DOM, chuyển về đăng nhập.
  - Bàn phím, focus, reflow `360px` và khung `640px` không tràn ngang.
- **Lệnh kiểm chứng bắt buộc khi bàn giao code:**
  - `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build`, `npm run test:e2e` (DB suites chạy tuần tự trên `_test`), `python3 scripts/check-doc-links.py`, `git diff --check`.

## Spec Change Log

- 09/12/2026: Tạo và khóa spec US-11 core dev dữ liệu giả theo quyết định người dùng (chưa viết code, chờ merge US-06 và US-10 vào `main`; chọn snapshot bất biến 1 lần trong tab không thêm migration DB).
- 12/12/2026: US-06…10 đã merge vào `main` (`908a6bd`). Tách nhánh `feat/us-11-export-dev`, đồng bộ baseline/code map với `authorizeBtcRequest` và `BtcReport.tsx`, giữ nguyên frozen intent và triển khai toàn bộ lát cắt US-11.

## Implementation Notes & Verification (12/12/2026)

- **Đã triển khai trên nhánh `feat/us-11-export-dev` (từ `main` `908a6bd`):**
  - Contract & miền: `src/contracts/export.ts`, `src/domain/export.ts` (`neutralizeFormulaCell`, `formatCsvCell`, `serializeExportCsv`, `buildExportSnapshot`, `exportFilename`, `isExportSnapshot`).
  - Application, Infrastructure & API: `src/application/export.ts`, `src/infrastructure/export.ts` (`REPEATABLE READ READ ONLY`, chỉ chọn 4 cột core, `ORDER BY id ASC`, `exportLimiter`), `app/api/btc/events/[eventCode]/exports/route.ts` (đi qua `authorizeBtcRequest(..., "export", true)`, log an toàn không PII).
  - UI S07: `src/ui/ReportExportPanel.tsx` gắn vào `src/ui/BtcReport.tsx` (hỗ trợ cả trường hợp chỉ có `export` hoặc chỉ có `report`), bổ sung `.btc-export-*` trong `app/globals.css` (giữ hiển thị cột 4 `Trạng thái` ở `<960px` và `<600px`).
  - Kiểm thử đã viết: `tests/unit/export.test.ts` (9 ca), `tests/integration/btc-export.test.ts` (3 nhóm ca AC-11.1…11.3), `tests/e2e/btc-export.spec.ts` (2 nhóm ca AC-11.1…11.3).
- **Kết quả lệnh thật đã chạy trên máy (Node `v22.23.4` / npm `10.9.9`, PostgreSQL 16 `_test` cổng `55433`, `/usr/bin/google-chrome`):**
  - `npm run db:test:setup`: exit `0` (migration 001–007 + seed `force-dev` trên `_test`).
  - `npm run lint`: exit `0` (0 lỗi, 0 cảnh báo).
  - `npm run typecheck`: exit `0`.
  - `npm test`: exit `0` (`7/7` file, `120/120` unit test pass, gồm `9/9` ca mới của US-11).
  - `npm run test:integration`: `7/8` file, `85/86` ca pass; **`tests/integration/btc-export.test.ts` (US-11) pass `3/3`** (`AC-11.1`, `AC-11.2`, `AC-11.3`). 1 ca fail có sẵn trên `main` ở `tests/integration/btc-check-in.test.ts:550` (so `row_to_json(audit_entries)` trước/sau 006 bị thừa 2 cột `reason`, `registration_version` do migration `007_undo_check_in.sql` của US-09 thêm sau).
  - `npm run build`: exit `0` (`next build --webpack`, có route `ƒ /api/btc/events/[eventCode]/exports` và `ƒ /btc/events/[eventCode]/report`).
  - `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome npm run test:e2e`: **`tests/e2e/btc-export.spec.ts` (US-11) pass `2/2`** (đã sửa strict locator `0 bản ghi` và `.btc-export-notice` rồi chạy lại xanh `2/2`). Trên lần chạy full 60 ca trước khi sửa strict locator: `57/60` pass; 2 ca fail ngoài US-11 là `tests/e2e/btc-check-in.spec.ts:123` (có sẵn trên `main` sau US-09) và `tests/e2e/btc-registrations.spec.ts:69` (chạm giới hạn `btcLimiter` 30 lượt/phút khi chạy nối tiếp nhiều file BTC).
  - `python3 scripts/check-doc-links.py`: exit `0` (`32 Markdown files; 139 local file links; 0 broken.`).
  - `git diff --check`: exit `0`.
