---
title: Force — Pha chuẩn bị triển khai
status: active
updated: 2026-12-25
tags: [force, execution]
---

# Pha hiện tại

**Trạng thái hiện hành (24/12/2026) — Nền tảng Force EMS 3 Actor chạy live trên Cloud.** Từ core dev US-01…04 ban đầu (D-05…08) và US-06…11 (D-09…14), dự án đã hoàn thiện toàn diện trên nhánh `feat/event-platform-ui` và chuyển sang nhánh `main` (bản `main` cũ được lưu ở nhánh `outdatev1`):

- **EMS 3 Actor & Đa vai trò (D-18…20):** Admin (`/admin`), Câu lạc bộ chủ quản (`/btc`), Sinh viên (`/me`), đăng nhập hợp nhất mật khẩu `scrypt` (`/login`), cô lập dữ liệu theo CLB (`club_memberships`: `lead` / `coordinator` / `staff`), 8+ quyền sự kiện (`src/domain/rbac.ts`), Q&A, báo cáo vi phạm, yêu thích, chứng nhận điện tử PDF, thông báo trong app.
- **Danh bạ 21 CLB VKU, Tài liệu/Thể lệ PDF & Cuộc thi đa hình thức (D-21):** migrations `010`, `012`, `013`; `/clubs` & `/clubs/[slug]` với ảnh local tối ưu tại `public/images/clubs/`; tệp thể lệ PDF (`category='policy'`); 5 cuộc thi đa hình thức + quyền `judge` cho Giám khảo (tái sử dụng `event_memberships`).
- **Vé điện tử gửi Email thật qua Resend (D-22):** migration `014`; inline CID QR PNG + vé PDF vector QR (không thêm dependency ngoài); theo dõi trạng thái `ticket_email_status` và gửi lại từ BTC. Tên miền gửi thật **`mail.force.ap.vn`** đã xác minh DKIM/SPF/DMARC (`Verified` trên Resend, đã kiểm chứng gửi thật tới Gmail với `messageId` thực).
- **Cloud Production (D-23):** migration `015` (lưu `file_data bytea` trong PostgreSQL cho tài liệu/thể lệ); triển khai trên **Vercel** (`sin1` Singapore, `Node 24.x`, tắt SSO protection cho demo) kết nối **Supabase `force-events`** (`ap-southeast-1` Singapore, Postgres 17.12, IPv4 Supavisor pooler `:6543`, role tối thiểu `force_app`, đã bật RLS & thu hồi quyền `anon`/`authenticated`). Live tại `https://force-delta.vercel.app` (tên miền `force.ap.vn` đã trỏ DNS `A`/`CNAME` trên BKNS, đang chờ Vercel cập nhật PSL `.ap.vn`).
- **Kiểm chứng gần nhất (25/12/2026):** `D-25` tích hợp AI bổ trợ (**`AI-01` Campus Assistant** & **`AI-02` Event Summary** qua Google Gemini `gemini-3.5-flash-lite`, cache `contentHash`, không lộ API key/PII; xem [ai-integration-scope.md](../02-architecture/ai-integration-scope.md)); `npm run lint` (0 lỗi), `npm run typecheck` (0 lỗi), `npm test` (**12/12 file, 163/163 unit test qua**), `npm run build` sạch. Commit trước `59046ec` khôi phục Poster UI năng động kèm 11 SVG artwork mới (`D-24`) và hoàn thiện **36/36 tài liệu VKU Agile PM Syllabus** cùng Slide báo cáo tương tác (`presentation/index.html`, `Force-Final-Presentation.pdf`) + [bản đồ đối chiếu](checklist-evidence-map.md). Live Vercel HTTP 200 tại `/`, `/clubs`, `/events/vku-hackathon-2026`, `/login`, `/btc`, `/admin` và tải PDF thể lệ từ Supabase (`940 bytes`, `%PDF-`).

> **Giới hạn hiện tại:** Vẫn dùng bộ dữ liệu mẫu trình bày (`npm run db:demo`). Chưa có xác nhận hợp tác/nghiệm thu chính thức từ VSC và các câu hỏi mở `OQ-01…10` vẫn giữ mở cho pilot dữ liệu thật. [Hướng dẫn khu BTC](btc-guide.md), [Audit & Kiến trúc EMS 3 Actor](ems-3-actor-audit-and-architecture.md), [Bàn giao/resume](team-handoff.md) và [README](../../README.md) giữ cấu hình/lệnh thực tế.

## Ba mức công việc

| Mức | Có thể bắt đầu khi | Giới hạn hiện tại |
| --- | --- | --- |
| UI/miền với fixture | Chọn story và ghi giả định rõ | Dùng hướng UX hiện hành, đối chiếu DX; chưa dữ liệu/auth/email/QR/camera thật |
| Core môi trường dev | Chốt scope/BR/AD của story; OQ-02 stack/starter; khóa contract và UX liên quan | Pin dependency/lệnh thực; không gọi dev là client pilot |
| Pilot/VSC/dữ liệu thật | Có xác nhận client, quyền/nghiệp vụ/dữ liệu và điều kiện vận hành trong OQ tác động | Hiện chưa đủ bằng chứng đóng các OQ; không tự công khai/thu dữ liệu thật |

## Thứ tự giá trị và dependency

- **E-01:** sinh viên đăng ký/biết trạng thái — US-01→02→03→04→05.
- **E-02:** BTC đối chiếu tại cửa — US-06 phụ thuộc US-02, rồi07→08→09.
- **E-03:** tổng hợp/xuất — US-10 phụ thuộc US-08, US-11 phụ thuộc US-10. US-10 không cần chờ undo US-09.

Đây là dependency tối thiểu của story; có thể triển khai tuần tự E-01→E-02→E-03 để giảm phối hợp. Không chia sprint thành phân tích→code→test hoặc database→API→UI. Bootstrap tối thiểu ở US-01 sau chốt stack; Event ở01, Registration/receipt/audit ở02, membership ở06.

## Việc cần chốt tiếp

1. US-01…04 đã qua kiểm chứng/review kỹ thuật; nhóm tiếp nhận nhánh dev và quyết định PR/merge theo bằng chứng. Story tiếp theo theo dependency là US-05, còn backlog: chốt scope dev/BR-06/OQ-05 và spec trước triển khai; không bootstrap lại ứng dụng. Vai trò TV01 theo hồ sơ cũ không tự xác lập Product Owner hoặc người duyệt nghiệp vụ VSC.
2. OQ-03/04/05 vẫn chặn dùng thật; cờ nhận đăng ký và dữ liệu hư cấu của dev không thay quyết định nghiệp vụ. Không dùng ngày 26/11/CAPACITY6 làm cấu hình thật hoặc mở toàn bộ backlog cùng lúc.
3. US-03/04 đã khóa UX/Data/API dev theo D-08: tự lưu mã, mất mã chưa cấp lại, phiên8 giờ/đăng xuất thu hồi. Trước US-06 hoàn thiện đăng nhập BTC và contract/quyền; không áp vòng đời owner dev cho pilot. [[docs/05-execution/tasks-checklist|Checklist]] giữ task và phạm vi file.

Owner OQ hiện là đề nghị, chưa lời nhận việc. Hồ sơ10 thành viên ở archive (`docs/team/Members.md`); phân công implementation/lane hiện **chưa có**, không suy từ nhiệm vụ nghiên cứu tuần2. Không tự cập nhật GitHub Board.

## Giao việc cho coding agent

```text
Dùng bmad-build làm [US-ID / tên] thuộc force-core-2026-11-27.
Đọc AGENTS.md và docs/00-index.md, rồi đúng story/dependency/BR trong
docs/01-product/acceptance-criteria.md; dòng traceability liên quan trong
docs/01-product/evidence-and-traceability.md.
Đọc AD được chấp nhận, Data/API, module boundaries và đúng surface UX.
Phạm vi: [fixture / core dev / pilot + quyết định có nguồn].
OQ đã đóng: [ID + nguồn]; còn mở: [ID + cách giới hạn].
Stack/phiên bản/manifest: [quyết định bootstrap hoặc đường dẫn thật].
Lane và file được sửa: [phạm vi đã nhận]; không đổi shared contract đơn phương.
Đối chiếu DX-01…08 trước kế thừa HTML. Chỉ làm story được giao.
Chứng minh từng AC; báo phần chưa đạt và lệnh kiểm tra thực tế.
Không tự thêm MSSV, QR, waitlist, email, thanh toán hoặc offline sync từ demo.
```

Sau làm dùng [[docs/04-engineering-rules/security-and-dod|DoD]], cập nhật đúng task/contract/decision đã thay đổi. Nếu story còn quá rộng, dùng BMAD spec/splitting theo giá trị và giữ ID, không sinh PRD/architecture/vault song song mới.
