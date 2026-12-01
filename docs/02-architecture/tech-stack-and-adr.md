---
title: Force — Stack và quyết định kiến trúc
status: active
approval: pending
updated: 2026-12-01
tags: [force, architecture, adr]
---

# Stack và AD

## Trạng thái công nghệ

Ngày 27/11 người dùng cho biết chưa chọn stack và muốn đề xuất đơn giản. **Next.js App Router + TypeScript + PostgreSQL** là candidate kế thừa bản nháp đó. Chưa có phiên bản ứng dụng, manifest, lockfile, framework, ORM/driver, auth provider hoặc hosting được chốt. Node/Python/uv của tooling BMAD không phải stack sản phẩm.

Lý do đề xuất: UI/server cùng TypeScript chia sẻ DTO; một server và một DB giảm phối hợp vận hành; DB có unique/transaction cho cạnh tranh. Đây là lý do thiết kế, không phải dữ kiện năng lực nhóm hoặc kết quả khảo sát. SPA + backend riêng vẫn hợp lý nếu nhóm có kinh nghiệm phù hợp; phải cân nhắc thêm API/auth/deploy. Chưa chọn microservices, browser ghi DB trực tiếp hay static export cho nghiệp vụ server.

Nguồn kỹ thuật được bản kiến trúc cũ ghi đã đọc ngày 27/11, **chưa kiểm tra lại trong lần tinh gọn**: [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [authentication](https://nextjs.org/docs/app/guides/authentication), [deployment](https://nextjs.org/docs/app/getting-started/deploying), [Node release](https://nodejs.org/en/about/previous-releases), [PostgreSQL constraints](https://www.postgresql.org/docs/18/ddl-constraints.html), [isolation](https://www.postgresql.org/docs/18/transaction-iso.html), [version policy](https://www.postgresql.org/support/versioning/). Khi đóng OQ-02 phải kiểm tra nguồn chính thức hiện hành, chọn nhánh được hỗ trợ/tương thích và pin phiên bản thật; chưa gọi candidate là build tái lập được.

## AD-1…8 — Toàn bộ vẫn là đề xuất

Mỗi AD giữ ID và bất biến; trạng thái “được chấp nhận cho story nào” phải ghi vào [[docs/05-execution/decision-log|Decision log]]. Lý do “tránh” dưới đây giải thích phương án không dùng trong candidate, không phải quyết định loại bỏ đã được nhóm duyệt.

| ID / áp dụng | Quy tắc đề xuất | Lý do / phương án tránh |
| --- | --- | --- |
| **AD-1** · E-01…03, FR-02…12 | Một ứng dụng phân lớp; Registration sở hữu state, Attendance dùng cùng hồ sơ, Reporting chỉ đọc; UI/transport không ghi DB trực tiếp | Tránh mỗi epic có danh sách và số đếm riêng; chưa tách microservices |
| **AD-2** · FR-02/03/04/06/09/10/11 | Ba state, uniqueness event/email gồm đã hủy; domain và DB cùng bảo vệ. ID nội bộ, displayCode và secret khác nghĩa; checkedAt/version theo contract | Tránh state/chuẩn hóa khác nhau giữa màn hình; không suy MSSV/pending/waitlist từ demo |
| **AD-3** · FR-02/03/06/09/10, NFR-02/03 | Quyền hiện tại → receipt → version/state → mutation. Cùng scope/key/payload replay không ghi lại; khác payload conflict. Hồ sơ + audit + receipt commit nguyên tử, giao dịch ngắn, không gọi dịch vụ ngoài | Tránh race, cộng lặp, mất audit và retry thành đăng ký mới; không chỉ khóa nút/SELECT trước INSERT |
| **AD-4** · FR-07…12, NFR-01/05 | Principal BTC từ auth adapter, membership/event cấp read/check_in/undo_check_in/report/export; mọi query/command kiểm tra trước truy cập dữ liệu | Tránh tin role/event client hoặc toolbar. Phiên hết hạn từ chối, không tự replay command khi đổi principal |
| **AD-5** · FR-03…06 | Candidate secret ngẫu nhiên mật mã 256 bit do client sinh trước gửi, body HTTPS, DB lưu hash. Replay create phải khớp secret/payload. Exchange lấy cookie HttpOnly/Secure của một hồ sơ; rate-limit create/exchange; không fallback công khai | Tránh dò mã/email/MSSV, rò bí mật qua duplicate; mất secret chờ OQ-06. Không đưa secret vào URL/log/CSV/cache công khai |
| **AD-6** · mọi story | Contracts chung, validation server; UTC/ISO 8601, UI giờ Việt Nam; GET không đổi state; mutation chống CSRF theo session; lỗi an toàn có code/requestId/fieldErrors | Tránh DTO/lỗi tự phát và coi timeout là chắc chắn chưa lưu; không queue offline |
| **AD-7** · FR-11/12 | Summary từ một snapshot DB; server kiểm tra/log cấp quyền export; snapshot rows/phạm vi/thời điểm bất biến, preview và CSV cùng serializer; đổi phạm vi/làm mới tạo snapshot mới | Tránh query lại lúc tải khiến tệp khác preview; snapshot không secret, CSV vô hiệu công thức |
| **AD-8** · NFR-05/06 | Dev/test/pilot và credential riêng; fixture khi OQ còn mở; migration versioned theo story, DB quyền tối thiểu; log an toàn; backup và thử restore trước pilot | Tránh dùng fixture như dữ liệu thật hoặc deploy không khôi phục được; OQ-08/09/10 chốt retention/hosting/quy mô/người vận hành |

Contract chi tiết có thẩm quyền tại [[docs/02-architecture/data-and-api-contracts|Data/API]]; chiều phụ thuộc tại [[docs/02-architecture/module-boundaries|Module boundaries]]. Không giữ bản spine và bản giải thích thứ hai ngoài các tệp này.

## Điều kiện bootstrap

Đóng OQ-02 và chọn scope/story/rule/AD cho vòng dev → chọn starter tối thiểu → pin runtime/dependency vào manifest và lockfile → khai báo và chạy lệnh lint/typecheck/test/build thực tế → ghi kết quả/giới hạn. Không tạo toàn bộ schema trước US-01. Auth library và cấp membership chờ OQ-02/07 trước US-06; không tự xây hệ thống mật khẩu.

ORM, index phụ trợ, phân trang và ngưỡng hiệu năng được chọn theo truy vấn/quy mô tại story cần chúng; không trì hoãn uniqueness, quyền hoặc tính nguyên tử để chờ tối ưu. Retention receipt/secret/session, backup cadence/RPO/RTO, SLO, chi phí và hosting vẫn chờ OQ-06/08/09/10.
