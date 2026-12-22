---
title: Force — Quyết định, giả định và câu hỏi mở
status: active
updated: 2026-12-02
tags: [force, decisions]
---

# Quyết định và câu hỏi mở

Chỉ ghi “đã chọn/đã đóng” khi có quyết định thật. Active là tài liệu hiện hành; không là approval. Stack dev đã chọn theo D-05; AD-1…8 tại [[docs/02-architecture/tech-stack-and-adr|Stack/AD]] còn đề xuất cho từng story. Không có rule nào được ghi VSC approved; chưa có hạn sprint được cam kết.

## Quyết định có căn cứ trong hồ sơ

| Mã / ngày | Quyết định và căn cứ | Phạm vi ảnh hưởng |
| --- | --- | --- |
| D-01 ·10/11/2026 | Trưởng nhóm chọn đề tài TV01 tuần1 để cả nhóm nghiên cứu sự kiện CLB; Board tuần2 trong archive | Chọn hướng nội bộ, không xác nhận hợp tác/nhu cầu VSC; tám template học phần, không tự thêm Market Research/Empathy Map |
| D-02 ·18/11/2026 | Người dùng chọn Campus Friendly + Bento Grid, Blue/Orange/White, Markdown + HTML tương tác; `.memlog.md` UX trong archive | Hướng thị giác hiện hành; token/chi tiết/nghiệp vụ vẫn nháp, không nhận diện VSC chính thức |
| D-03 ·27/11/2026 | Người dùng yêu cầu soạn cả bộ bàn giao, cho điều chỉnh lỗi; cho biết chưa chọn stack và muốn đề xuất đơn giản | Có draft PRD/BR/3 epic/11 story/architecture. Next.js/TypeScript/PostgreSQL là candidate, chưa bootstrap/lockfile |
| D-04 ·01/12/2026 | Yêu cầu hiện tại: đọc/tổng hợp tri thức, tinh gọn theo PDF, được thêm bớt và xóa tệp không cần sau tổng hợp | Một nguồn chuẩn trong `docs/00-index.md` và01…05; thêm evidence/traceability để giữ căn cứ; bỏ lớp tài liệu cũ sau snapshot nén/checksum, giữ một bộ prototype UX |
| D-05 ·01/12/2026 | Người dùng trả lời “Dùng Next.js + TypeScript + PostgreSQL (đề xuất)” cho câu hỏi bắt đầu core dev bằng dữ liệu giả, triển khai tuần tự story | Chốt ba công nghệ cho core dev; starter/version/driver được pin khi bootstrap. Auth BTC/hosting và pilot vẫn chưa được chốt |
| D-06 ·01/12/2026 | Người dùng đồng ý tạo nhánh dev và giữ thay đổi Obsidian; nhánh `feat/force-core-dev` đã được tạo từ main `0947989686af5976cafd0d6e20f62bcd90991bf1` | Triển khai trên nhánh này; không sửa hoặc đưa `.obsidian/appearance.json`, `.obsidian/graph.json` vào commit ứng dụng |
| D-07 ·01/12/2026 | Người dùng chọn “Duyệt và triển khai ngay” spec US-01/02 cho core dev dữ liệu giả, BR-01/02/03/10/11/14 và AD-1/2/3/5/6/8. Coding agent pin starter/runtime/driver tại bootstrap: Node24.23.0, npm10.8.2, Next16.4.6 App Router, React19.3.1, TypeScript5.9.3, pg8.23.1, PostgreSQL16.16-alpine | Một event seed, cờ mở/đóng server, tên/email, transaction audit/receipt/256bit secret hash; chỉ kết quả create. Không chốt auth/pilot/retention. Nguồn: câu trả lời checkpoint trong phiên, `_bmad-output/implementation-artifacts/spec-us-01-02-dang-ky-core-dev.md`, manifest/lockfile/Compose; lệnh setup/check tại README |
| D-08 ·02/12/2026 | Người dùng chốt và yêu cầu triển khai spec US-03/04: tự lưu mã riêng ngoài tab, xác nhận trước khi bỏ bản giữ; nhập mã trên thiết bị khác, mất mã chưa cấp lại; phiên8 giờ cố định, đăng xuất thu hồi phiên hiện tại, mã dùng lại đến reset DB dev | Chỉ core dev dữ liệu giả; BR-04/05/11/14, AD-1/2/5/6/8; exchange/event+ID+secret, session hash DB, S04→S03 đọc trạng thái hiện tại. Nguồn: phần intent đã duyệt trong `_bmad-output/implementation-artifacts/spec-us-03-04-truy-cap-ho-so-rieng-core-dev.md`. Không áp vòng đời này cho pilot, OQ-06 dùng thật vẫn mở |
| D-09 ·04/12/2026 | TV04 chọn hướng “mã BTC cấp sẵn + phiên server + membership theo sự kiện” và yêu cầu triển khai US-06 (#50) ngay cho core dev | Chỉ dữ liệu hư cấu; BR-09/14, AD-4/6/8. Mã `<principalId>.<secret>` do script admin cấp, hash trong DB, phiên8 giờ cookie `force_btc`, guard server cho US-07…11. Không mật khẩu/provider/cấp lại; OQ-02/07 vẫn mở, pilot phải thay adapter. Nguồn: `_bmad-output/implementation-artifacts/spec-us-06-quyen-btc-core-dev.md` |
| D-11 ·04/12/2026 | TV04 yêu cầu giao diện trông như sản phẩm thật để trình bày với giảng viên: bỏ dải “Bản phát triển”, chữ “hư cấu/bản thử” và mã story trên khu BTC; dữ liệu trình bày giống thật | Footer/metadata dùng câu giới thiệu sản phẩm; tab chưa làm ghi “Sắp có”. Dữ liệu vẫn là mẫu (tên giả, email `@example.com`) qua `npm run db:demo` chỉ cho DB dev; không đổi phạm vi pilot/OQ, tài liệu vẫn ghi rõ core dev |
| D-14 ·04/12/2026 | TV04: “khỏi cần admin, đây là Ban tổ chức luôn, thêm nút tạo sự kiện cho nhanh” để BTC tạo sự kiện cho người dùng vào đăng ký | **Đổi giả định A-01** (một sự kiện cấu hình trước) cho core dev: vai trò `admin` hiển thị là **Ban tổ chức** (tạo sự kiện, thấy mọi sự kiện, quản lý người dùng), `member` hiển thị là **Cộng tác viên** (chỉ sự kiện được phân công). Nút “+ Tạo sự kiện” → `/btc/events/new`: tên, mô tả, bắt đầu/kết thúc theo giờ Việt Nam, địa điểm, mở đăng ký ngay; mã đường dẫn tự sinh từ tên (bỏ dấu, thêm -2, -3 khi trùng); trang công khai `/events/{mã}` dùng lại luồng đăng ký US-01/02. Chưa có sửa/xóa sự kiện, danh sách sự kiện ở trang chủ (trang chủ vẫn chuyển tới `force-dev`) hay trường diễn giả riêng. Không gắn story US cũ; nhóm cần xếp story/chủ sở hữu khi đưa vào backlog |
| D-13 ·04/12/2026 | TV04 yêu cầu vào sự kiện là thấy ngay các tab như trang quản lý sự kiện thật: thông tin/mô tả, danh sách người đăng ký, ban tổ chức; bỏ nhãn quyền trên thẻ sự kiện | Trang sự kiện BTC có đầu trang chung (trạng thái Sắp/Đang/Đã diễn ra, đang nhận/đã đóng đăng ký, lịch, địa điểm) và tab Tổng quan · Người đăng ký · Ban tổ chức; Check-in/Báo cáo “Sắp có”. Tab Người đăng ký làm trước phần **xem** của US-07 (AC-07.1/07.2: tìm tên/email/mã, lọc trạng thái, phân biệt rỗng/không khớp; bộ lọc giữ trên URL), cần quyền `read`, tối đa 500 dòng mới nhất; chưa có chi tiết hồ sơ/check-in (US-07 AC-07.3, US-08 còn lại). Ban tổ chức: quản trị đang hoạt động + thành viên được phân công kèm quyền. Dữ liệu chưa có trường diễn giả; thêm cần quyết định mô hình event riêng |
| D-12 ·04/12/2026 | TV04 hỏi “mã này quản lý ở đâu, ai đưa mã”, rồi chọn thay mã BTC bằng **email + mã OTP gửi qua email** và có trang quản lý người dùng trong app; chọn “Hộp thư thử Mailpit” cho môi trường dev | Thay transport D-09: `/btc/login` nhập email → mã 6 số (10 phút, tối đa 5 lần sai, gửi lại sau 60 giây, phản hồi như nhau cho email lạ/bị khóa), DB chỉ giữ hash mã. Quản trị thêm người dùng theo email, gán vai trò, phân công event/quyền, khóa/mở tại `/btc/users`; quản trị đầu tiên tạo bằng `npm run db:btc:admin`. Không mật khẩu. Mail dev đi vào Mailpit cục bộ, E2E ghi file. Giữ D-10, BR-09; OQ-02/07 vẫn mở, pilot cần chọn dịch vụ gửi mail thật |
| D-10 ·04/12/2026 | Khi chốt luồng BTC (đăng nhập → danh sách sự kiện → Tổng quan → sau này Danh sách/Check-in/Báo cáo), TV04 chọn “Quản trị + thành viên”: 1–2 tài khoản quản trị thấy mọi sự kiện, thành viên chỉ sự kiện được gán | Giữ AC-06.3/BR-09 cho thành viên; quản trị có đủ năm quyền trên mọi event. Vẫn là adapter dev D-09, OQ-02/07 mở |
| D-15 ·22/12/2026 | Người dùng muốn trang sự kiện đầy đủ hai vai trò (Ban tổ chức tạo/sửa/quản lý sự kiện, khách mời, người dùng; người tham gia xem danh sách, đăng ký, trang cá nhân “Sự kiện của tôi”), chọn đăng nhập người tham gia bằng email + OTP, thêm ảnh bìa/thể loại/hình thức, diễn giả & khách mời, lịch trình, sức chứa/hạn đăng ký/liên hệ; yêu cầu **làm UI trước với dữ liệu giả, chưa code backend** để chốt luồng | Bản mẫu UI tại `/mock` (nhánh `feat/event-platform-ui`): `app/mock/`, `src/mock/`; store trong bộ nhớ, tải lại về dữ liệu gốc. Không đổi DB/API/luồng `/events`, `/btc` hiện có. Mở rộng các non-goal tài khoản/lịch sử sinh viên và nhiều sự kiện trong `01-product/overview.md` **chỉ ở mức bản mẫu**; cần chốt luồng rồi mới cập nhật overview/AC/Data-API và code backend. Danh sách mảng mở rộng và gợi ý chia việc (đề xuất, chưa chốt): [feature-expansion-proposal](feature-expansion-proposal.md) |
| D-16 ·22/12/2026 | TV04 gửi ảnh mẫu web sự kiện phong cách poster (chữ đậm hẹp in hoa, khối màu cam/vàng/xanh điện, nhãn dán xoay nghiêng, thẻ sự kiện dạng vé răng cưa, collage) và muốn đổi UI “kiểu này hoặc tương tự” | Chỉ áp cho bản mẫu `/mock`: khu công khai đổi hẳn sang phong cách poster (Anton + Be Vietnam Pro qua `next/font`, nền kem, dải xanh `#3B36F4`, cam `#FF6B35`, vàng `#FFC83D`); khu BTC giữ bố cục dashboard, đổi font/màu theo. Ảnh bìa vẫn là khối màu + biểu tượng, chưa có ảnh thật. Vẫn trong hướng Blue/Orange của D-02 nhưng đậm và vui hơn Campus Friendly; chưa cập nhật `03-ui-ux/design-system.md` cho tới khi nhóm chốt |

D-04 chỉ quyết định tổ chức tri thức; không chốt scope/stack/BR/AD/OQ, không sửa demo, không chấp thuận pilot. Bản gốc cùng thay đổi chưa commit có sẵn của BUSINESS_RULES được giữ trong archive; `.obsidian/graph.json` của người dùng được giữ nguyên.

## Giả định làm việc kế thừa PRD A-01…10

- **A-01:** một sự kiện cấu hình trước, web responsive tiếng Việt, chưa cần catalogue/tạo sự kiện.
- **A-02:** nội dung do người có trách nhiệm chuẩn bị; lịch fixture không là hạn thực.
- **A-03:** tên/email là hai trường core; MSSV cần OQ-03.
- **A-04:** uniqueness event/email gồm đã hủy; đăng ký lại chờ OQ-05.
- **A-05:** registered ngay sau ghi; duyệt/sức chứa chờ OQ-04.
- **A-06:** candidate bí mật truy cập riêng; cấp lại chờ OQ-06.
- **A-07:** kịch bản thử chưa áp hạn hủy; điều kiện thật chờ OQ-05.
- **A-08:** chưa xác định vai trò hoàn tác cụ thể; OQ-07.
- **A-09:** CSV bốn cột/toàn bộ hồ sơ gồm đã hủy; mẫu thật chờ OQ-08.
- **A-10:** một ứng dụng phân lớp là candidate, chưa stack approval.

Không đồng nhất A-* của PRD với A-* tuần1/TV08/TV10; RD-A01…10 nghiên cứu được giữ riêng trong [[docs/01-product/evidence-and-traceability|Evidence]].

## OQ-01…10 — đều đang mở

Owner là **đề nghị theo phân công cũ**, chưa lời nhận việc hoặc deadline mới. TV01 điều phối ghi tên/người quyết định thực tế và bằng chứng khi đóng.

| ID | Cần quyết định | Owner đề nghị | Đóng khi / phạm vi bị chặn |
| --- | --- | --- | --- |
| OQ-01 | VSC hợp tác? Ai xác nhận quy trình/phạm vi? | TV01 + TV03/04 | Phản hồi thật có đầu mối; chặn tuyên bố client approval/pilot dữ liệu thật |
| OQ-02 | Stack/starter/auth BTC/nơi chạy | TV01 + nhóm kỹ thuật | Đã chọn Next.js/TypeScript/PostgreSQL cho dev theo D-05; pin starter/version khi bootstrap. Auth BTC/hosting còn mở, chặn pilot; US-06 core dev dùng adapter dev D-09 |
| OQ-03 | Định danh email/MSSV, trường thực sự cần | TV03/04 + người xác nhận nghiệp vụ | Quy tắc/mục đích từng trường; chặn form thật US-02 |
| OQ-04 | Xác nhận ngay hay duyệt; mở/đóng/sức chứa/hàng chờ | TV01/04 + BTC được xác nhận | Chọn biến thể và cách xử lý cạnh tranh; chặn nhận đăng ký thật |
| OQ-05 | Hạn hủy/đăng ký lại/đi thay/hủy hộ | TV03/04 + BTC | Chốt chuyển trạng thái; chặn US-05 dùng thật |
| OQ-06 | Tìm lại quyền khi mất mã/đổi thiết bị | TV05/06 + nhóm kỹ thuật | D-08 đã chốt cách giữ/đổi thiết bị/phiên cho dev. Kênh chứng minh và cấp lại quyền dùng thật còn mở; chặn US-03/04 pilot |
| OQ-07 | Ai check-in/undo, lý do/audit cần lưu | TV03/04 + BTC | Xác nhận quyền/ngoại lệ tại cửa; chặn US-08/09 dùng thật, cấp membership US-06 |
| OQ-08 | Cột/phạm vi báo cáo, người nhận/mục đích/retention | TV01/04 + người quản lý dữ liệu | Mẫu báo cáo và thời hạn được đồng ý; chặn export thật US-11 |
| OQ-09 | Quy mô/thiết bị/mạng/mục tiêu thời gian | TV04/05/07 | Đo baseline rồi ghi ngưỡng; chặn tuyên bố hiệu năng/SLA |
| OQ-10 | Người vận hành/backup/restore/chi phí/hỗ trợ | TV01 + nhóm kỹ thuật | Có người/môi trường và diễn tập khôi phục; chặn pilot công khai |

Q học phần cũ được giữ: **Q01** yêu cầu công cụ vault chưa xác minh; **Q02** có tám template nhưng rubric/BID chính thức chưa xác nhận; **Q03** đã thống nhất đề tài nhóm, chưa client approval; **Q04** hạn tuần2 còn chờ theo hồ sơ; **Q05** hợp tác chuyển theo dõi OQ-01. Không dùng lịch học cũ làm deadline implementation.

## Điểm chưa hoàn thiện cần giữ trong mọi bàn giao

- Stack/version/driver và lệnh core dev US-01/02 đã pin theo D-07; auth/hosting chưa chốt. Bootstrap đã đối chiếu nguồn chính thức Next installation, Node releases và PostgreSQL versioning ngày01/12; Node24/PostgreSQL16 là nhánh được hỗ trợ, không áp phiên bản Node20 có sẵn cho sản phẩm.
- US-03/04 quyền riêng có UX/route/DTO/session dev theo D-08 và Data/API; không áp cho pilot. US-06 login core dev theo D-09/D-12 (email + OTP, quản lý người dùng trong app), auth/UX pilot còn mở; retention receipt/pilot, role BTC và phân trang chưa khóa.
- DX-01…08 của HTML còn mở tại [[docs/03-ui-ux/screen-specs|Screen specs]]. Review cũ yêu cầu thêm MSSV/waitlist/QR/Storage hoặc latency giả không tự là quyết định; không gọi các nhận xét đã lỗi thời là lỗi hiện tại.
- Nhu cầu VSC, causality, baseline/KPI và dữ liệu khảo sát gốc chưa xác minh độc lập. Gói tài liệu tốt hơn không làm tăng trạng thái chứng cứ.

## Mẫu ghi quyết định tiếp theo

```text
ID / ngày thật / người quyết định:
Story và scope (fixture/core dev/pilot):
Quyết định — lý do — phương án bỏ/để sau:
Nguồn có thể kiểm tra; OQ/giả định bị đóng hoặc thay:
File/BR/AD/AC/UX/contract/task bị ảnh hưởng:
Kiểm chứng thực hiện và điều vẫn chưa biết:
```

Ghi sự kiện mới, giữ ID cũ hoặc retired; không sửa snapshot để tạo lịch sử phê duyệt. Cập nhật tệp sở hữu trong cùng thay đổi, không chép nguyên spec vào nhật ký.
