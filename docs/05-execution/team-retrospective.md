---
title: Force — Tổng kết Nhóm (Team Retrospective)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Team Retrospective — Dự án Force

Báo cáo này tổng hợp các sự kiện thực tế có bằng chứng từ lịch sử Git (`#44`, `#57`–`#64`) và tài liệu dự án. Phần ý kiến cá nhân của các thành viên được đánh dấu **`Pending Team Input`** để nhóm bổ sung trực tiếp.

---

## 1. What Went Well (Điểm làm tốt — có bằng chứng)

- **Triển khai tuần tự theo giá trị (E-01 → E-02 → E-03):** Hoàn thành trọn vẹn 11 User Stories (`US-01` đến `US-11`) qua các PR tách bạch (`#44`, `#57`–`#64`) mà không phải bootstrap lại kiến trúc.
- **Kỷ luật kiến trúc & bảo mật:** Phân tách rõ `contracts` → `domain` → `application` → `infrastructure` → `ui`; tách quyền DB `force_admin` / `force_app`; xử lý tốt race condition (`FOR UPDATE`, `REPEATABLE READ`), idempotency (`requestKey`) và chống CSV formula injection.
- **Độ phủ kiểm thử tự động tốt:** Xây dựng được 7 unit suites (120 tests), 8 DB integration suites và 7 Playwright E2E suites.

## 2. What Went Wrong (Điểm gặp vướng mắc — có bằng chứng)

- **Tài liệu bị trễ nhịp so với mã nguồn (`DEF-01`):** Khi các PR `#59`–`#64` merge liên tiếp (09/12–12/12), `README.md`, `current-sprint-or-phase.md` và `tasks-checklist.md` không được cập nhật đồng thời.
- **Phụ thuộc môi trường kiểm thử cục bộ (`DEF-02`, `DEF-03`):** Việc chạy Integration/E2E đòi hỏi Docker (`db-test` cổng `55433`) và Python cho `check-doc-links.py`; trên máy Windows thiếu Docker daemon đang chạy hoặc thiếu Python, bước xác minh cuối bị chặn một phần.
- **PR cũ còn tồn đọng:** PR #43 (`feat/tv03-huynh-thanh-thuan`, từ 27/11) vẫn đang mở sau khi kho đã tái cấu trúc ngày 01/12.

## 3. What Could Be Improved & Lessons Learned

- **Đồng bộ tài liệu ngay trong PR (Definition of Done):** Mỗi PR hoàn tất story cần cập nhật ngay trạng thái tại `current-sprint-or-phase.md` và `acceptance-criteria.md`.
- **Chuẩn hóa CI/CD tự động trên GitHub Actions:** Đưa `lint`, `typecheck`, `unit`, `integration` (với service Postgres) và `link-check` lên CI để không phụ thuộc cấu hình máy cá nhân.
- **Tách rõ phạm vi Dev (dữ liệu giả) và Pilot (dữ liệu thật):** Giữ kỷ luật không tự ý đóng `OQ-01…10` giúp tránh rủi ro pháp lý và vận hành.

## 4. Action Items

| # | Hành động đề xuất | Chủ sở hữu | Trạng thái |
| --- | --- | --- | --- |
| AI-1 | Khởi động Docker Desktop và chạy lại toàn bộ `test:integration` + `test:e2e` trên `main` (`c8be2ce`) | Nhóm kỹ thuật | **Open (Blocked on Docker)** |
| AI-2 | Bổ sung ảnh chụp màn hình thực tế vào `product-usage-guide.md` và slide thuyết trình | Nhóm kỹ thuật / UI | **Pending** |
| AI-3 | Tổ chức phiên UAT cho 4 vai trò và điền `uat-results.md` | Nhóm + Người thử | **Pending UAT** |
| AI-4 | Rà soát & xử lý PR #43, thống nhất version chính thức và đóng Issues #65, #66 | Nhóm / Lead | **Needs Human Approval** |

---

## 5. Ý kiến Thành viên (Team Member Reflections)

- **Trưởng nhóm / Thành viên các lane:** **`Pending Team Input`** — *(Chưa thu thập phát biểu cá nhân của từng thành viên; không tự tạo trích dẫn.)*

