---
title: Force — Sản phẩm và phạm vi
status: active
approval: pending
updated: 2026-12-01
tags: [force, product]
---

# Sản phẩm và phạm vi

## Bài toán và người dùng

Nhóm Force gồm 10 thành viên, chọn đề tài website đăng ký và quản lý tham dự sự kiện CLB sinh viên từ tuần 2. CLB Kỹ năng VKU (VSC) là **client tiềm năng**, chưa xác nhận hợp tác hoặc người duyệt nghiệp vụ. Kho hiện có Knowledge Vault, prototype HTML và core dev US-01/02 trên Next.js/TypeScript/PostgreSQL theo D-05…07, kèm manifest, lockfile, migration và kiểm thử. Core dev dùng dữ liệu hư cấu; chưa mở pilot hoặc hoàn thành các story còn lại.

Giả thuyết giá trị: BTC đối chiếu đăng ký, hủy và tham dự trên cùng một hồ sơ; sinh viên biết kết quả đăng ký và tìm lại trạng thái riêng. Chưa có baseline để hứa giảm thời gian hoặc no-show. [[docs/01-product/evidence-and-traceability|Bằng chứng]] giữ mẫu khảo sát, giới hạn và các cách diễn giải không được kế thừa.

- **Persona A:** người vận hành đăng ký/tham dự. Công việc ứng viên: giữ danh sách đúng, tìm người, xử lý ghi nhầm, tổng hợp. Vai trò và quyền tại VSC chờ xác nhận.
- **Persona B:** sinh viên đăng ký/tham gia. Công việc ứng viên: đọc thông tin, gửi đăng ký, tìm lại kết quả và báo hủy. Đăng ký không đồng nghĩa đã đến sự kiện.
- Ban chủ nhiệm/BTC/người trực cửa/người nhận báo cáo là các bên cần xác minh riêng. Nhóm Force quản lý công việc nội bộ; trưởng nhóm không tự trở thành người duyệt nghiệp vụ của client.

## Core đề xuất cho vòng triển khai đầu

Một sự kiện miễn phí được cấu hình trước; web responsive tiếng Việt. Ba trạng thái `registered` (Đã đăng ký/chờ check-in), `checked` (Đã tham dự), `cancelled` (Đã hủy). Mã đối chiếu công khai khác quyền truy cập hồ sơ.

| Yêu cầu | Khả năng và giới hạn | Story |
| --- | --- | --- |
| FR-01 | Đọc tên/mô tả/lịch có múi giờ/địa điểm/tình trạng nhận đăng ký; server chặn khi đóng | US-01 |
| FR-02 | Gửi tên/email hợp lệ; lỗi giữ dữ liệu; chỉ thành công sau ghi nhận | US-02 |
| FR-03 | Một hồ sơ mỗi sự kiện/email chuẩn hóa, gồm đã hủy; retry cùng lượt an toàn; không lộ hồ sơ cũ | US-02 |
| FR-04 | Biên nhận có mã và trạng thái hiện tại; không nhầm đăng ký với tham dự/email đã gửi | US-03 |
| FR-05 | Người có quyền chỉ tìm lại hồ sơ thuộc quyền mình; không có danh sách công khai | US-04 |
| FR-06 | Chủ hồ sơ xác nhận hủy registered; không xóa hồ sơ/lịch sử | US-05 |
| FR-07 | Xác thực BTC và quyền theo sự kiện tại server cho mọi đọc/ghi/xuất | US-06; áp dụng US-07…11 |
| FR-08 | BTC tìm tên/email/mã, lọc ba trạng thái; chọn người chỉ mở chi tiết | US-07 |
| FR-09 | BTC đối chiếu rồi xác nhận tham dự đúng một lần, an toàn khi hai máy cạnh tranh | US-08 |
| FR-10 | Quyền hoàn tác riêng, có lý do và audit người/thời điểm/trước/sau | US-09 |
| FR-11 | Tổng hợp đúng định nghĩa và cùng snapshot; không gọi tỷ lệ hiện tại là no-show | US-10 |
| FR-12 | Preview và CSV cùng phạm vi/snapshot; bốn cột core, gồm đã hủy; quyền export riêng | US-11 |

Định nghĩa đầy đủ, BR và AC tại [[docs/01-product/acceptance-criteria|Story và nghiệm thu]]. [[docs/05-execution/current-sprint-or-phase|Pha hiện tại]] phân biệt thử fixture, xây core dev và pilot dữ liệu thật.

## Chất lượng bắt buộc của core đề xuất

- **NFR-01:** quyền theo sự kiện ở server; endpoint trực tiếp không vượt quyền; hồ sơ/báo cáo không cache công khai.
- **NFR-02:** không trùng hồ sơ/cộng lặp check-in; mutation + audit + receipt cùng giao dịch; kiểm tra bấm lặp và hai request cạnh tranh.
- **NFR-03:** phân biệt validation, mất quyền, lỗi trước gửi, timeout chưa biết kết quả và xung đột. Timeout sau gửi đối soát cùng request key trước retry; không queue offline.
- **NFR-04:** token/hướng thị giác đã chọn; bàn phím, focus, lỗi gắn trường, dialog Escape/trả focus; đọc được ở 360px và zoom 200%; mục tiêu tương phản/kích thước ở design system, chưa chứng nhận accessibility.
- **NFR-05:** chỉ thu trường được chốt; không log form/PII/token đầy đủ; fixture riêng; chốt mục đích xuất và thời hạn lưu/xóa trước dữ liệu thật.
- **NFR-06:** tách dev/test/pilot và credential; request ID/kết quả an toàn; migration và diễn tập restore. Quy mô/độ trễ/chi phí/SLA chưa có ngưỡng được duyệt.

## Non-goals của core này

Chưa làm MSSV/email trường, chờ BTC duyệt, sức chứa/hàng chờ/đôn chỗ, QR/camera thật, gửi email thật, tài khoản/lịch sử sinh viên, danh mục hoặc màn hình tạo nhiều sự kiện, thanh toán/bán vé, quản lý tài chính/chat nội bộ CLB, tích hợp tài khoản trường, tự cấp điểm rèn luyện/chứng nhận, nhận diện khuôn mặt/AI, app native hay đồng bộ offline. Không thêm queue/cache phân tán/realtime chỉ để mở rộng stack.

Đây là giới hạn của bản core đề xuất, **không phải kết luận các nhu cầu này đã bị bác bỏ**. Ý tưởng cũ về hủy trước 24h, check-in dưới 3/5 giây, quy mô 50–150 người, cải thiện phần trăm hoặc tiết kiệm hơn 60% chưa được chứng minh/chốt. Muốn đưa biến thể vào core phải đóng OQ liên quan, thêm AC và sửa contract trước code.

## Cách đánh giá giá trị

Đo hiện trạng trên cùng tác vụ/dữ liệu/thiết bị/mạng trước khi đặt mục tiêu: số tác vụ tự hoàn thành/tổng tác vụ; lỗi trùng trên lượt thử trùng; lỗi check-in lặp trên lượt thử lặp; số hồ sơ cần đối soát; thời gian lập báo cáo. Bất biến không trùng trong test không phải tỷ lệ tác động thực tế.

Theo dõi cả hồ sơ hợp lệ bị chặn nhầm, mất quyền tìm lại, thời gian nhờ hỗ trợ tại cửa và xuất dữ liệu quá mục đích. So với cải tiến quy trình hoặc Forms/Sheets/công cụ sẵn có; chưa có bằng chứng chọn phương án thắng. [[docs/05-execution/decision-log|OQ-01…10]] ghi điều kiện trước bootstrap/story/pilot.
