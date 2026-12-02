---
title: Force — Bảo mật và Definition of Done
status: active
updated: 2026-12-02
tags: [force, security, quality]
---

# Bảo mật và điều kiện hoàn thành

Quy tắc dưới đây giữ yêu cầu core đề xuất từ NFR/AD; chưa là chứng nhận ứng dụng. [[docs/02-architecture/data-and-api-contracts|Data/API]] sở hữu quyền/receipt; [[docs/05-execution/decision-log|OQ]] sở hữu các chính sách chưa chốt.

## Quyền, đầu vào và dữ liệu

- BTC có principal tin cậy từ auth adapter và membership sự kiện. Kiểm quyền ở **server trước mỗi đọc/ghi/preview/export/replay**, không chỉ route guard/ẩn nút. Thay event ID/sai quyền read/check_in/undo/report/export phải bị chặn. Đổi principal không tự chạy mutation cũ.
- Owner chỉ một hồ sơ; email/MSSV/mã tuần tự/ID/requestKey không tự là quyền. Secret/cookie theo AD-5 đã chốt cho dev US-03/04 ở D-08, policy pilot vẫn mở; không fallback mở hồ sơ cũ khi duplicate. Giới hạn dò/tần suất, response không tiết lộ chủ thể cho người chưa có quyền.
- Validate kiểu/độ dài/chuẩn hóa ở server; UI hỗ trợ sửa lỗi. Render input dưới dạng text/escape theo ngữ cảnh; CSV neutralize công thức và escape đúng; không lấy “lọc ký tự lạ” thay kiểm tra quyền/output escaping. Mutation không GET, chống CSRF theo cookie session, HTTPS và cookie HttpOnly/Secure.
- Không secret/hash/token trong URL, log, CSV, public cache hoặc JS bundle; hồ sơ/report không cache công khai. Env/credential không vào Git; dùng môi trường và DB riêng cho dev/test/pilot, quyền DB tối thiểu, TLS/pool theo khả năng hạ tầng.
- Tên/email là trường core đề xuất; MSSV/điện thoại/email trường phải có mục đích/quyết định trước thu. Dữ liệu thật chỉ lưu/xuất theo mục đích, người nhận, quyền, thời hạn lưu/xóa đã chốt. Câu tự do có thể nhận diện dù form ẩn danh; rà/ẩn danh trước chia sẻ. Fixture không mang dữ liệu cá nhân thật.
- Audit và receipt cùng commit với hồ sơ; không xóa dấu vết để sửa nhầm. Log requestId/action/result và actor/event ID cần thiết, che PII; lỗi response không stack. Snapshot export không secret, cấp quyền/log ở server; preview/tệp theo cùng phạm vi.

## DoD một story

- [ ] Scope/story/dependency, BR/AD được chấp nhận và UX của surface đã rõ; OQ ảnh hưởng đã đóng hoặc giới hạn fixture được ghi bằng quyết định thật.
- [ ] Hành vi chạy xuyên các tầng cần thiết; từng AC có bằng chứng hoặc được báo rõ chưa đạt, không dùng ảnh/mockup thay kiểm thử.
- [ ] Validation/lỗi/empty/loading/disabled/active, giữ dữ liệu và timeout/retry phù hợp; không thông báo thành công sớm hoặc tự queue offline.
- [ ] Bất biến state/unique/version/receipt/audit và kiểm tra cạnh tranh qua DB/API thật khi story có mutation.
- [ ] API trực tiếp sai owner/event/phiên/quyền bị chặn; không PII/secret trong DTO/lỗi/log/CSV; CSRF/rate limit theo phạm vi.
- [ ] Token, nhãn ba trạng thái, bàn phím/focus/dialog,360px/zoom200% đạt kiểm tra của surface; DX liên quan được xử lý hoặc ghi rõ còn chưa nghiệm thu.
- [ ] Lệnh kiểm tra phù hợp từ manifest thực đã chạy, có kết quả; không bịa test/build chưa tồn tại. Tài liệu/path qua link checker và diff check.
- [ ] Contract/task/decision log cập nhật tại đúng nơi sở hữu; ghi phần chưa đạt/rủi ro; review/merge theo quy trình nhóm trước Done.

## Trước pilot dữ liệu thật

Đóng các OQ tác động: client/người duyệt; stack/auth/định danh; nhận đăng ký/hủy/khôi phục quyền; quyền check-in/undo; mẫu báo cáo/mục đích/người nhận/retention; quy mô/mạng/ngưỡng; người vận hành/hosting/chi phí/backup. Không gọi “đủ tài liệu” là đã được phép pilot.

Chạy migration ở môi trường thử, sao lưu và diễn tập restore; ghi người phụ trách, rollback/roll-forward và giới hạn mất dữ liệu được thống nhất. Health check không lộ cấu hình. Mục tiêu hiệu năng/SLA/RPO/RTO chưa có số được duyệt; không tự áp mức từ template hoặc khảo sát hồi tưởng.
