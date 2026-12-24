---
title: Force — Đề xuất mở rộng chức năng và chia việc cho 10 người
status: draft
updated: 2026-12-22
owner: TV04 (kimngan1805)
tags: [force, execution, scope, proposal]
---

# Đề xuất mở rộng chức năng (bản tham khảo cho nhóm)

> **Trạng thái: đề xuất, chưa chốt.** Tài liệu này gom các ý tưởng chức năng đã trao đổi ngày 22/12/2026
> để cả nhóm đọc và góp ý. Nó **không** thay [Story, AC và BR](../01-product/acceptance-criteria.md),
> không đổi [phạm vi và non-goal](../01-product/overview.md) và không là phê duyệt của client.
> Mảng nào được nhóm chọn thì ghi quyết định vào [decision log](decision-log.md), rồi mới thêm story/AC
> và contract trước khi code backend. Căn cứ hiện tại: D-15.

## 1. Bối cảnh

- Sản phẩm: website tổ chức sự kiện cho câu lạc bộ sinh viên, có **hai vai trò chính**:
  **Ban tổ chức** (tạo và quản lý sự kiện, khách mời, người dùng) và **Người tham gia**
  (xem danh sách, đăng ký, theo dõi ở trang cá nhân). Đề xuất thêm vai trò thứ ba **Nhà trường/Đoàn hội**
  (mảng K).
- Phần lõi hiện có (đăng ký, check-in, quản lý cơ bản) chỉ đủ việc cho 1–2 người; với nhóm 10 người cần
  mở rộng để mỗi người sở hữu một mảng làm từ giao diện tới backend.
- Cách làm đã thống nhất: **làm UI với dữ liệu giả trước để chốt luồng, chưa code backend**.

## 2. Bản mẫu UI đã có (`/mock`)

Chạy `npm run dev`, mở `http://127.0.0.1:3000/mock`. Code ở `app/mock/` và `src/mock/`, nhánh
`feat/event-platform-ui`. Dữ liệu nằm trong bộ nhớ trình duyệt, **tải lại trang sẽ về dữ liệu gốc**.
Tài khoản mẫu (mã đăng nhập nhập 6 số bất kỳ): `giabao@example.com` (người tham gia),
`minhanh@example.com` (Ban tổ chức), `thuha@example.com` (Cộng tác viên).

| Đường dẫn                               | Màn hình            | Nội dung chính                                                                                                                         |
| --------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `/mock`                                 | Khám phá sự kiện    | Tìm kiếm; lọc thể loại, hình thức, sắp tới/đã qua; thẻ sự kiện có ảnh bìa, ngày, địa điểm, số chỗ                                      |
| `/mock/events/[slug]`                   | Chi tiết sự kiện    | Giới thiệu, đối tượng, diễn giả/khách mời, lịch trình, địa điểm, link online (hiện sau khi đăng ký), liên hệ; đăng ký, mã tham dự, hủy |
| `/mock/login`                           | Đăng nhập           | Email + mã OTP 6 số, không mật khẩu                                                                                                    |
| `/mock/me`                              | Sự kiện của tôi     | Hồ sơ (sửa được); tab Sắp tới / Đã tham dự / Đã qua chưa check-in / Đã hủy; xem vé, hủy                                                |
| `/mock/btc`                             | Tổng quan BTC       | Số liệu nhanh, biểu đồ đăng ký 7 ngày, sự kiện sắp tới, đăng ký mới, việc cần làm                                                      |
| `/mock/btc/events`                      | Danh sách sự kiện   | Bảng có tab trạng thái: sắp diễn ra, đang diễn ra, đã kết thúc, nháp, đã hủy                                                           |
| `/mock/btc/events/new`, `…/[slug]/edit` | Tạo/sửa sự kiện     | Form 6 phần có xem trước thẻ; lưu nháp hoặc công bố                                                                                    |
| `/mock/btc/events/[slug]`               | Quản lý một sự kiện | Tab Tổng quan, Người đăng ký, Check-in, Khách mời, Ban tổ chức, Cài đặt                                                                |
| `/mock/btc/users`                       | Người dùng          | Đổi vai trò, khóa/mở khóa, thêm tài khoản                                                                                              |

Thông tin một sự kiện trong bản mẫu: tên, mô tả ngắn, giới thiệu, thể loại, thẻ, ảnh bìa, hình thức
(trực tiếp/trực tuyến/kết hợp), thời gian bắt đầu/kết thúc, địa điểm, địa chỉ, link online, sức chứa
(hoặc không giới hạn), hạn đăng ký, đối tượng, đơn vị tổ chức, người/email/điện thoại liên hệ,
diễn giả và khách mời (vai trò, trạng thái mời), lịch trình, ban tổ chức kèm quyền.

## 3. Các mảng chức năng đề xuất

### A. Đăng ký nâng cao
- BTC tự thêm câu hỏi riêng vào form đăng ký (size áo, ăn chay, kinh nghiệm…).
- Chế độ "BTC duyệt": người đăng ký chờ duyệt rồi mới được giữ chỗ.
- Hàng chờ khi hết chỗ; có người hủy thì tự đôn người kế tiếp.
- Đăng ký theo đội cho cuộc thi: tạo đội, mời thành viên bằng email.

### B. Vận hành ngày diễn ra sự kiện
- Vé có mã QR, quét bằng camera điện thoại để check-in.
- Check-in theo từng phiên cho sự kiện nhiều ngày/nhiều buổi; check-out.
- Màn hình tự check-in đặt ở cửa, số người có mặt cập nhật liên tục.

### C. Tương tác và sau sự kiện
- Thông báo trong app, nhắc trước 24 giờ, báo khi sự kiện đổi giờ hoặc bị hủy; BTC gửi thông báo hàng loạt.
- Khảo sát và đánh giá sau sự kiện, thống kê kết quả.
- Giấy chứng nhận PDF, điểm hoạt động, huy hiệu trên trang cá nhân.
- Thư viện ảnh, tài liệu và slide sau sự kiện.

### D. Quản trị tổ chức
- Nhiều câu lạc bộ: trang CLB, sinh viên theo dõi CLB, phân quyền theo CLB.
- Công việc nội bộ BTC: giao việc, checklist chuẩn bị, hạn chót.
- Ngân sách, khoản chi, nhà tài trợ của từng sự kiện.
- Báo cáo thống kê (theo khoa, tỷ lệ có mặt, so sánh sự kiện), xuất Excel/PDF, nhật ký thao tác.

### E. Khám phá cho sinh viên
- Xem sự kiện theo lịch tháng, lưu yêu thích, gợi ý theo khoa hoặc sở thích.

### F. Vé có phí và thanh toán
- Nhiều loại vé: miễn phí, thường, VIP, mua sớm; mã giảm giá.
- Thanh toán VNPay/MoMo **chế độ thử (sandbox)**, hoàn tiền, hóa đơn.

### G. Tình nguyện viên và ca trực
- Tuyển cộng tác viên cho từng sự kiện: sinh viên ứng tuyển, BTC duyệt.
- Xếp ca trực, chấm công, tính giờ tình nguyện vào hồ sơ.

### H. Tương tác trực tiếp trong sự kiện
- Hỏi đáp trực tiếp: khán giả gửi câu hỏi, bình chọn câu hay, MC chọn câu trả lời.
- Bình chọn/minigame trên màn hình lớn; bình luận, thảo luận trên trang sự kiện.

### I. Nhà tài trợ và tài nguyên
- Gói tài trợ, trang nhà tài trợ, báo cáo hiệu quả cho nhà tài trợ.
- Đặt phòng, thiết bị; cảnh báo trùng lịch địa điểm.

### K. Quy trình duyệt và quản trị hệ thống
- Vai trò Nhà trường/Đoàn hội: duyệt CLB mới, duyệt sự kiện trước khi công bố.
- Kiểm duyệt nội dung, báo cáo vi phạm, nhật ký hệ thống.

### L. Hồ sơ hoạt động sinh viên
- Tổng hợp sự kiện đã tham gia, giờ tình nguyện, chứng nhận.
- Xuất bảng điểm hoạt động có xác nhận; tra cứu chứng nhận thật/giả bằng mã.

### M. AI
- Trợ lý viết mô tả và lịch trình sự kiện.
- Chatbot trả lời câu hỏi về sự kiện; tóm tắt phản hồi khảo sát.

### N. Tích hợp
- Đăng nhập Google/Microsoft của trường, đồng bộ Google Calendar, thông báo qua Zalo.
- Cài lên điện thoại như app (PWA).

## 4. Gợi ý chia việc cho 10 người

Mỗi người sở hữu một mảng từ UI đến backend và tự viết test cho mảng đó.

| # | Mảng | Gồm | Phụ thuộc |
| --- | --- | --- | --- |
| 1 | Sự kiện và CLB | Tạo/sửa sự kiện (đã có), nhiều CLB, trang CLB, theo dõi CLB | Đăng nhập/phân quyền |
| 2 | Đăng ký nâng cao | Form câu hỏi riêng, duyệt, hàng chờ, đăng ký theo đội (A) | 1 |
| 3 | Vé và thanh toán | Loại vé, mã giảm giá, thanh toán sandbox (F) | 1, 2 |
| 4 | Ngày sự kiện | Vé QR, quét camera, check-in theo phiên, màn hình tự check-in (B) | 2 |
| 5 | Thông báo | Trong app, email, Zalo, nhắc lịch, BTC gửi hàng loạt (C, N) | 1, 2 |
| 6 | Sau sự kiện | Khảo sát, chứng nhận, điểm hoạt động, hồ sơ hoạt động (C, L) | 4 |
| 7 | Nhân sự BTC | Tình nguyện viên, ca trực, giao việc nội bộ (G, D) | 1 |
| 8 | Tài trợ và tài nguyên | Ngân sách, nhà tài trợ, đặt phòng (D, I) | 1 |
| 9 | Quản trị và báo cáo | Duyệt CLB/sự kiện, thống kê, xuất file, nhật ký (D, K) | 1, 2, 4 |
| 10 | Tương tác và AI | Hỏi đáp trực tiếp, bình chọn, chatbot, trợ lý viết (H, M) | 1 |

Phần dùng chung cần 1–2 người nhận thêm ngoài mảng của mình: đăng nhập và phân quyền, giao diện chung
(component, design system), CI/CD và deploy. Mảng E (khám phá) nhẹ, giao cho người làm frontend.

## 5. Thứ tự và cách giữ phạm vi

1. **Làm trước:** đăng nhập/phân quyền, mảng 1, 2, 4. Các mảng khác dựa vào chúng.
2. Mỗi mảng chia hai mức: **bắt buộc** (phải chạy được khi demo) và **nếu kịp**. Cuối kỳ phải có bản chạy
   trọn vẹn hơn là 10 mảng dở dang.
3. Mỗi mảng làm theo thứ tự: UI dữ liệu giả trong `/mock` → nhóm chốt luồng → ghi quyết định →
   story/AC/contract → backend → test.
4. Không đổi contract dùng chung (dữ liệu người dùng, sự kiện, đăng ký) một mình; trao đổi với người
   sở hữu mảng 1 và người làm phân quyền.

## 6. Lưu ý và giới hạn

- QR, hàng chờ, email, điểm rèn luyện, tài khoản và lịch sử sinh viên, nhiều sự kiện, thanh toán đang nằm
  trong non-goal của [overview](../01-product/overview.md). Đó là **hoãn, không phải bỏ**; đưa vào phải ghi
  quyết định và AC trước.
- **Thanh toán chỉ dùng chế độ thử**, không thu tiền thật.
- Điểm rèn luyện thật và đăng nhập tài khoản trường cần nhà trường đồng ý; trong đồ án chỉ làm mô phỏng.
- Toàn bộ dữ liệu demo là hư cấu (`@example.com`); không nhập dữ liệu sinh viên thật.

## 7. Việc tiếp theo

- [x] Chốt đợt triển khai ưu tiên (D-18, 23/12/2026): củng cố phân quyền RBAC (`admin` / `organizer` / `member`, ma trận 8 quyền phụ thuộc), Mảng 1 (Sự kiện & CLB), Mảng 2 (Đăng ký nâng cao: câu hỏi riêng, BTC duyệt, hàng chờ tự đôn, đăng ký theo đội) và Mảng 4 (Vé QR SVG, Check-in/Check-out theo phiên, Hoàn tác có lý do, Kiosk, Báo cáo & Xuất CSV an toàn).
- [ ] Nhóm tiếp tục chạy migration `006_expansion_features.sql` trên DB dev/test (`npm run db:migrate`, `npm run db:test:setup`) và chọn các mảng tiếp theo (Thông báo, Sau sự kiện, Nhân sự BTC, Tài trợ, Quản trị, Tương tác & AI).
