---
title: Force — Kết quả Review kỹ thuật PR #64 (US-11 CSV Export) & Sản phẩm cuối
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Review PR #64 (`feat/us-11-export-dev`) & Kiểm chứng Sản phẩm US-01…US-11

> [!NOTE]
> **Mốc lịch sử:** Đây là biên bản review mẫu của nhánh Core Dev (`main` `c8be2ce`, hiện lưu ở nhánh `outdatev1`) cho hạng mục **Pull Requests & Code Review Records** (Week 3). Trên nhánh `main` hiện hành (`59046ec`), logic xuất CSV và RBAC đã được mở rộng tiếp theo `D-18…D-24`.

## 1. Thông tin PR #64

- **PR:** `#64` — `Feat/us 11 export dev` (`doanvanchi3n/Force`)
- **Trạng thái GitHub:** `MERGED` vào `main` tại commit `c8be2ce` (2026-12-12)
- **Phạm vi thay đổi:** 12 tệp (`+1626 / -13` dòng), gồm spec US-11, contracts, domain, application, infrastructure, API route, UI (`BtcReport.tsx`, `ReportExportPanel.tsx`), CSS và 3 tầng kiểm thử (unit, integration, E2E).

## 2. Kết quả Review chi tiết

### 2.1. Bảo mật & Phân quyền (Security & Authorization)
- **Đạt:** Endpoint `POST /api/btc/events/[eventCode]/exports` gọi `authorizeBtcRequest(request, eventCode, "export", true)` trước mọi thao tác đọc DB:
  - Kiểm tra `Origin`/`Host` chống CSRF.
  - Xác thực cookie phiên `force_btc`, trạng thái tài khoản hoạt động, membership đúng `eventCode` và quyền `"export"`.
- **Đạt:** Rate limiting qua `exportLimiter` (`fixedWindowLimiter(30)` — 30 lượt/phút), trả `429` kèm `Retry-After`.
- **Đạt:** `PostgresExportSnapshotStore.readSnapshot` chỉ truy vấn 4 cột core (`display_code`, `name`, `normalized_email`, `status`), **không** truy vấn `secret_hash` hay `token_hash`.
- **Đạt:** Log `console.info` chỉ ghi `requestId`, `action`, `result`, `eventCode`, `principalId`, `rowCount`, `snapshotAt`; không lộ PII hoặc nội dung CSV.

### 2.2. Tính nhất quán dữ liệu & Snapshot (Data Consistency)
- **Đạt:** `PostgresExportSnapshotStore.readSnapshot` chạy trong `BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY`, lấy `now() AS snapshot_at` và toàn bộ bản ghi của sự kiện (gồm `cancelled`, sắp xếp `ORDER BY r.id ASC`) trong cùng một snapshot bất biến.
- **Đạt:** `buildExportSnapshot` sinh đồng thời `rows` (hiển thị preview) và `csv` (nội dung tải về) từ cùng một mảng `ExportRowDto[]`, đảm bảo 100% khớp giữa bản xem trước và tệp tải về.
- **Đạt:** Client (`ReportExportPanel.tsx`) tạo `Blob(["\uFEFF", snapshot.csv], { type: "text/csv;charset=utf-8" })` trực tiếp từ `snapshot` đang giữ trong bộ nhớ, không gọi lại API lần hai khi bấm "Tải tệp CSV".

### 2.3. Chuẩn hóa & Bảo vệ CSV (CSV Serialization & Formula Neutralization)
- **Đạt:** `neutralizeFormulaCell` trong `src/domain/export.ts` kiểm tra ký tự đầu chuỗi và ký tự đầu tiên sau khoảng trắng Unicode (`\p{White_Space}` + `\uFEFF`) đối với `=`, `+`, `-`, `@`, `\t`, `\r`, chèn tiền tố `'` cho cả preview và CSV.
- **Đạt:** `formatCsvCell` thoát dấu ngoặc kép (`"` → `""`) và bọc `"..."` theo RFC 4180; phân cách dòng `\r\n`; danh sách rỗng vẫn xuất dòng tiêu đề 4 cột.
- **Đạt:** `mapExportStatusLabel` từ chối trạng thái ngoài `registered | checked | cancelled` (chống `waitlist` của DX-05).

### 2.4. Kiểm chứng Unit & Build trên `main` (`c8be2ce`)
- `npm run lint`: **Passed**
- `npm run typecheck`: **Passed**
- `npm test` (`tests/unit/export.test.ts` + 6 suite còn lại): **Passed (120/120 unit tests, trong đó 9/9 ca của US-11)**
- `npm run build`: **Passed**

## 3. Tổng hợp Trạng thái US-01 → US-11 trên `main`

| Story | Tên chức năng | Mã nguồn & Routes | Unit Test | Integration & E2E trên máy hiện tại |
| --- | --- | --- | --- | --- |
| US-01 | View Event | `/events/[eventCode]` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-02 | Registration | `/events/[eventCode]/register`, `POST /registrations` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-03 | Registration Result | `/events/[eventCode]/registration` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-04 | Private Lookup | `/events/[eventCode]/lookup`, `owner-access` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-05 | Cancel Registration | `POST /registration/cancel` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-06 | BTC Authentication | `/btc/login`, `/btc`, `/btc/users`, `/btc/events/new` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-07 | Search and Filter | `/btc/events/[eventCode]/registrations` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-08 | Check-in | `POST /api/btc/events/[eventCode]/check-in` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-09 | Undo Check-in | `POST /api/btc/events/[eventCode]/undo-check-in` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-10 | Summary & Reporting | `/btc/events/[eventCode]/report`, `GET /summary` | Passed | Chờ Docker/PostgreSQL `_test` |
| US-11 | CSV Export | `ReportExportPanel.tsx`, `POST /exports` | Passed (9/9) | Chờ Docker/PostgreSQL `_test` |

## 4. Kết luận Review & Đề xuất tích hợp
- PR #64 đã được merge vào `main` (`c8be2ce`), đáp ứng đầy đủ yêu cầu bảo mật, snapshot bất biến và chống CSV injection theo BR-13/AC-11.
- Không phát hiện lỗi nghiêm trọng (Critical/High) trong mã nguồn PR #64.
- **Điều kiện còn lại trước chốt bàn giao:** Cần khởi động Docker (`db-test`) trên máy kiểm thử để chạy lại đầy đủ `npm run test:integration` và `npm run test:e2e` cho toàn bộ US-01…US-11 trên bản `main` hiện hành.

