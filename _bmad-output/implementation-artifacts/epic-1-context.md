# Epic 1 Context: Sinh viên đăng ký và biết trạng thái của mình

<!-- Cache cho Build, rút từ docs/ đang active; không là nguồn chuẩn thứ hai. -->

## Goal

Sinh viên đọc thông tin một sự kiện cấu hình trước, đăng ký đúng một hồ sơ, biết trạng thái và tìm lại/hủy theo quyền riêng. Chỉ triển khai môi trường dev với dữ liệu giả. Người dùng đã chọn Next.js + TypeScript + PostgreSQL ngày 01/12/2026; chưa xác nhận nghiệp vụ VSC hoặc cho phép pilot. Planning artifacts cũ đã lưu archive; nguồn chuẩn là docs/01-product, docs/02-architecture và docs/03-ui-ux. Không đọc lại archive để chốt scope.

## Stories

- Story 1.1 / US-01: Xem thông tin sự kiện.
- Story 1.2 / US-02: Gửi đúng một đăng ký hợp lệ.
- Story 1.3 / US-03: Biết kết quả và giữ quyền riêng.
- Story 1.4 / US-04: Tìm lại hồ sơ của mình.
- Story 1.5 / US-05: Hủy khi không thể tham gia.

## Requirements & Constraints

Core đề xuất một sự kiện miễn phí, web responsive tiếng Việt; không catalogue/tạo nhiều sự kiện. Thông tin lịch có múi giờ và nhận đăng ký từ cấu hình server, không suy từ ngày fixture hay số chỗ demo. Không có sự kiện phải thông báo thật, không fallback dựng event khác. Đăng ký chỉ tên/email; server chuẩn hóa/validate; trùng mỗi event/email gồm hồ sơ hủy. Registered khác checked và cancelled. Không waitlist, duyệt, đôn chỗ, MSSV, QR, camera, email thật, tài khoản sinh viên, payment hoặc offline queue.

Thất bại giữ ngữ cảnh, không báo thành công sớm. Timeout sau gửi là chưa biết kết quả, phải đối soát cùng key. Thao tác chủ hồ sơ không công khai dữ liệu người khác; chỉ biết email/MSSV/mã không đủ quyền. Chưa chốt chính sách nghiệp vụ thật thì giữ fixture và ghi câu hỏi mở, không suy chấp thuận từ việc tạo code.

## Technical Decisions

Next.js App Router và TypeScript cho UI/server, PostgreSQL cho dữ liệu; starter/runtime/dependency pin bằng lockfile sau kiểm nguồn chính thức. Một ứng dụng phân lớp: transport gọi application, domain sở hữu policy/state, infrastructure thực thi cổng DB/auth; UI không ghi DB. Event ở story đầu, Registration/receipt/audit từ story tiếp theo, không tạo toàn bộ schema trước khi dùng.

Create và mutation có requestKey/fingerprint; quyền hiện tại → receipt → version/state → mutation. Hồ sơ/audit/receipt nguyên tử; DB unique và kiểm expectedVersion chống race. Replay cùng lượt không ghi lại, key cũ khác payload conflict. Owner candidate secret mật mã256bit tạo trước submit, DB chỉ hash; exchange lấy phiên cookie HttpOnly/Secure giới hạn một hồ sơ, không secret trong URL/log/CSV/cache công khai. Auth BTC/hosting/retention còn cần quyết định ở story liên quan.

DTO camelCase, ID chuỗi, timestamps UTC/ISO8601, UI giờ Việt Nam. Query không mutation. Lỗi code/requestId/fieldErrors an toàn; mọi đọc/ghi riêng kiểm quyền server. Dev/test/pilot tách credential và fixture, migration versioned; không dùng database admin cho query app.

## UX & Interaction Patterns

Campus Friendly + Bento Grid, Blue/Orange/White đã chọn. Primary #245CE7, hover/focus #1743B5, ink #182B3A, background #F5F8FF, surface trắng, accent #FFF0E2/#F97316. Font hệ thống Segoe UI/Arial, body16/1.6, label14/1.4, radius6/12/20, spacing4/8/12/16/24/32/48/64. Main max1200, mobile gutter20/desktop32, stack720/sidebar960, control min44. Giữ style hiện hành, không tra library để thiết kế lại.

S01 bento hai cột desktop, form/status/lookup một cột giữ ngữ cảnh event. Cần loading/empty/error/disabled/active thực cho network; không loading giả của fixture. Keyboard/focus nhìn thấy, h1 khi route đổi, ErrorSummary dẫn tới trường, dialog Escape không ghi và trả focus; không tràn360px/zoom200%, wrap email/mã. StatusBadge nhãn ba state, không biểu đạt chỉ màu. Có helper phục hồi khi đóng/không tìm thấy.

HTML cũ có DX-01…08: bắt MSSV; capacity/waitlist; lookup công khai; duplicate lộ hồ sơ; CSV7cột; pseudoQR; timestamp local; switch role/RAM. Chỉ kế thừa hình thức sau đối chiếu, không sao chép logic lệch core.

## Cross-Story Dependencies

US-01→02→03→04→05. US-06 của E-02 cần US-02; US-10 của E-03 cần US-08. Mỗi story ghi các BR/AD/AC và OQ tác động; core dev không là pilot. Đã được phép nhánh feat/force-core-dev, giữ thay đổi .obsidian/appearance.json và graph.json ngoài scope. OQ-02 stack được người dùng chọn; provider/auth/hosting và các OQ-03…10 chưa mặc nhiên đóng.
