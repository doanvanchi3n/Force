---
title: Force — Quyết định, giả định và câu hỏi mở
status: active
updated: 2026-12-18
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
| D-15 ·18/12/2026 | Người dùng quyết định **bỏ qua / hoãn Human UAT** (`Not Performed / Deferred`), không yêu cầu thành viên nhóm thực hiện 15 kịch bản kiểm thử thủ công; giữ nguyên bằng chứng Automated UAT là `15/15 scenario mappings completed` qua runner `4/4` test groups. Không diễn giải mapping là 15 test cases độc lập hoặc 15 lần chạy Passed. | `uat-results.md`, `HUMAN-UAT-QUICK-START.md`, `product-value-assessment.md`, `release-notes.md`, `Force-Final-Presentation.pptx`, `ISSUES-65-66-COMPLIANCE-AUDIT.md`: ghi rõ mapping hoàn tất và runner groups; Human UAT `Not Performed / Deferred`; không tạo dữ liệu CSAT/feedback giả và không đánh dấu PASS cho tiêu chí đòi hỏi Human UAT |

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

## OQ-01…10 — Core Dev đã thu hẹp phạm vi; Pilot vẫn mở

Owner là **đề nghị theo phân công cũ**, chưa lời nhận việc hoặc deadline mới. TV01 điều phối ghi tên/người quyết định thực tế và bằng chứng khi đóng.

Các mục “Core Dev đã chốt/triển khai” mô tả giới hạn dữ liệu giả theo quyết định được dẫn; không đóng OQ cho Pilot. Đề xuất dưới đây là phương án để nhóm/VSC xem xét, không phải quyết định đã duyệt.

| ID | Trạng thái Core Dev có căn cứ | Còn mở cho Pilot / người quyết định | Đề xuất có căn cứ (chưa được duyệt) |
| --- | --- | --- | --- |
| OQ-01 | Chưa có xác nhận client/VSC trong hồ sơ. | VSC và đầu mối có thẩm quyền xác nhận hợp tác, quy trình, phạm vi và người nghiệm thu. | Xin xác nhận bằng văn bản phạm vi thử nghiệm, dữ liệu được phép dùng và người phê duyệt trước khi gọi đây là sản phẩm cho VSC. |
| OQ-02 | Next.js/TypeScript/PostgreSQL được chọn cho Core Dev (D-05); phiên bản dev được pin (D-07). BTC auth dùng OTP-Mailpit trong local dev (D-12). | Nhóm kỹ thuật/VSC phải chọn auth và SMTP thật, nơi lưu trữ/hosting, vận hành, chi phí và TLS trước Pilot. | Tái dùng stack hiện tại nếu chủ sở hữu vận hành chấp thuận; so sánh hosting hiện có/free tier theo dữ liệu, SLA, vùng lưu trữ, quota và điều khoản trước khi chọn. Không có credentials/hosting hiện hữu trong repository để tự triển khai. |
| OQ-03 | Form Core Dev chỉ thu tên và email (D-07), dùng fixture giả. | Người quyết định nghiệp vụ/dữ liệu chốt mục đích, căn cứ, trường bắt buộc và thời hạn xóa; không tự thêm MSSV/điện thoại. | Giữ tối thiểu tên/email cho Pilot thử; chỉ thêm định danh khác khi mục đích và thời hạn lưu được phê duyệt. |
| OQ-04 | Core Dev ghi nhận đăng ký ngay khi mở cờ `accepting_registrations`; chưa có capacity/waitlist/duyệt tay. | BTC/VSC chốt điều kiện nhận, sức chứa, danh sách chờ và xử lý cạnh tranh/đầy chỗ. | Chốt một chính sách cụ thể và kiểm tra cạnh tranh ở DB trước khi dùng cho sự kiện thật; không suy cấu hình từ dữ liệu demo. |
| OQ-05 | Hủy một lần theo luồng Core Dev; cùng email không đăng ký lại cho cùng event (D-07/US-05). | BTC/VSC chốt hạn hủy, đăng ký lại, người đi thay và hủy hộ. | Giữ hành vi một lần trong dev; quyết định riêng thời hạn và ngoại lệ nghiệp vụ trước Pilot. |
| OQ-06 | Mã riêng 256-bit, phiên cookie HttpOnly 8 giờ; mất mã chưa hỗ trợ cấp lại (D-08). | Nhóm kỹ thuật và chủ nghiệp vụ chốt xác minh danh tính, thu hồi và khôi phục quyền trên thiết bị mới. | Mặc định thu hồi phiên/mã cũ trước khi cấp lại sau khi xác minh qua kênh độc lập; cần thiết kế và threat review trước triển khai. |
| OQ-07 | Core Dev có role admin/member, membership theo event, quyền check-in/undo và audit lý do (D-09…D-14). | BTC xác nhận ai được phân công/check-in/undo, ngoại lệ tại cửa và thời hạn lưu audit. | Áp dụng least privilege, giới hạn undo cho người được BTC chỉ định và bắt buộc reason/audit; đây là phương án chờ phê duyệt, không phải policy thật. |
| OQ-08 | CSV Core Dev có 4 cột và formula neutralization (US-11); chỉ dùng dữ liệu giả. | Data owner/BTC/VSC duyệt cột, người nhận, mục đích, retention và xóa export. | Giữ tập cột tối thiểu hiện tại; xác nhận access/retention và đầu mối dữ liệu trước khi export dữ liệu thật. |
| OQ-09 | Có synthetic benchmark summary được ghi nhận; raw samples không lưu trong repo nên percentile chưa thể tính lại độc lập. | Nhóm/VSC chốt tải, thiết bị/mạng, ngưỡng, phương pháp và mục tiêu SLA trước khi tuyên bố hiệu năng. | Lặp benchmark có lưu raw samples, xác định profile tải phù hợp Pilot và đặt SLO sau khi đo; không suy SLA từ 5 lượt cũ. |
| OQ-10 | Có Local Docker backup/restore runbook; lần kiểm tra `2026-12-18` restore thành công vào DB scratch (10 bảng public), không tác động DB dev. | Nhóm chỉ định operator, ngân sách/hosting, RPO/RTO, quyền truy cập backup, lịch và diễn tập recovery trên hạ tầng Pilot. | Chọn người vận hành và nơi lưu backup được kiểm soát; định nghĩa RPO/RTO và diễn tập restore trước khi public. Chưa có production recovery evidence. |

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
