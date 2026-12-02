---
title: Force — Luồng và điều hướng
status: active
approval: pending
updated: 2026-12-02
tags: [force, flows]
---

# Luồng và điều hướng

Namespace: `force-core-2026-11-27`. Bảng định nghĩa thứ tự tác vụ; [[docs/03-ui-ux/screen-specs|Screen specs]] sở hữu bố cục và trạng thái từng màn hình. `#…` dưới đây là route **prototype hiện có**, chưa là URL HTTP của ứng dụng.

| Mã | Bề mặt / điểm vào prototype | Story |
| --- | --- | --- |
| S01 | Chi tiết sự kiện — `#event` | US-01 |
| S02 | Form đăng ký — `#register` | US-02 |
| S03 | Kết quả/trạng thái — `#status`, cần hồ sơ trong phiên | US-03/05 |
| S04 | Tìm lại riêng — `#lookup` | US-04 |
| S05 | Danh sách BTC — `#attendees` | US-07 |
| S06 | Tìm/chọn/xác nhận check-in — `#check-in`, cần chọn hồ sơ | US-08/09 |
| S07 | Tổng hợp/preview/xuất — `#report` | US-10/11 |
| S08 | Thư viện thành phần — `components.html` | Công cụ thiết kế, không phải tính năng sản phẩm |

US-06 vẫn cần bề mặt đăng nhập/phiên hết hạn/chưa được phân công. US-03/04 đã có luồng core dev theo D-08; mất mã chưa hỗ trợ cấp lại. Không đặt ID màn hình mới như thể đã có UX được duyệt.

Core dev US-01/02 có S01 tại `/events/force-dev` và S02 tại `/events/force-dev/register`. Kết quả create hiển thị ngay trong trang form sau commit, không tạo URL chứa secret hoặc giả route tra cứu. US-03/04 có S04 tại `/events/force-dev/lookup`, S03 đọc hiện tại tại `/events/force-dev/registration`; cookie và mã riêng không trong URL. Bàn giao mã sau create/replay được giữ trong tab qua reload, xác nhận đã lưu ngoài tab rồi exchange thành công mới bỏ bản giữ. Chưa có route BTC; route prototype ở bảng trên tiếp tục là tham khảo hình thức.

## UJ-01 — Đăng ký và biết kết quả

S01 đọc lịch/địa điểm/điều kiện → CTA tới S02 → nhập tên/email → gửi → server ghi đúng một hồ sơ → S03 có mã và “Đã đăng ký”. Lan là nhân vật hư cấu thử Persona B, không phải người đã phỏng vấn.

- Đóng nhận đăng ký: đọc được lý do, không nhận mới kể cả gọi trực tiếp; không tìm thấy sự kiện không dựng dữ liệu thay thế.
- Sai trường: giữ form, focus ErrorSummary, liên kết từng lỗi. Trùng ở lượt mới: thông báo chung/hỗ trợ, không mở hoặc lộ hồ sơ người đã đăng ký.
- Lỗi chắc chắn trước gửi: giữ form để thử lại. Mất phản hồi sau gửi: kết quả chưa xác định, đối soát cùng lượt rồi mới retry. Không sinh mã/thành công giả hoặc hứa gửi email.
- Kết quả có cách giữ quyền truy cập riêng đã được chốt; mã hiển thị không thay secret/phiên chủ hồ sơ.

## UJ-02 — Tìm lại và hủy

S04 nhập toàn bộ mã riêng đã lưu → exchange event/ID/secret lấy cookie8 giờ → S03 đọc trạng thái hiện tại, có đọc lại/đăng xuất. Đổi thiết bị nhập lại mã; mất mã chưa cấp lại trong dev. Phần hủy của US-05 còn backlog: với registered, mở dialog → giữ đăng ký/Escape hoặc xác nhận hủy → S03 và dữ liệu BTC cùng cancelled.

- Trống/sai/hết hiệu lực: giữ trường, hướng sửa/hỗ trợ, không tiết lộ tên/email hoặc xác nhận hồ sơ của người khác. Không có fallback vượt quyền từ email/MSSV/mã tuần tự.
- checked/cancelled: không hủy tiếp. Nếu máy khác vừa đổi trạng thái: đọc lại/đối soát, không ghi đè. Đóng dialog không mutation.
- Hạn hủy, cấp lại quyền, đăng ký lại, người đi thay và hủy hộ chờ OQ-05/06/07; core chưa tự thực hiện.

## UJ-03 — Check-in và sửa nhầm

Minh là nhân vật hư cấu thử Persona A. BTC đăng nhập và được server kiểm tra quyền sự kiện → S05 tìm/lọc → chọn sang S06 → đối chiếu thông tin → xác nhận check-in registered thành checked. Nếu nhầm: quyền undo → dialog lý do → registered cùng audit mới.

- Tìm/chọn/quét không tự ghi nhận; không tên thì đối soát/hỗ trợ, không tự thêm người.
- checked không cộng lặp; cancelled không check-in. Hai máy cạnh tranh chỉ một chuyển trạng thái hợp lệ thắng, máy còn lại nhận xung đột/trạng thái hiện tại.
- Undo thiếu lý do giữ dialog/focus trường; Escape giữ nguyên. Audit lỗi rollback mutation.
- Mất phiên/không quyền: server từ chối; đổi người đăng nhập không tự gửi lại thao tác cũ. Không queue offline. Các switch demo không đáp ứng luồng quyền.

## UJ-04 — Tổng hợp và xuất

BTC có quyền report → S07 đọc số đếm cùng snapshot. BTC có thêm quyền export → tạo snapshot export → xem preview → tải cùng nội dung/thứ tự/phạm vi. Làm mới tạo snapshot mới; không trộn preview cũ với query mới.

- Rỗng: số 0 có nhãn, không hàng giả. Lỗi làm mới: không trình bày số cũ như mới cập nhật.
- Lỗi tải giữ preview và cho thử lại; không quyền không được cấp dữ liệu xuất. Cấp snapshot export được kiểm tra/log ở server, không chứa secret.
- Tỷ lệ có mẫu số registered + checked, không no-show; không tự cộng điểm/chứng nhận hoặc gửi báo cáo thật.

## Nối journey nghiên cứu

TV09 hiện hành có 5 giai đoạn; bản research 16/11 dựng 6 giai đoạn giả thuyết. Giữ nghĩa: (1) tìm hiểu → S01; (2) đăng ký → S02; (3) trước sự kiện/hủy → giai đoạn 3 xác nhận + 4 thay đổi/hủy của bản 16/11 → S03/04; (4) tham dự/check-in → giai đoạn 5 → S05/06; (5) sau sự kiện → giai đoạn 6 → S07. Quyền lợi/chứng nhận ngoài core. Chưa quan sát một hành trình xuyên suốt tại VSC; cảm xúc, nguyên nhân và tác động vẫn cần chứng cứ.
