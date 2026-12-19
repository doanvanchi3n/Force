---
title: Force — Đặc tả màn hình và giới hạn prototype
status: active
approval: pending
updated: 2026-12-18
tags: [force, ux, screens]
---

# Màn hình và trạng thái

[[docs/03-ui-ux/design-system|Design system]] sở hữu token/component; [[docs/01-product/user-flows-and-screens|Flows]] sở hữu thứ tự/route; [[docs/01-product/acceptance-criteria|AC/BR]] sở hữu nghiệp vụ. Các trạng thái core mạng thật dưới đây là yêu cầu đề xuất để triển khai. **HTML cục bộ chỉ nạp fixture tức thì, không chứng minh loading, timeout, auth, persistence hoặc nhiều máy.**

## Bố cục và dữ liệu hiển thị

| Surface | Bố cục/component | Dữ liệu và hành động |
| --- | --- | --- |
| S01 | AppShell, EventPanel bento, Button | GetEvent: tên, mô tả, lịch/múi giờ, địa điểm, nhận đăng ký; CTA đăng ký/tra cứu; không catalogue |
| S02 | Một cột giữ tên sự kiện, FormField tên/email, ErrorSummary, Notice, Button | CreateRegistration; chỉ hai trường core; chặn bấm lặp trong lúc cùng lượt xử lý |
| S03 | Mã/StatusBadge/Notice/StatusTimeline và sự kiện; ConfirmationDialog hủy | Kết quả create hoặc GetOwnRegistration; hiển thị state hiện tại/mốc có thật; chỉ registered được hủy |
| S04 | Một cột với FormField, ErrorSummary và hướng hỗ trợ | ExchangeOwnerAccess rồi GetOwnRegistration; mã riêng đã lưu → cookie8 giờ → đúng hồ sơ; mất mã dev chưa cấp lại, mã demo không phải quyền |
| S05 | AppShell BTC, StatCard bento, FilterBar, ParticipantList, EmptyState | ListRegistrations theo quyền read; tên/email/mã/status; chọn sang S06 giữ filter; không tự ghi nhận |
| S06 | Tìm/chọn trước, chi tiết sau; hai phần desktop/xếp dọc mobile; StatusBadge, Notice, ConfirmationDialog | Cùng hồ sơ S05; CheckIn/UndoCheckIn theo quyền riêng; undo reason; không tên không tự tạo |
| S07 | StatCard, ReportTable, tỷ lệ có mẫu số, preview, Button xuất | GetSummary theo report; PrepareExport theo export; số đếm/state và bốn cột đã định nghĩa ở Data/API |
| S08 | Thư viện token/component, nhãn mẫu | Công cụ thiết kế cục bộ; không chức năng đăng ký mới |

## Năm trạng thái bắt buộc theo surface

`Active` là dữ liệu/hành động sẵn sàng, khác state nghiệp vụ của Registration. Trạng thái giữ dữ liệu cũ chỉ áp dụng khi vẫn có quyền và UI ghi rõ chưa làm mới; mất quyền không được tiếp tục lộ dữ liệu riêng. Không dùng số 0 để thay lỗi tải.

| Surface | Loading | Empty | Error | Disabled | Active |
| --- | --- | --- | --- | --- | --- |
| S01 | Core đang lấy event; không dựng sự kiện mặc định | Không tìm thấy event, có đường quay lại/hỗ trợ | Tải thất bại có thử lại | Đóng nhận: CTA không nhận mới, lý do rõ; server chặn lại | Đủ lịch/địa điểm/điều kiện và CTA |
| S02 | Gửi đúng một lượt, giữ form/request key, báo đang xử lý | Form chưa nhập, label/helper rõ | Validation focus summary; trùng thông báo chung; timeout ghi chưa xác định và đối soát | Chặn submit lặp/cấu hình đóng; lý do gần nút | Hợp lệ và server xác nhận ghi → S03 |
| S03 | Đọc state hiện tại/đang hủy; không báo xong sớm | Chưa có hồ sơ thuộc phiên → S04 | Lỗi giữ ngữ cảnh an toàn; xung đột yêu cầu đọc lại | checked/cancelled hoặc thiếu quyền không hủy | Badge/timeline đúng dữ liệu, mã và cách giữ quyền riêng |
| S04 | Đang trao đổi quyền/đọc hồ sơ, không dò nhiều lượt | Trường trống hướng nhập | Trống/sai/hết hiệu lực: giữ giá trị, focus summary, không lộ chủ thể | Đang xử lý/rate limit: ngăn gửi lặp, hướng tiếp theo | Quyền hợp lệ mở đúng S03 |
| S05 | Nạp/làm mới danh sách theo event được phép | Phân biệt chưa có đăng ký và không khớp lọc; có bỏ lọc | Tải lỗi có thử lại; số cũ không giả mới; mất phiên đi luồng đăng nhập | Không quyền không cấp dữ liệu; action ghi theo quyền tại S06 | Tìm/lọc/chọn bằng bàn phím; giữ truy vấn |
| S06 | Đang đọc/ghi; chưa có kết quả xác định thì không đổi thành thành công | Chưa chọn/không tìm thấy, hướng đối soát | Lỗi mạng/quyền/phiên bản khác nhau; undo lỗi reason giữ dialog | checked/cancelled không check-in; chỉ checked và quyền undo mới hoàn tác | Đối chiếu và xác nhận riêng; ghi xong đọc state hiện tại |
| S07 | Nạp summary/chuẩn bị snapshot/tạo tệp | Số 0 có nhãn, preview rỗng/tệp chỉ header | Làm mới/tải lỗi không giả số mới, giữ preview khi còn quyền, thử lại | Không quyền export không cấp snapshot/tải; không tự gửi ra ngoài | Counts đúng, preview/tệp cùng snapshot/thứ tự/phạm vi |
| S08 | Tệp tĩnh nạp ngay, không spinner giả | Mẫu empty có nhãn | Mẫu error có nhãn | Mẫu disabled có lý do | Component minh họa, link về prototype |

Đăng nhập BTC US-06 core dev theo D-09/D-12 (chưa là UX pilot, chưa chọn dịch vụ mail thật): `/btc/login` hai bước — nhập email rồi “Gửi mã đăng nhập”; bước hai hiện email đã nhập, ô mã 6 số (`inputMode` numeric, `autocomplete=one-time-code`, focus sẵn), nút Đăng nhập, “Gửi lại mã” khóa kèm đếm ngược 60 giây và “Đổi email”. Email lạ cũng sang bước hai (không lộ ai là BTC). Summary lỗi có focus và link tới trường, trạng thái đang gửi/đang xác minh, chờ khi429, mail lỗi báo thử lại; trang toàn màn hai cột (giới thiệu BTC tối màu + form), không dùng header/footer công khai; đã có phiên thì vào thẳng `/btc`, lý do quay lại (hết phiên/đã đăng xuất) hiện thành notice. Thành công sang `/btc`. Khu BTC tách khỏi header/footer người tham dự, dùng AppShell sidebar224 trái theo design system: logo, Sự kiện, Người dùng (chỉ quản trị), nhóm tab của sự kiện đang mở, thẻ tài khoản kèm vai trò Quản trị/Thành viên BTC và Đăng xuất; dưới960 sidebar thành thanh trên cùng. Nội dung có breadcrumb và nút Đọc lại. `/btc` chào người đăng nhập, loading xác minh phiên, rỗng “Chưa được phân công sự kiện”, lưới thẻ event (lịch, địa điểm; quyền chi tiết xem trong Tổng quan) bấm cả thẻ. `/btc/events/{eventCode}` (D-13) có đầu trang chung: chip Sắp diễn ra/Đang diễn ra/Đã diễn ra và Đang nhận/Đã đóng đăng ký, tên, lịch, địa điểm; thanh tab Tổng quan · Người đăng ký · Ban tổ chức · Báo cáo — mục placeholder Check-in đã bỏ khi US-08 tích hợp trực tiếp vào luồng Người đăng ký S05→S06, và mục Báo cáo (S07 `/btc/events/{eventCode}/report`) đã kích hoạt cho US-10/11 với 5 StatCard `BR-12`, bảng đối chiếu theo snapshot (ẩn số liệu khi `503` hoặc thiếu quyền `report`), cùng khối `ReportExportPanel` (tải CSV 4 cột từ snapshot bất biến đã preview, vô hiệu công thức, giữ preview khi `503`/`429` kèm cảnh báo chưa làm mới, khóa nút khi thiếu quyền `export`). Tổng quan: bốn StatCard khi có quyền báo cáo, thẻ “Về sự kiện” (mô tả + lối tắt sang hai tab), thẻ “Lịch và địa điểm” (bắt đầu, kết thúc, múi giờ, địa điểm, trạng thái đăng ký, link trang công khai) và “Quyền của bạn”. `/registrations`: ô tìm tên/email/mã (trễ 300ms, Enter tìm ngay), chip lọc trạng thái, bảng Mã · Người đăng ký (tên + email) · Trạng thái (kèm giờ tham dự) · Đăng ký lúc · Chi tiết, dưới 600px thành thẻ; rỗng “Chưa có ai đăng ký”, không khớp “Không có người phù hợp” + Bỏ lọc; lỗi tải giữ kết quả cũ kèm nhãn chưa làm mới; bộ lọc nằm trên URL và giữ nguyên khi mở `/registrations/{displayCode}` (S06) rồi quay lại. Trên S06 (US-07/08/09): mở trang chỉ đối chiếu, không tự check-in; thiếu quyền `check_in` chỉ hiện ghi chú quyền; có quyền `check_in` hiện nút “Xác nhận check-in” khi `registered` (khóa kèm lý do khi `checked`/`cancelled`), giữ `requestKey` gắn `principalEmail` trong `sessionStorage` để “Đối soát lượt check-in” khi `503`/mất phản hồi sau gửi, tự đọc lại khi `409`, và xóa sạch mọi pending `force:btc-check-in:*`/`force:btc-undo-check-in:*` khi `401`, đăng xuất hoặc đổi người đăng nhập. Khi `checked` và có quyền `undo_check_in`, hiện dialog “Hoàn tác ghi nhận tham dự?”; lý do textarea bắt buộc 1–300 ký tự, Escape hoặc “Giữ trạng thái” không mutation và trả focus, xác nhận thành công về registered và giữ audit check-in cũ. `/team`: danh sách quản trị và thành viên của sự kiện với vai trò và quyền, quản trị có nút sang Người dùng. Trước D-13, trang này là: tiêu đề kèm lịch/địa điểm, bốn StatCard Tổng/Đã đăng ký/Đã tham dự/Đã hủy khi có quyền báo cáo (thiếu quyền hiện ghi chú), bento “Danh sách người tham dự” chờ US-07…09 và quyền của bạn. Tab Danh sách/Check-in/Báo cáo hiện mờ, ghi “Sắp có” tới khi có (D-11 bỏ dải “Bản phát triển” và chữ hư cấu/mã story khỏi giao diện); 401 bỏ dữ liệu và tự chuyển về đăng nhập, 403 “Không có quyền với sự kiện này” không lộ dữ liệu, có link về danh sách. Đăng xuất thu hồi phiên và chặn đọc tiếp. Story mutation sau phải gắn thao tác chờ với principal, không tự gửi lại sau đổi người đăng nhập. Header có link “Ban tổ chức”. Vai trò hiển thị (D-14): Ban tổ chức / Cộng tác viên. `/btc` của Ban tổ chức có nút “+ Tạo sự kiện” → `/btc/events/new`: form tên, mô tả (giữ xuống dòng), bắt đầu/kết thúc `datetime-local` giờ Việt Nam, địa điểm, ô “Mở nhận đăng ký ngay”; lỗi422 summary có focus và link tới trường; tạo xong chuyển tới Tổng quan của sự kiện mới. Cộng tác viên mở trang này thấy “Chỉ Ban tổ chức được tạo sự kiện”, không có form. `/btc/users` (D-12, chỉ Ban tổ chức; thành viên thấy “Chỉ quản trị BTC”, không dữ liệu): danh sách người dùng (tên, email, vai trò, Đã khóa, sự kiện được phân công, nút Sửa); “+ Thêm người dùng” mở form trong trang: email (chỉ đọc khi sửa), họ tên, vai trò Thành viên/Quản trị dạng thẻ chọn, phân công sự kiện bằng checkbox và chip quyền (Xem danh sách luôn bật), ô Khóa tài khoản khi sửa; người đang đăng nhập không tự đổi vai trò/tự khóa. Lỗi 422 hiện summary có focus và link tới trường; lưu xong hiện thông báo và đọc lại danh sách.

## UX US-03/04 đã chọn cho core dev · D-08

Sau create/replay, S02 bàn giao snapshot receipt và mã riêng gồm ID+secret. Snapshot chỉ là kết quả lượt gửi, không giả trạng thái hiện tại. Mã hiện trong ô có label, có sao chép; clipboard bị từ chối thì hướng chọn toàn bộ/sao chép thủ công. Bản giữ trong tab tồn tại qua reload. Checkbox “Tôi đã lưu mã riêng ngoài tab này” mở nút “Đã lưu, xem hồ sơ”; thông báo rõ việc xác nhận không kiểm chứng nơi lưu. Chỉ exchange thành công mới bỏ bản giữ và sang S03. Chưa lưu/đang xử lý/429 thì nút bị khóa với lý do; lỗi mạng/DB giữ mã và focus summary.

S04 `/events/{eventCode}/lookup` là một cột cùng tên sự kiện, một trường password mã riêng (label/helper/error), ErrorSummary và hướng mất mã chưa cấp lại. Trống/sai định dạng có link focus trường; sai quyền thông điệp chung, giữ mã; đang xác minh không gửi lặp,429 khóa trong Retry-After. S01 có link “Tìm lại hồ sơ riêng” kể cả khi đóng nhận; S04 có link xem phiên hiện tại. Chỉ mở S03 sau response exchange hợp lệ.

S03 `/events/{eventCode}/registration` tải GET có cookie và đọc lại sau reload/trở về tab. Hiện event, mã, badge3 state, thời điểm đăng ký và checkedAt nếu có; cancelled không dựng mốc hủy. Nội dung riêng bị bỏ khi tải lại và khi401, có link nhập lại mã riêng. Nút đọc lại/đăng xuất có loading/disabled; lỗi DB/mạng không giả trạng thái hoặc báo đăng xuất xong. Phiên8 giờ không gia hạn khi đọc, đăng xuất thu hồi; mã dùng lại đến reset DB dev. Chưa check-in/BTC/email/QR thật; không có cấp lại mã cũ. Hủy của chủ hồ sơ theo US-05 (dialog xác nhận, đối soát lượt chưa xác định) nằm trong spec US-05.

## Tương tác và microcopy chung

- Link điều hướng, native button hành động; Tab/Enter/Space hoàn thành tác vụ, không phụ thuộc hover/swipe/drag. Đổi route focus h1; lọc chỉ cập nhật live region, không cướp focus/đọc lại bảng.
- Lỗi form giữ trường hợp lệ, focus summary có liên kết trường; undo một trường dùng lỗi tại chỗ và focus trường. Label/helper/error liên kết bằng thuộc tính trợ năng.
- Một dialog: tên/hậu quả/hành động an toàn hoặc lý do, trap focus, nền không tương tác; Escape/đóng giữ nguyên, trả focus nút mở nếu còn. Sau mutation thay nội dung trang, focus kết quả tương ứng.
- Kết quả bằng chữ cạnh nội dung; “Đã đăng ký”, “Đã tham dự”, “Đã hủy” khác nghĩa. “Kiểm tra lại thông tin”; tên2–80/email hợp lệ. “Hủy đăng ký này?” với “Giữ đăng ký”/“Xác nhận hủy”; “Hoàn tác ghi nhận tham dự?” có lý do.
- Mất mạng trước gửi: “Đang mất kết nối. Chưa thể cập nhật trạng thái.” Timeout sau gửi: “Chưa xác định kết quả”, đối soát rồi retry. Thiếu quyền: “Bạn chưa có quyền thực hiện thao tác này.” Không dùng lời “đã gửi email/đã đồng bộ/đã quét camera” khi chưa thực hiện.
- Duplicate/sai quyền riêng dùng thông điệp an toàn/hỗ trợ; không kế thừa nút mở vé cũ từ email/MSSV. Chữ trong prototype cũ về mã tra cứu không thay contract quyền riêng.
- Bàn phím/focus,360px,zoom200%, wrap mã/email, reduced motion và contrast phải kiểm tra trên phần code thay đổi. Mẫu HTML không chứng nhận WCAG hoặc chất lượng vận hành.

## Prototype đang giữ và DX-01…08 còn mở

Mở [[docs/03-ui-ux/prototypes/index.html|Bản tương tác]] hoặc [[docs/03-ui-ux/prototypes/components.html|Component gallery]]. Bảy tệp được giữ từ workspace `ux-Chuyende3-2026-11-18`, gồm ba mockup tĩnh có trạng thái bổ sung; bản `.working/prototype/` trùng lặp và demo Cream/Green/Lime của BID đã vào archive.

Prototype dùng RAM; reload/reset khôi phục **7 fixture**, “Dữ liệu rỗng” chỉ phục vụ thử. Không backend, email, camera, phiên, membership hoặc audit bền vững. Ngày26/11, tên Lan/Minh và `example.test` là dữ liệu minh họa, không thông báo VSC hoặc người nghiên cứu thật.

| ID | Mã hiện có tại `prototypes/app.js` | Khác core / story cần xử lý |
| --- | --- | --- |
| DX-01 | registerView/registrationSubmit bắt buộc MSSV 3–20 chữ/số | Core tên/email; OQ-03 trước thêm trường/regex; US-02 |
| DX-02 | CAPACITY=6, counts/cancelRegistration có waitlist và tự đôn; 4 registered +2 checked lấp6 chỗ | Core ba state; OQ-04/05 chốt capacity/thứ tự/cạnh tranh/đăng ký lại; US-01/02/05/10 |
| DX-03 | lookupSubmit tìm displayCode/MSSV | Không là quyền riêng; AD-5/US-04 cần luồng an toàn |
| DX-04 | Duplicate lộ mã/nút mở hồ sơ; so trùng bỏ cancelled | BR-03/05: không lộ hồ sơ cũ, unique gồm đã hủy; US-02/04 |
| DX-05 | csvText7 cột, counts thêm waitlist | Core 4 cột/3 state; OQ-08; US-10/11 |
| DX-06 | generateQrSvg dựng hoa văn hash, simulate-scan chọn fixture | Chưa encoder/decoder/camera được kiểm chứng; QR ngoài core, không gọi vé quét được |
| DX-07 | Timeline timestamp fixture/giờ máy cục bộ | Không là audit server; US-09 cần actor/time/reason cùng transaction |
| DX-08 | Switch role/network/permission, RAM một tab | Chưa auth/persist/concurrency/loading/timeout/commit recovery; US-03/06/08/09 cần kiểm tra thật |

US-01…05/10/11 có mô phỏng nhưng lệch phạm vi; US-07…09 chỉ fixture; US-06 chưa login. Đối chiếu story ở AC và Data/API trước kế thừa HTML. Đợt tinh gọn **không sửa logic demo hoặc đóng DX**.

## Bốn bài thử và cách ghi nhận

Core dev US-01/02 đã triển khai riêng tại `/events/force-dev` và `/events/force-dev/register`; HTML archive/prototype không được đổi logic hoặc đóng DX. DX-01/02/04/07/08 liên quan create được tránh bằng form tên/email, không capacity/waitlist, duplicate an toàn, thời điểm server và PostgreSQL thật. Kết quả create giữ nhãn trung tính “Đã đăng ký”; US-03/04 đọc lại có quyền theo phần UX D-08 ở trên, chưa hủy US-05.

`tests/e2e/registration.spec.ts` là bằng chứng thực thi cho focus h1/summary/link lỗi, giữ form, disabled khi đóng, offline trước gửi, mất phản hồi sau commit, reload/replay cùng command,429 giữ pending và timeout/double click. Kiểm tra reflow360px và khung640px (tương đương giảm viewport1280px ở zoom200%); không coi đây là kiểm chứng mọi browser/thiết bị hoặc chứng nhận WCAG. Token/contrast và màn hình cụ thể tiếp tục kiểm tra khi render.

Điều hướng qua link S01/S02 có live status “Đang tải trang…” khi Next đang chờ RSC; không thêm loading boundary làm mất404 thật. Hai trường form có required semantics, giữ noValidate để summary và liên kết trường xử lý lỗi nhất quán.

Pending command chỉ ở sessionStorage của tab; lỗi đọc pending phải chặn lượt mới, không tự bỏ qua kết quả chưa xác định. POST503,403/STATE_CONFLICT và receipt sai cấu trúc giữ nguyên lượt để đối soát. Rời form khi phản hồi chưa về không xóa pending; quay lại/reload vẫn replay được, kể cả khi sự kiện đã đóng nhận. Receipt hợp lệ được giữ cùng command dưới handoff trước bỏ pending; lỗi lưu handoff giữ pending để replay. Chỉ sau xác nhận đã lưu mã ngoài tab và exchange thành công mới bỏ handoff. Kết quả và thông báo luôn nêu giới hạn người dùng cần biết, không đưa tên story hoặc chi tiết workflow vào hành trình.

1. UJ-01: S01→S02 gửi trống/sai rồi tên/email giả; S03 phân biệt đăng ký/tham dự; thử lại email chuẩn hóa. Fixture hiện đủ chỗ nên lượt mới vào waitlist; dùng dữ liệu rỗng để quan sát nhánh khác, không gọi đó là core đã đúng.
2. UJ-02: tìm FORCE-001 trong demo→S03; mở hủy, Escape, mở lại xác nhận; xem cùng state trên danh sách; cancelled không check-in. Quyền demo khác quyền sản phẩm.
3. UJ-03: S05/S06 tìm registered, đối chiếu rồi check-in hai lần; thử FORCE-004 đã hủy/không tên/mất mạng/quyền; FORCE-002 đã checked để undo lý do trống/hợp lệ. Quét chỉ chọn mẫu, không thử tốc độ camera hoặc nhiều máy.
4. UJ-04: sau hủy/check-in đối chiếu S07, preview/CSV và trường hợp rỗng/không quyền; mã hiện7 cột khác core 4. Reset để chạy lại.

Buổi thử thật ghi vai trò/tác vụ/thiết bị/điều kiện, tự hoàn thành hay cần trợ giúp, lỗi/thời gian/lời nói thực tế và đề xuất. Tách quan sát với diễn giải; không gán sẵn tỷ lệ thành công hoặc tự tạo cảm xúc. Kết quả DB/API/persistence chỉ được nhận sau khi có harness thật chạy.
