# Báo cáo rà soát Non-goals, luồng Core & TV03 (đối chiếu origin/main @ bbf7fbf)

> Lưu ý: Báo cáo đối chiếu trên `origin/main` (`bbf7fbf`), không sửa logic nghiệp vụ hay mở rộng scope ngoài Core.

## 1. Tóm tắt luồng hoạt động (5 câu)
1. **Đăng ký (`US-01 → US-04`):** Sinh viên vào `/events/[eventCode]/register`, nhập Họ tên + Email để tạo bản ghi trong PostgreSQL và nhận mã truy cập riêng (lưu tạm `sessionStorage` dạng `force:handoff:*` trước khi xác nhận đã lưu mã).
2. **Tra cứu & Hủy (`US-03 → US-05`):** Sinh viên vào `/events/[eventCode]/lookup` (hoặc `/registration`) nhập mã truy cập riêng để đổi cookie phiên `HttpOnly` (8 giờ) và hủy đăng ký một lần (chống bấm đúp qua `requestKey` trong `sessionStorage`).
3. **Đăng nhập OTP BTC (`US-06`, `D-12`):** BTC vào `/btc/login` nhận OTP 6 số (10 phút, tối đa 5 lần sai) qua Mailpit (dev) hoặc file (E2E), vào `/btc` gồm 4 tab (*Tổng quan, Người đăng ký, Ban tổ chức, Báo cáo*).
4. **Check-in & Hoàn tác (`US-07 → US-09`):** Tại tab *Người đăng ký*, BTC tìm/lọc, xác nhận check-in 1 lần hoặc hoàn tác check-in (bắt buộc nhập lý do 1–300 ký tự, giữ dấu vết audit).
5. **Tổng hợp & Xuất CSV (`US-10`, `US-11`):** Tại `/btc/events/[eventCode]/report`, xem 5 chỉ số theo snapshot và tải CSV 4 cột (chống CSV formula injection).

## 2. Rà soát Non-goals trên `origin/main`
- **MSSV / Email trường:** Chỉ ghi chú UI (`src/ui/RegistrationForm.tsx`, `src/ui/OwnerAccessForm.tsx`); không có cột DB/API.
- **Waitlist / Chờ duyệt / Sức chứa:** Chỉ ghi chú/prototype cũ (`docs/01-product/overview.md`, `DEF-04`).
- **QR / Camera thật:** Chỉ ghi chú (`OPP-05`, `overview.md`).
- **Thanh toán / Bán vé:** Chỉ ghi chú (`overview.md`).
- **Offline sync / Queue phân tán:** Chỉ ghi chú (`sessionStorage` chỉ dùng đối soát pending command).
- **Realtime:** Chỉ ghi chú.
- **AI / Nhận diện khuôn mặt:** Chỉ ghi chú ở product scope (`tools/` và `.agents/` là bộ AI Skills Kit cho dev/QA).
- **Đa sự kiện (Multi-event):** Đã cài cho BTC Admin (`app/btc/events/new/page.tsx`, `src/ui/BtcCreateEvent.tsx`, `D-14`); trang `/` công khai vẫn redirect về `EVENT_PUBLIC_CODE`.
- **Email thật (Production SMTP):** Stub / Dev-only (`src/infrastructure/mailer.ts`, Mailpit).

## 3. Đối chiếu phần của TV03 (`Huỳnh Thanh Thuận` / `@phonEIT`)
- Tài liệu Tuần 1–3 gốc đã đóng gói vào `docs/_archive/drafts-and-superseded/vault-before-2026-12-01.tar.gz`.
- Khôi phục phiên sau reload trên `origin/main` đã nằm ở ứng dụng Next.js (`sessionStorage` tại `src/ui/RegistrationForm.tsx`, `OwnerHandoff.tsx`, `OwnRegistration.tsx`, `BtcEvent.tsx`), không còn nằm ở prototype tĩnh của nhánh cũ `feat/tv03-huynh-thanh-thuan` (`PR #43`).

## 4. Checklist Issue #70
- **Local Docker Demo:** Đã có `compose.yaml`, `.env.example`, scripts migrate/seed/demo/btc-admin; còn thiếu rubric chính thức của Giảng viên để xác nhận phạm vi.
- **Public Staging (nếu bắt buộc):** Thiếu `Dockerfile` cho Next.js, route `/api/health`, bỏ khóa `--hostname 127.0.0.1` + `APP_ORIGIN` HTTPS, SMTP TLS/Auth, và tách secret trên nền tảng deploy.
