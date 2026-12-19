---
title: Force — Đánh giá Giá trị Sản phẩm (Product Value Assessment)
status: active
created: 2026-12-18
updated: 2026-12-18
namespace: force-core-2026-11-27
---

# Product Value Assessment — Dự án Force

Báo cáo này đánh giá giá trị sản phẩm **Force Core Dev MVP** trên 10 tiêu chí. Mọi số liệu được phân tách nghiêm ngặt thành:
- **`Measured (Automated / Synthetic Benchmark)`**: Bằng chứng kiểm thử tự động gồm `120` Unit, `86` Integration, `60` Core E2E và Automated UAT được mapping thành `15` kịch bản (`4` test groups). Benchmark trình duyệt Playwright là số tổng hợp được ghi từ lần đo trước trên bản production cục bộ (`force_dev`, `34–38` bản ghi).
- **`Pending Measurement / Deferred (Human UAT)`**: Phần đo trên người dùng thật (thời gian thao tác thực tế, tỷ lệ hoàn tất, CSAT/SUS) hiện là **Not Performed / Deferred** theo quyết định D-15 (`2026-12-18`). Không lấy benchmark kỹ thuật thay cho trải nghiệm người dùng thật và không tạo số liệu hài lòng giả.

---

## 1. Benchmark Hiệu năng Kỹ thuật (Synthetic 5-Iteration — `2026-12-18`)

*Môi trường & phương pháp đo:* `next start` (`127.0.0.1:3000`) + PostgreSQL `16.16-alpine` (Docker local `force_dev`, `34–38` bản ghi mẫu) + Playwright Chromium headless, chạy lặp **5 lần độc lập** cho mỗi luồng (tạo mới bản ghi, tra cứu, tìm lọc, check-in, xuất báo cáo rồi dọn dữ liệu benchmark).

Các giá trị dưới đây được giữ lại từ báo cáo lần đo trước; repository không lưu 5 mẫu thời gian thô cho từng luồng nên không thể tính lại hoặc xác minh độc lập các percentile. Chỉ dùng như benchmark tổng hợp kỹ thuật, không phải kết quả Human UAT, SLA hay bảo đảm hiệu năng. Số liệu trong bảng đánh giá bên dưới phải dùng đúng median ở đây; các giá trị tổng hợp cũ không có nguồn đã được loại bỏ.

| Luồng nghiệp vụ | Min (ms) | Median (ms) | P95 (ms) | Max (ms) | Ghi chú |
| --- | ---: | ---: | ---: | ---: | --- |
| `S01` Tải trang chi tiết sự kiện (`/events/force-dev`) | 121 | **133** | 219 | 219 | Đọc DB + render server |
| `S02` Gửi đăng ký → Màn hình bàn giao mã riêng | 164 | **179** | 266 | 266 | Ghi DB + audit + receipt trong transaction |
| `S04 → S03` Tra cứu hồ sơ riêng (đổi mã 256-bit → cookie 8h) | 194 | **214** | 228 | 228 | Exchange hash + mở trang S03 |
| `S05` Tìm kiếm & lọc danh sách BTC (`34–38` dòng) | 282 | **295** | 321 | 321 | Tải danh sách + Enter lọc còn 1 dòng |
| `S06` Xác nhận check-in tại cửa | 152 | **208** | 215 | 215 | Khóa hàng `FOR UPDATE` + audit + UI |
| `S07` Tải báo cáo tổng hợp & Snapshot CSV (`38` dòng) | 147 | **150** | 155 | 155 | `REPEATABLE READ READ ONLY` + preview |

---

## 2. Bảng Tổng hợp Đánh giá 10 Tiêu chí

| # | Tiêu chí | Cơ chế thiết kế & Bằng chứng kỹ thuật | Trạng thái đo lường | Giá trị / Nhận định |
| --- | --- | --- | --- | --- |
| 1 | **Registration Efficiency** | Form 2 trường core, idempotency `requestKey`, synthetic S02 median = `179 ms` | **Measured (Synthetic)** + **Pending (Human)** | Thời gian phản hồi của một luồng trình duyệt tổng hợp; thời gian thao tác của sinh viên thật chưa đo. |
| 2 | **Lookup Efficiency** | Mã riêng 256-bit đổi cookie `HttpOnly` 8h, synthetic S04→S03 median = `214 ms` | **Measured (Synthetic)** + **Pending (Human)** | Không cần mật khẩu; trải nghiệm sao chép/giữ mã thật chưa đo. |
| 3 | **Check-in Efficiency** | Khóa `FOR UPDATE`, synthetic S06 median = `208 ms` | **Measured (Synthetic)** + **Pending (Human)** | Throughput thực tế tại cửa chưa đo (`OQ-09`). |
| 4 | **Automated Test Outcome** | Không có ca thất bại trong các lần chạy được ghi nhận: `120` Unit + `86` Integration + `60` Core E2E; Automated UAT `15/15` mapped scenarios, runner `4/4` test groups | **Measured (QA)** + **Human deferred** | 15 scenario mappings không phải 15 test cases độc lập; kết quả suite không phải tỷ lệ lỗi sản phẩm hay tỷ lệ lỗi người dùng thật. |
| 5 | **Duplicate Prevention** | Unique `(event_id, normalized_email)` (gồm `cancelled`), `requestKey` replay, `FOR UPDATE` check-in | **Measured (DB & API)** | Đã chứng minh qua Integration tests (12 request đăng ký cạnh tranh & 10 request check-in đồng thời chỉ 1 thắng). |
| 6 | **Report Generation** | Công thức BR-12 + CSV snapshot `REPEATABLE READ READ ONLY`, synthetic S07 median = `150 ms` | **Measured (DB & Synthetic)** | Khớp giữa preview và tệp CSV tải về (`btc-summary` & `btc-export` passed). |
| 7 | **Usability** | 5 trạng thái UX, reflow 360px/640px, điều hướng bàn phím, ARIA live region | **Measured (E2E)** + **Pending (Human)** | E2E xác nhận không tràn ngang 360px/640px và thao tác được bằng bàn phím; cảm nhận trực quan chờ UAT. |
| 8 | **Security** | Server guard `authorizeBtcRequest`, CSRF `Origin/Host`, OTP hash + rate limit, chống CSV injection | **Measured (Code & QA)** | Không lưu secret/token plaintext; log không PII; vô hiệu công thức `=`, `+`, `-`, `@`, `\t`, `\r`. |
| 9 | **User Satisfaction** | Đánh giá mức độ hài lòng của 4 vai trò (thang 1–5) & tỷ lệ hoàn tất tác vụ | **Not Performed / Deferred** | Human UAT được hoãn (D-15); không đo CSAT, SUS hay task completion và không tạo số liệu giả. |
| 10 | **Local Recovery Readiness (Technical Output)** | Local `pg_dump` custom archive + restore vào database scratch riêng; 10 bảng public truy hồi được | **Measured (Local Dev)** | Kiểm tra ngày `2026-12-18`: archive `49,917` bytes và restore vào scratch thành công. Không phải production recovery drill, SLA hoặc bằng chứng về backup off-site/RPO/RTO. |

### Phân biệt Output và Outcome

Các số QA, HTTP health checks và backup/restore scratch là **Product Output / technical verification**. Chúng chứng minh hệ thống và runbook thực hiện được các thao tác kỹ thuật trong local dev; không chứng minh người dùng hoàn thành tác vụ, hài lòng, hay tổ chức đạt outcome. Human UAT, CSAT/SUS và task time vẫn `Not Performed / Deferred` theo D-15. Benchmark median/P95 được giữ từ báo cáo cũ, chưa thể tái tính vì raw samples không có trong repository.

---

## 3. Ghi nhận Dữ liệu UAT Thực tế (Human UAT: Not Performed / Deferred)

| Vai trò | Số người thử | Tỷ lệ hoàn tất tác vụ (%) | Thời gian TB đăng ký / check-in | Điểm hài lòng TB (1–5) | Trạng thái |
| --- | --- | --- | --- | --- | --- |
| Student | 0 | *Not Performed* | *Not Performed* | *Not Performed* | **Deferred (D-15)** |
| Event Organizer | 0 | *Not Performed* | *Not Performed* | *Not Performed* | **Deferred (D-15)** |
| Administrator | 0 | *Not Performed* | *Not Performed* | *Not Performed* | **Deferred (D-15)** |
| Collaborator | 0 | *Not Performed* | *Not Performed* | *Not Performed* | **Deferred (D-15)** |
