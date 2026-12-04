---
title: Force — Ranh giới module
status: active
approval: pending
updated: 2026-12-02
tags: [force, architecture]
---

# Ranh giới module

Kế thừa [[docs/02-architecture/tech-stack-and-adr|AD-1]]; các thư mục dưới đây đã được bootstrap cho US-01/02 theo D-07. Một ứng dụng phân lớp, một DB; không tách dịch vụ theo epic. Các module/quyền cho story khác chỉ tạo khi story đó được chọn.

| Vùng dự kiến | Sở hữu | Không được làm |
| --- | --- | --- |
| `app/` | Trang, route/HTTP handler; parse input và chuyển tới use case | Tự định nghĩa state, quyền hoặc ghi DB trực tiếp |
| `src/ui/` | Vị trí component được đề xuất khi tách lane UI; dùng token và DTO đã khóa | Tự đổi contract chung, truy cập DB hoặc coi fixture như dữ liệu server |
| `src/contracts/` | DTO, enum, lỗi và serialization dùng chung | Lộ secret/hash qua projection công khai |
| `src/domain/` | Chuẩn hóa, BR, chuyển trạng thái Registration | Import framework, cookie, DB hoặc sửa số đếm UI |
| `src/application/` | Use case, kiểm tra quyền, transaction boundary, cổng repository/auth | Tin principal/role client hoặc để mỗi transport có rule riêng |
| `src/infrastructure/` | DB/repository, transaction, auth adapter; thực thi cổng application | Tạo quy tắc cạnh tranh với domain hoặc dùng DB admin cho query thường |
| `tests/` | Rule, integration DB/cạnh tranh, API quyền, luồng UI | Gọi mô phỏng một tab là bằng chứng DB/API thật |

Chiều gọi: UI/transport → application → domain và cổng. Infrastructure thực thi cổng; application không phụ thuộc implementation DB/auth. Contracts không kéo framework/DB vào domain. Code chi tiết được chốt tại bootstrap; chưa chọn ORM hoặc state library.

## Ownership nghiệp vụ

- **Event:** dữ liệu công khai và cấu hình nhận đăng ký; US-01. Chưa có quản trị/tạo sự kiện.
- **Registration:** nơi duy nhất giữ danh tính trong sự kiện, state/version và mọi chuyển trạng thái; US-02…05/08/09. Attendance thao tác cùng Registration qua use case, không có danh sách hoặc trạng thái độc lập.
- **Identity/EventMembership/OwnerAccess:** principal tin cậy, scope một sự kiện hoặc một hồ sơ, quyền read/check_in/undo_check_in/report/export; US-03/04/06. OwnerAccess đã có exchange/query/logout và bảng phiên tối thiểu cho US-03/04 dev theo D-08; BtcAccess (principal/membership/phiên, guard `authorizeBtcRequest`) cho US-06 dev theo D-09, auth BTC thật vẫn chờ OQ-02/07.
- **Reporting:** chỉ đọc Registration; tính tổng hợp và tạo snapshot export; US-10/11. Không mutation để sửa số báo cáo.
- **Audit/CommandReceipt:** cùng transaction với mutation đầu tiên từ US-02; không là dịch vụ/queue riêng. Scope, fingerprint và replay tại [[docs/02-architecture/data-and-api-contracts|Data/API]].

Tạo entity/module khi story cần: Event ở US-01; Registration/receipt/audit ở US-02; owner_sessions ở US-03/04; membership ở US-06. Mỗi story là lát cắt chạy xuyên UI/use case/lưu trữ/kiểm tra. Hợp đồng dùng chung phải được chốt trước khi tách người làm; một người tích hợp sở hữu thay đổi `app/`, contracts, dependency và migration chung trong mỗi đợt.
