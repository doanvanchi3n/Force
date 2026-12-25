---
title: Force — Báo cáo Tổng hợp Nội dung Hiện vật Cuối kỳ (Tuần 1–6 / 36 mục Syllabus)
status: active
scope: force-core-2026-11-27
updated: 2026-12-25
tags: [force, report, final-deliverables, syllabus, week-1-6]
---

# Báo cáo Tổng hợp Nội dung Hiện vật Cuối kỳ — Dự án Force (Tuần 1–6)

Tài liệu này trình bày **đầy đủ nội dung chi tiết thực tế** của toàn bộ **6 tuần / 36 mục checklist** theo [VKU Agile Project Management syllabus.md](../../VKU%20Agile%20Project%20Management%20syllabus.md), để người chấm có thể đọc trực tiếp trong một tệp duy nhất mà không cần mở từng file con, đồng thời vẫn gắn liên kết đối chiếu tới tệp nguồn ở đầu mỗi mục.

> **Lưu ý về cách đối chiếu tệp nguồn & không lặp bảng chấm điểm:**
> - Bảng chấm điểm trạng thái ngắn gọn nằm riêng tại [syllabus-audit-week-1-6.md](syllabus-audit-week-1-6.md); báo cáo này **không lặp lại bảng trạng thái tổng đó** mà đi thẳng vào **nội dung chi tiết** của từng hiện vật.
> - Sau khi PR `#68` (`6b9ba01`), PR `#69` (`71db5d1`) và PR `#67` (`b0307df`) được hợp nhất, ngày **24/12/2026** commit `57cc837` đã chuyển nhánh `feat/event-platform-ui` (nền tảng EMS 3 Actor, migration `001`–`015`, live Vercel/Supabase) lên `main`. Do đó, một số tài liệu nháp Tuần 5–6 của mốc `force-core-2026-11-27` hiện được lưu an toàn trong **lịch sử Git** (`71db5d1`, `b0307df`) thay vì nằm trực tiếp trên cây thư mục HEAD (`35f89ea`). Báo cáo này chỉ dùng link Markdown tương đối cho các tệp **đang tồn tại trên cây thư mục hiện hành**; các tệp thuộc lịch sử Git hoặc archive được ghi rõ đường dẫn + commit/tar để truy xuất chính xác.

---

## Thông tin Dự án & Phạm vi

| Thuộc tính | Nội dung thực tế |
| --- | --- |
| **Tên dự án / Namespace lõi** | **Force** (`Chuyende3`) — namespace yêu cầu **`force-core-2026-11-27`** |
| **Đề tài học phần** | Website hỗ trợ đăng ký và quản lý tham dự sự kiện cho câu lạc bộ sinh viên |
| **Quy mô nhóm** | **10 thành viên** (`TV01`–`TV10`): Doãn Văn Chiến (`TV01`, leader), Huỳnh Văn Lợi (`TV02`), Huỳnh Thanh Thuận (`TV03`), Nguyễn Ánh Kim Ngân (`TV04`), Nguyễn Nhã Quỳnh Nhi (`TV05`), Lê Quang Anh (`TV06`), Hoàng Phan Hà (`TV07`), Võ Đình Minh Đức (`TV08`), Phạm Nguyễn Phú Trọng (`TV09`), Nguyễn Đức Phúc (`TV10`) — nguồn `docs/team/Members.md` (archive `vault-before-2026-12-01.tar.gz`) |
| **Client tiềm năng** | Câu lạc bộ Kỹ năng VKU (**VSC**) — *chưa có xác nhận hợp tác chính thức hoặc người duyệt nghiệp vụ từ VSC* |
| **Mốc chuẩn báo cáo** | Core dev `force-core-2026-11-27` tại PR `#69` (`71db5d1`, 21/12/2026, sửa lỗi `1543f59` trên nền `c8be2ce` sau PR `#64` `US-11`): **Next.js `16.4.6` + React `19.3.1` + TypeScript `5.9.3` + PostgreSQL `16.16` (`pg` `8.23.1`) + Mailpit `v1.21`**, **7 migration SQL (`001`–`007`)**, **11 US / 36 AC / 14 BR**, kiểm thử `typecheck` pass, `120/120` unit, `86/86` integration, `62/62` E2E trên `force_test:55433` |
| **Giới hạn dữ liệu & nghiệp vụ** | Toàn bộ phần mềm lõi trong báo cáo sử dụng **dữ liệu hư cấu** (`example.test` / `example.com`). Các câu hỏi mở **`OQ-01…10`** đều đang mở; **chưa có pilot dữ liệu thật, chưa có baseline KPI tại VSC và chưa có UAT với người dùng VSC** |
| **Cập nhật mở rộng sau mốc core (24/12/2026)** | Trên nhánh hiện hành (`main` / `57cc837` → `35f89ea`), nhóm đã triển khai thêm bản mở rộng **Force EMS 3 Actor** (Admin/CLB/Sinh viên, danh bạ 21 CLB VKU, tài liệu/thể lệ PDF `bytea`, cuộc thi đa hình thức + vai trò `judge`, vé điện tử Resend `mail.force.ap.vn`, migration `008`–`015`, chạy live tại `https://force-delta.vercel.app` + Supabase `ap-southeast-1`, `156/156` unit test). Tuy nhiên dữ liệu trình bày vẫn là **dữ liệu mẫu (`npm run db:demo`)**, chưa phải dữ liệu thật VSC và `OQ-01…10` vẫn giữ mở — xem [current-sprint-or-phase.md](current-sprint-or-phase.md) và [README.md](../../README.md) |
| **Nguồn điều hướng chính** | [docs/00-index.md](../00-index.md), [decision-log.md](decision-log.md), [syllabus-audit-week-1-6.md](syllabus-audit-week-1-6.md) |

---

## Tuần 1 — Discover & Validate (Mục 1 → 6)

> **Ranh giới trung thực của Tuần 1:** Toàn bộ khảo sát và đề xuất Tuần 1–2 mang nhãn `evidence_status: imported-unverified`. Chưa có xác minh trực tiếp với đại diện VSC, chưa có bảng đáp án thô từng người trong repo, và các con số như `>60%`, `50% no-show`, `<3s/5s` chỉ là giả định/ước đoán ban đầu — **không được dùng làm cam kết KPI**.

### Mục 1. Opportunity Backlog (ít nhất 3 bài toán ứng viên)

- **Nguồn đối chiếu:** `docs/01-product/opportunity-backlog.md` (Git commit `71db5d1`, PR `#69`), [docs/_archive/README.md](../_archive/README.md) (`docs/discovery/results/Week-1/TV01.md`…`TV10.md` trong `vault-before-2026-12-01.tar.gz`), [decision-log.md](decision-log.md) (`D-01`).

#### 1.1. Bảng 6 hướng/bài toán ứng viên rút từ archive Tuần 1

| Mã | Tên bài toán / hướng ứng viên | Nguồn archive / thành viên | Đối tượng & vấn đề chính được nêu | Mức bằng chứng | Quyết định theo `D-01` & `force-core-2026-11-27` |
| --- | --- | --- | --- | --- | --- |
| **OPP-01** | **Đăng ký, chống trùng & đồng bộ danh sách đăng ký/tham dự sự kiện CLB** | `W1-TV01.md` (`Done`, 07/11); `W1-TV07.md` (`Review`, 08/11); `W1-TV10.md` (`Done`, 07–09/11) | Danh sách đăng ký và tham dự tách rời; nhiều người cùng sửa Google Sheets gây lệch/mất bản ghi; đăng ký lặp/sai/thiếu; SV không biết đã được ghi nhận chưa | Giả thuyết (nguồn công khai `SRC-TV01-01…04`; chưa khảo sát VSC ở Tuần 1) | **CHỌN VÀO LÕI (`FR-01…05`, `FR-08`):** 1 danh sách tập trung, 3 trạng thái (`registered`, `checked`, `cancelled`), chống trùng theo `(event, normalizedEmail)` (`US-01…04`, `US-07`) |
| **OPP-02** | **Ghi nhận tham dự (check-in) & tra cứu ngoại lệ tại cửa** | `W1-TV01.md`, `W1-TV03.md` (10/11, `Todo`), `W1-TV07.md`, `W1-TV10.md` | Điểm danh giấy hoặc `Ctrl+F` trên Sheets gây hàng chờ, nhầm/sót người, khó xử lý khi không thấy tên hoặc ghi nhận nhầm (`TV03` ước `<3s/SV`, `TV10` ước `<5s/SV` — không kế thừa thành KPI) | Giả thuyết (không có phép đo thời gian thực tế) | **CHỌN PHẦN ĐỐI CHIẾU & CHECK-IN THỦ CÔNG (`FR-09`, `FR-10`):** Check-in nguyên tử 1 lần và hoàn tác có lý do/audit (`US-08`, `US-09`); hoãn QR camera & offline |
| **OPP-03** | **Tổng hợp số liệu & xuất báo cáo sau sự kiện** | `W1-TV01.md`, `W1-TV03.md`, `W1-TV07.md`, `W1-TV10.md` | Mất công đối chiếu danh sách đăng ký và có mặt để lập báo cáo/minh chứng (`TV10` ước 2–3 giờ hoặc 1–2 ngày — chưa có log/baseline) | Giả thuyết (chưa có mẫu báo cáo chính thức VSC) | **CHỌN PHẦN TỔNG HỢP & XUẤT CƠ BẢN (`FR-11`, `FR-12`):** Đối chiếu snapshot `BR-12` và CSV 4 cột (`US-10`, `US-11`); hoãn mẫu điểm rèn luyện/chứng nhận riêng (`OQ-08`) |
| **OPP-04** | **Xử lý vắng mặt không báo (no-show), hủy có hạn & sức chứa / waitlist** | `W1-TV01.md`, `W1-TV07.md`, `W1-TV10.md` | Vắng không báo, hạn hủy 24h, giới hạn sức chứa và danh sách chờ tự đôn chỗ | Giả thuyết (chưa đo tại VSC) | **CHỈ GIỮ PHẦN HỦY (`FR-06`, `US-05`):** Chủ hồ sơ hủy `registered` → `cancelled`. **Hoãn** sức chứa, waitlist tự đôn và hạn hủy 24h (`OQ-04`, `OQ-05`) |
| **OPP-05** | **Tự động gửi vé điện tử qua Email & quét mã QR check-in** | `W1-TV01.md`, `W1-TV03.md`, `W1-TV07.md`, `W1-TV10.md` | Gửi vé có mã QR tự động qua email (cảnh báo Mail Merge dễ lỗi/Spam, QR có thể gửi hộ) | Giả thuyết / ngoài core | **HOÃN khỏi core `27/11`:** Thay bằng mã biên nhận riêng (`US-03/04`) và check-in tay. *(Mốc mở rộng `D-21/22` 24/12/2026 mới thêm vé QR + Resend.)* |
| **OPP-06** | **Hệ thống quản lý toàn bộ CLB, tài chính, bán vé, SSO trường, AI khuôn mặt, app native, chat nội bộ** | `W1-TV01.md` (phản biện *"Quản lý CLB quá rộng"*), `W1-TV07.md`, `W1-TV10.md` | Gom quá nhiều nghiệp vụ vượt khung thời gian học phần | Không có bằng chứng nhu cầu | **LOẠI ngay từ `D-01` & MVP** theo non-goals trong [overview.md](../01-product/overview.md) |

#### 1.2. Kiểm kê đầy đủ 10 tệp thành viên Tuần 1 trong archive

| Thành viên | Tệp archive | Trạng thái frontmatter | Số dòng | Nội dung thực tế |
| --- | --- | --- | ---: | --- |
| TV01 — Doãn Văn Chiến | `Week-1/TV01.md` | `Done` | 182 | Đầy đủ: đề xuất VSC, phản biện thu hẹp từ *"Quản lý CLB"*, 5 vấn đề giả định, 5 nguồn `SRC-TV01-01…05`, 7 giả định `A01…A07` |
| TV02 — Huỳnh Văn Lợi | `Week-1/TV02.md` | `Todo` | 38 | Template khung chưa điền (`Client / đề tài: Chưa xác định`) |
| TV03 — Huỳnh Thanh Thuận | `Week-1/TV03.md` | `Todo` | 56 | Bản sơ bộ 10/11/2026: cùng đề tài VSC, nhấn mạnh check-in giấy/QR `<3s/SV` |
| TV04 — Nguyễn Ánh Kim Ngân | `Week-1/TV04.md` | `Todo` | 38 | Template khung chưa điền |
| TV05 — Nguyễn Nhã Quỳnh Nhi | `Week-1/TV05.md` | `Todo` | 38 | Template khung chưa điền |
| TV06 — Lê Quang Anh | `Week-1/TV06.md` | `Todo` | 38 | Template khung chưa điền |
| TV07 — Hoàng Phan Hà | `Week-1/TV07.md` | `Review` | 210 | Đầy đủ: cùng đề tài VSC, bổ sung sức chứa/waitlist, phân quyền BTC, 6 giả định `G01…G06` |
| TV08 — Võ Đình Minh Đức | `Week-1/TV08.md` | `Todo` | 38 | Template khung chưa điền |
| TV09 — Phạm Nguyễn Phú Trọng | `Week-1/TV09.md` | `Todo` | 38 | Template khung chưa điền |
| TV10 — Nguyễn Đức Phúc | `Week-1/TV10.md` | `Done` | 116 | Đầy đủ: cùng đề tài VSC, quy mô 50–150 SV, lỗi Mail Merge, no-show & hủy 24h, báo cáo 2–3 giờ/1–2 ngày |

- **Khoảng trống trung thực:** `6/10` tệp Tuần 1 là template khung (`Todo`), và `4/10` tệp có nội dung đều hướng tới cùng một client tiềm năng là **VSC** (chưa có ≥ 3 đề tài/client độc lập hoàn toàn khác lĩnh vực). Lý do `D-01` (10/11/2026) chọn đề tài `TV01` là do các bài khác chưa cập nhật kịp để lựa chọn.

---

### Mục 2. Problem Statement

- **Nguồn đối chiếu:** `docs/discovery/results/Week-2/TV07.md` (archive `vault-before-2026-12-01.tar.gz`, 263 dòng), [overview.md](../01-product/overview.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md).

**Phát biểu vấn đề (từ `W2-TV07.md` §5):**
> Người phụ trách đăng ký và check-in trong ban tổ chức sự kiện có thể gặp khó khăn khi duy trì danh sách người tham gia nhất quán từ lúc nhận đăng ký, cập nhật thay đổi đến khi check-in. Trong khảo sát `TV04`, **6/8** người từng gặp đăng ký trùng, **5/8** từng gặp thông tin sai/thiếu và **3/8** từng gặp lệch phiên bản danh sách. Ở khảo sát `TV05`, **3/6** sinh viên từng không tìm thấy tên khi check-in. Những kết quả này cho thấy đây là vấn đề đáng nghiên cứu thêm, nhưng **chưa xác định được nguyên nhân nhân quả** và **chưa chứng minh tình trạng này xảy ra tại VSC**.

| Thành phần Problem Statement | Mô tả chi tiết |
| --- | --- |
| **Người gặp vấn đề** | Người phụ trách đăng ký, quản lý danh sách và check-in trong BTC; sinh viên tham gia là nhóm liên quan |
| **Thời điểm xảy ra** | Khi nhận đăng ký, cập nhật/hủy, chuẩn bị danh sách và đối chiếu check-in tại cửa |
| **Vấn đề (`P-01…P-04`)** | **`P-01`:** nhất quán & độ chính xác danh sách (trùng/sai/lệch phiên bản); **`P-02`:** đối chiếu đăng ký, hủy & tham dự tại cửa; **`P-03`:** công sức tổng hợp báo cáo sau sự kiện; **`P-04`:** sinh viên khó tìm lại xác nhận & trạng thái cá nhân |
| **Ảnh hưởng có thể có** | BTC phải dò và đối chiếu thủ công; sinh viên có thể gặp khó khăn khi xác nhận tên tại bàn check-in |
| **Phần chưa rõ / ngoài kết luận** | Nguyên nhân gốc, tần suất, mức ảnh hưởng thực tế tại VSC; chưa kết luận bắt buộc cần website riêng, QR duy nhất, MSSV hay tích hợp điểm rèn luyện |

---

### Mục 3. Target User / Persona

- **Nguồn đối chiếu:** `docs/discovery/results/Week-2/TV06.md` (archive `vault-before-2026-12-01.tar.gz`), [overview.md](../01-product/overview.md), [user-flows-and-screens.md](../01-product/user-flows-and-screens.md).
- Quy ước bằng chứng của `TV06`: **`[D]`** dữ kiện khảo sát tự chọn nhỏ (`TV04` n=8, `TV05` n=6, 12/11/2026); **`[S]`** suy luận; **`[G]`** giả định chưa xác minh. Tên nhân vật thử kịch bản UX (**Minh**, **Lan**) là nhân vật hư cấu, **không phải người đã phỏng vấn**.

| Thuộc tính | Persona A (01) — Người tổ chức sự kiện (`Minh` — kịch bản thử) | Persona B (02) — Sinh viên tham gia (`Lan` — kịch bản thử) |
| --- | --- | --- |
| **Bối cảnh `[D]`** | Tham gia tổ chức workshop, ngoại khóa, sinh hoạt, giao lưu của CLB (gồm trực cửa, quản lý danh sách, hỗ trợ chung; 6/8 cho biết 2–3 người cùng sửa danh sách) | Sinh viên từng tham gia hội thảo, workshop hoặc hoạt động ngoại khóa của CLB |
| **Hành vi hiện tại `[D]`** | 8/8 dùng Google/Microsoft Forms nhận đăng ký; 7/8 dùng Sheets/Excel quản lý danh sách | 5/6 đăng ký qua Google/Microsoft Forms; 5/6 ưu tiên nhận vé/QR qua Email (0/6 chọn App/Web ở câu hỏi kênh nhận vé) |
| **Khó khăn ghi nhận `[D]`** | 6/8 gặp đăng ký trùng; 5/8 sai/thiếu thông tin; 3/8 lệch phiên bản; 4/8 sự cố mạng/thiết bị khi check-in; 4/8 báo cáo sau sự kiện > 2 giờ; 3/8 gặp người vắng không báo; 2/8 gặp người đến không có tên | 3/6 từng không tìm thấy tên khi check-in; 2/6 gặp lỗi mạng/thiết bị; 3/6 trả lời sẽ không báo nếu bận (câu hỏi giả định); 2/6 nhận xác nhận sát ngày, 1/6 không nhận |
| **Mục tiêu `[S]`** | Kiểm soát nhất quán người đăng ký, người hủy và người thực tế tham dự; giảm sai lệch khi tổng hợp | Đăng ký nhanh, nhận xác nhận rõ ràng, tìm lại được trạng thái cá nhân và thuận tiện khi check-in |
| **Nhu cầu suy luận `[S]`** | Một danh sách nguồn chân lý duy nhất, tìm/lọc rõ ràng, ghi nhận/hoàn tác có dấu vết, báo cáo đối chiếu khớp danh sách | Thông tin sự kiện đầy đủ, kết quả rõ ràng (không nhầm đăng ký với tham dự), tự báo hủy khi không thể đi |
| **Cần xác minh `[G]`** | Những khó khăn này có xuất hiện tại quy trình thực tế của VSC không? Vai trò/quyền ai là người duyệt, check-in, hoàn tác, xuất báo cáo? | Kênh Email có phù hợp với SV VSC không? SV có cần cổng tra cứu web riêng hay không? |

---

### Mục 4. Evidence of Problem Validation

- **Nguồn đối chiếu:** [evidence-and-traceability.md](../01-product/evidence-and-traceability.md), `docs/discovery/results/Week-2/TV02.md`, `TV03.md`, `TV04.md`, `TV05.md`, `TV10.md` (archive).

#### 4.1. Nguồn dữ liệu đã thu thập & giới hạn kiểm chứng

| Mã nguồn | Hình thức & ngày thu thập | Cỡ mẫu / nội dung chính | Số liệu giữ đúng nghĩa (không diễn giải quá mức) | Giới hạn / Phần thiếu |
| --- | --- | --- | --- | --- |
| **`W1-TV01`** (`SRC-TV01-01…05`) | Nguồn công khai (07/11/2026) | Trang giới thiệu VSC năm 2023, bài workshop HaUI, FPT Cần Thơ, Google Forms Help, Scrum Guide | Cơ sở chọn bối cảnh đề tài CLB sinh viên | Trang 2023 không xác nhận người phụ trách hoặc nhu cầu hiện tại của VSC |
| **`W2-TV02`** (`SRC-W2-TV02-01…21`) | Nghiên cứu bàn giấy / tự thử đối thủ (11–12/11/2026) | So sánh Google Forms + Sheets, Luma, Eventbrite | Đối chiếu tính năng quản lý đăng ký/check-in/hủy của công cụ sẵn có | Thiếu ảnh/log "mục 7" được dẫn; giá/tính năng lịch sử không dùng để quyết định mua |
| **`W2-TV03`** (`SRC-W2-TV03-01/02`) | Stakeholder mapping | Ma trận Power/Interest sơ bộ (`n=12` được nhắc) | Nhận diện các nhóm: BCN, BTC, trực cửa, SV, khoa/Đoàn | Thiếu bảng hỏi/tuyển mẫu/file gốc; mô tả BTC chưa khớp ô *Keep Satisfied* |
| **`W2-TV04`** (`SRC-W2-TV04-01`) | Khảo sát Google Forms BTC (12/11/2026, 21 câu) | `N=10`, hợp lệ **`n=8`** (2 người chưa từng làm BTC bị loại) | 8/8 Forms, 7/8 Sheets/Excel; 6/8 trùng, 5/8 sai/thiếu, 3/8 lệch phiên bản (hợp 7/8, giao 4/8; P07 bỏ Q10/Q15); check-in lỗi mạng/thiết bị 4/8, hàng chờ 3/8, đi thay 3/8, không tên 2/8 (nhiều chọn: QR 5, Sheets 4, giấy 2, ký sổ 2); tổng hợp báo cáo `>2h` 4/8, `30p–2h` 2/8, `<30p` 2/8; hài lòng trung vị `4/5` | **Chưa xác minh người trả lời thuộc VSC**; không có bảng đáp án thô từng người trong repo; là hồi tưởng tự thuật, không phải log đo thực tế |
| **`W2-TV05`** (`SRC-W2-TV05-01`) | Khảo sát Google Forms SV (12/11/2026, 11 câu) | `N=7`, hợp lệ **`n=6`** | 5/6 Forms; xác nhận ngay 3, sát ngày 2, không nhận 1; kênh nhận vé/QR: email 5, chat 1, App/Web 0; Q7 *"nếu bận"*: 3/6 chọn không báo (**không phải 50% no-show quan sát**); Q9 không thấy tên 3/6, hàng chờ 2/6, mạng/thiết bị 2/6, không vấn đề 2/6; Q10 cách xem trạng thái: danh sách công khai 4/6, email 1, không quan tâm 1; hài lòng báo cáo `20/6 ≈ 3,3/5` | **Không có bảng đáp án thô từng người trong repo**; Q1 hỏi *"từng đăng ký"* khác mô tả *"từng tham gia"*; không được cộng `8+6=14` vì chưa chứng minh không trùng người/sự kiện |

#### 4.2. Các giả thuyết nghiên cứu còn mở (`RD-A01…A10` / `TV10`)

- `RD-A01` VSC cần thay đổi công cụ · `RD-A02` Check-in hiện tại gây chậm/sót · `RD-A03` Giảm công đối chiếu báo cáo · `RD-A04` Cần tài khoản/portal · `RD-A05` Vắng không báo gây tác động lớn · `RD-A06` VSC sẵn sàng pilot · `RD-A07` Email là kênh phù hợp hơn · `RD-A08` QR + dự phòng hợp mạng/thiết bị · `RD-A09` Nút hủy tăng báo hủy · `RD-A10` Email Spam ảnh hưởng nhận mã.
- **Phần còn thiếu (nằm ngoài repo):** Bảng đáp án thô từng người trên Google Drive (chưa kiểm tra quyền truy cập độc lập), xác nhận chính thức từ VSC, quan sát trực tiếp một sự kiện thật.

---

### Mục 5. Business Goal & Expected Outcome

- **Nguồn đối chiếu:** [overview.md](../01-product/overview.md), [evidence-and-traceability.md](../01-product/evidence-and-traceability.md), `docs/discovery/results/Week-2/TV07.md` §7.

- **Mục tiêu nghiệp vụ đề xuất (Business Goal):** Giúp Ban tổ chức duy trì **một hồ sơ sự kiện nhất quán** xuyên suốt vòng đời *đăng ký → hủy → tham dự → tổng hợp/báo cáo*, và giúp sinh viên **biết rõ kết quả đăng ký, tìm lại trạng thái riêng và chủ động báo hủy**.
- **Kết quả kỳ vọng & cách đo (Expected Outcome — chưa có baseline thật):**

| Chỉ số đề xuất | Công thức / cách đo trước–sau trên cùng tác vụ | Trạng thái dữ liệu hiện tại |
| --- | --- | --- |
| Tỷ lệ tác vụ tự hoàn thành | Số lượt đăng ký / tra cứu / hủy tự hoàn thành không cần hỗ trợ ÷ tổng lượt thử | **Chưa có baseline VSC** |
| Lỗi trùng đăng ký | Bản ghi trùng ÷ tổng bản ghi của cùng sự kiện | Chưa có số liệu sự kiện VSC *(TV04 chỉ có `6/8` người từng gặp)* |
| Lỗi check-in lặp | Số lượt cộng lặp ÷ tổng lượt thử check-in lặp từ nhiều thiết bị | Chỉ mới xác minh bất biến kỹ thuật trong test dev, chưa đo thực tế |
| Số hồ sơ cần đối soát | Bản ghi sai/thiếu/lệch hoặc mất mã truy cập cần BTC xử lý tay | **Chưa có baseline VSC** |
| Thời gian lập báo cáo | Từ lúc kết thúc check-in đến khi xuất xong tổng hợp + CSV khớp danh sách | Chưa đo *(TV04 `4/8` báo >2 giờ cho toàn bộ tổng hợp, không tách riêng đối chiếu)* |
| Chỉ số phản biện (guardrails) | Hồ sơ hợp lệ bị chặn nhầm, tỷ lệ mất quyền tìm lại, thời gian nhờ hỗ trợ tại cửa, xuất dữ liệu quá mục đích | **Chưa đo thực tế** |

- **Khoảng trống trung thực:** Chưa có baseline tại VSC để cam kết các con số cải thiện định lượng (`>60%`, `50% no-show`, `<3s/5s` của tài liệu cũ đều bị loại khỏi cam kết).

---

### Mục 6. Initial Product Opportunity Canvas

- **Nguồn đối chiếu:** [evidence-and-traceability.md](../01-product/evidence-and-traceability.md) (bảng tổng hợp từ `W2-TV08.md` trong archive và [overview.md](../01-product/overview.md)).

| Ô Opportunity Canvas | Nội dung tổng hợp (giữ nguyên giới hạn chứng cứ) | Trạng thái ô |
| --- | --- | --- |
| **1. Problem** | `P-01` nhất quán danh sách (trùng 6/8, sai/thiếu 5/8, lệch 3/8); `P-02` check-in/ngoại lệ tại cửa (không thấy tên 3/6 SV, lỗi mạng/thiết bị 4/8 BTC); `P-03` công sức tổng hợp (4/8 BTC >2 giờ); `P-04` tìm lại xác nhận/trạng thái SV | Đã có nháp *(chưa xác minh VSC)* |
| **2. Users & Customers** | Client tiềm năng: **BCN CLB Kỹ năng VKU (VSC)** *(chưa xác nhận)*. Người dùng: **Persona A** (BTC/trực cửa/người nhận báo cáo) & **Persona B** (SV đăng ký/tham dự) | Đã có nháp *(chưa có đầu mối VSC)* |
| **3. Solutions Today** | Forms 8/8, Sheets/Excel 7/8; check-in QR 5, Sheets 4, giấy 2, ký sổ 2 (`TV04`); SV đăng ký Forms 5/6 (`TV05`); nghiên cứu đối thủ Forms+Sheets, Luma, Eventbrite (`TV02`) | Đã có nháp *(chưa quan sát VSC)* |
| **4. Proposed Solution Ideas** | Phạm vi lõi `force-core-2026-11-27`: web responsive tiếng Việt, 3 trạng thái, 12 FR / 11 US (`US-01…05` đăng ký/mã riêng/hủy, `US-06…09` phân quyền/tìm/check-in/undo, `US-10…11` tổng hợp/CSV 4 cột). Ngoài core: MSSV, waitlist, email vé SV, QR/camera, thanh toán, offline | Đã có *(core dev dữ liệu giả)* |
| **5. User Value** | BTC: một nguồn dữ liệu nhất quán, chống check-in lặp, hoàn tác có audit. SV: rõ kết quả đăng ký, tìm lại bằng quyền riêng, tự hủy dễ dàng | Đã có *(giả thuyết giá trị)* |
| **6. Risks & Assumptions** | `RD-A01…A10` & `A01…A07` (`TV08`): VSC có thực sự gặp vấn đề và muốn thử không? Công cụ hiện tại có đủ sau chỉnh quy trình không? Rủi ro tự giải bài toán chưa xác minh và trượt phạm vi quá MVP; `OQ-01…10` đều mở | Đã có *(cần kiểm chứng thực địa)* |
| **7. Business Metrics / Baseline KPI** | Mới có danh sách chỉ số đề xuất (`overview.md`, `TV08 §3.7`) | **Trống số liệu baseline / KPI** *(chờ đo thật)* |
| **8. Adoption Strategy** | Mới có hướng kiểm chứng định tính (liên hệ VSC → quan sát → thử tác vụ) | **Trống kế hoạch pilot thực tế** *(chờ `OQ-01/10`)* |
| **9. Link frame Miro & ảnh xuất** | Chỉ có link board chung `https://miro.com/app/board/uXjVEPjbc28=/` | **Trống — frame trực tiếp nằm ngoài repo** |
| **10. Review chéo Canvas (`TV07`)** | Khi `TV08` viết bài thì `TV07` còn `Todo`; sau đó `TV07` hoàn thiện 263 dòng nhưng chưa có biên bản đọc chéo Canvas | **Trống biên bản review chéo** |

---

## Tuần 2 — Define & Design (Mục 7 → 14)

### Mục 7. Product Vision

- **Nguồn đối chiếu:** [overview.md](../01-product/overview.md), PRD lưu trong archive (`_bmad-output/planning-artifacts/prds/prd-Chuyende3-2026-11-27/prd.md`).

> **Tầm nhìn sản phẩm (Force Core `force-core-2026-11-27`):** Xây dựng một nền tảng web tiếng Việt đơn giản, minh bạch và toàn vẹn dữ liệu để CLB sinh viên quản lý trọn vẹn vòng đời một sự kiện miễn phí trên **một hồ sơ duy nhất** — từ đọc thông tin, gửi đăng ký chống trùng, chủ động theo dõi/hủy bằng quyền riêng, cho tới đối chiếu check-in nguyên tử, hoàn tác có dấu vết kiểm toán và xuất báo cáo khớp đúng dữ liệu đã xem trước.

---

### Mục 8. Value Proposition

- **Nguồn đối chiếu:** [overview.md](../01-product/overview.md), `docs/05-execution/product-value-assessment-draft.md` (commit `71db5d1`).

| Khía cạnh | Quy trình thủ công (Forms + Sheets + chat) | Đề xuất Force Core (giả thuyết giá trị) | Giới hạn / Trade-off |
| --- | --- | --- | --- |
| **Nguồn chân lý danh sách** | Tách rời file đăng ký, file check-in, tin nhắn xin hủy; dễ lệch phiên bản khi nhiều người cùng sửa | 1 bảng `registrations` duy nhất với 3 trạng thái chuẩn (`registered`, `checked`, `cancelled`) và `UNIQUE(event_id, normalized_email)` | Đòi hỏi chi phí vận hành server/DB (`OQ-10`) mà Forms/Sheets không cần |
| **Quyền riêng tư sinh viên** | 4/6 SV trong mẫu từng xem danh sách công khai trên Drive | Không có danh sách công khai; chủ hồ sơ dùng mã riêng 256-bit đổi cookie `HttpOnly` 8 giờ; trùng email không lộ hồ sơ cũ | Mất mã trong bản dev chưa có cơ chế cấp lại (`OQ-06`) |
| **Chính xác tại cửa** | Tìm tay `Ctrl+F`, ghi sổ/giấy, dễ cộng lặp hoặc xóa nhầm | Check-in khóa dòng `FOR UPDATE`, hoàn tác quyền riêng + lý do 1–300 ký tự + audit không xóa lịch sử cũ | Chưa có QR/camera hay chế độ offline trong core (`OQ-07/09`) |
| **Báo cáo bàn giao** | Đếm tay / công thức rời dễ lệch với danh sách lúc tải | Tổng hợp `BR-12` cùng snapshot và xuất CSV 4 cột `REPEATABLE READ` + chống formula injection | Mẫu cột trường/điểm rèn luyện chính thức chờ `OQ-08` |

---

### Mục 9. PRD (Product Requirements Document)

- **Nguồn đối chiếu:** [overview.md](../01-product/overview.md), [acceptance-criteria.md](../01-product/acceptance-criteria.md), archive `prd-Chuyende3-2026-11-27/prd.md` (`approval: pending`).

#### 9.1. Yêu cầu chức năng (`FR-01` → `FR-12`)

| FR | Khả năng và giới hạn | Story |
| --- | --- | --- |
| **FR-01** | Đọc tên, mô tả, lịch có múi giờ, địa điểm, tình trạng nhận đăng ký; server chặn khi đóng | US-01 |
| **FR-02** | Gửi tên/email hợp lệ; lỗi giữ dữ liệu; chỉ thành công sau khi DB ghi nhận | US-02 |
| **FR-03** | Một hồ sơ mỗi sự kiện/email chuẩn hóa (kể cả đã hủy); retry cùng lượt an toàn; không lộ hồ sơ cũ | US-02 |
| **FR-04** | Biên nhận có mã đối chiếu và trạng thái hiện tại; không nhầm đăng ký với tham dự hay email đã gửi | US-03 |
| **FR-05** | Người có quyền chỉ tìm lại hồ sơ thuộc quyền mình; không có danh sách công khai | US-04 |
| **FR-06** | Chủ hồ sơ xác nhận hủy `registered`; không xóa hồ sơ/lịch sử | US-05 |
| **FR-07** | Xác thực BTC và kiểm quyền theo sự kiện tại server cho mọi đọc/ghi/xuất | US-06 (áp dụng US-07…11) |
| **FR-08** | BTC tìm tên/email/mã, lọc 3 trạng thái; chọn người chỉ mở chi tiết | US-07 |
| **FR-09** | BTC đối chiếu rồi xác nhận tham dự đúng 1 lần, an toàn khi hai máy cạnh tranh | US-08 |
| **FR-10** | Quyền hoàn tác riêng, có lý do và audit người/thời điểm/trước/sau | US-09 |
| **FR-11** | Tổng hợp đúng định nghĩa `BR-12` và cùng snapshot; không gọi tỷ lệ hiện tại là no-show | US-10 |
| **FR-12** | Preview và CSV cùng phạm vi/snapshot; 4 cột core (gồm đã hủy); quyền export riêng | US-11 |

#### 9.2. Yêu cầu phi chức năng (`NFR-01` → `NFR-06`)

| NFR | Yêu cầu chất lượng bắt buộc |
| --- | --- |
| **NFR-01 (Bảo mật & quyền)** | Kiểm quyền theo sự kiện ở server; endpoint trực tiếp không vượt quyền; hồ sơ/báo cáo trả `Cache-Control: no-store, private` |
| **NFR-02 (Toàn vẹn & đồng thời)** | Không trùng hồ sơ/cộng lặp check-in; mutation + audit + receipt cùng transaction; chịu được bấm lặp và cạnh tranh song song |
| **NFR-03 (Độ tin cậy lỗi mạng)** | Phân biệt validation, mất quyền, lỗi trước gửi, timeout chưa rõ kết quả và xung đột; đối soát `requestKey` trước retry; không queue offline |
| **NFR-04 (UX & tiếp cận)** | Token nhất quán; bàn phím, focus, lỗi gắn trường, dialog Escape/trả focus; không tràn ở `360px` và reflow `640px` (~zoom 200%); tương phản mục tiêu ≥ 4,5:1 |
| **NFR-05 (Quyền riêng tư)** | Thu tối thiểu trường; không log form/PII/token đầy đủ; fixture riêng; chốt mục đích/retention trước dữ liệu thật (`OQ-08`) |
| **NFR-06 (Vận hành & môi trường)** | Tách dev/test/pilot & credential; log `requestId` an toàn; migration versioned & diễn tập restore trước pilot (`OQ-10`) |

#### 9.3. Non-goals của Core `force-core-2026-11-27`

Chưa đưa vào bản lõi: MSSV/email trường, chờ BTC duyệt, sức chứa/waitlist/đôn chỗ, QR/camera thật, gửi email vé SV thật, tài khoản/lịch sử sinh viên, tạo nhiều sự kiện (sau đó được bổ sung theo `D-14` dev), thanh toán/bán vé, quản lý tài chính/chat nội bộ, SSO trường, tự cấp điểm rèn luyện/chứng nhận, AI khuôn mặt, app native và đồng bộ offline. *(Ghi chú: một số mục như đa sự kiện, tài khoản, QR, email Resend đã được phát triển ở pha mở rộng EMS 22–24/12 theo `D-15…D-23`, tách biệt với baseline `force-core-2026-11-27`.)*

---

### Mục 10. User Journey Map

- **Nguồn đối chiếu:** `docs/discovery/results/Week-2/TV09.md` (archive, 5 giai đoạn) và [user-flows-and-screens.md](../01-product/user-flows-and-screens.md) (ánh xạ bản research 16/11 6 giai đoạn → `UJ-01…UJ-04`).

#### 10.1. Hành trình Sinh viên nghiên cứu 5 giai đoạn (`W2-TV09.md`)

| Giai đoạn | 1. Tìm hiểu & Nhận biết | 2. Đăng ký tham gia | 3. Trước sự kiện & Xử lý hủy | 4. Tham dự & Check-in | 5. Sau sự kiện & Quyền lợi |
| --- | --- | --- | --- | --- | --- |
| **Mục tiêu `[S]`** | Nắm chủ đề, thời gian, quyền lợi | Giữ chỗ nhanh gọn | Nhận xác nhận rõ ràng, báo bận/hủy dễ | Điểm danh suôn sẻ, không chờ lâu | Xác nhận tham gia, nhận tài liệu/chứng nhận |
| **Hành động `[D]`** | Lướt Facebook, group trường, tin nhắn bạn bè | Bấm Google/MS Forms, điền Họ tên/MSSV/Email/SĐT | Kiểm tra email/Zalo; nếu bận: 3/6 chọn không báo, 2/6 nhắn riêng (`TV05`) | Đến hội trường, xuất trình QR hoặc đọc tên/MSSV | Xem danh sách chia sẻ công khai, check email cảm ơn |
| **Touchpoints** | Fanpage CLB, Zalo/Messenger, poster | Google/MS Forms trên điện thoại/laptop | Email cá nhân (5/6 SV ưu tiên), nhóm Zalo | Bàn đón tiếp, điện thoại SV, Excel BTC | Link Sheets công khai (4/6 SV), email |
| **Điểm đau chính** | Lo trùng lịch học `[S]` | Băn khoăn đã gửi thành công chưa `[S]` | 2/6 nhận xác nhận sát ngày, 1/6 không nhận `[D]`; ngại nhắn riêng để hủy `[S]` | 3/6 không thấy tên, 2/6 lỗi mạng/thiết bị (`TV05`); 4/8 BTC lỗi mạng/thiết bị (`TV04`) | Phải dò thủ công trên file công khai `[D]` |

#### 10.2. Ánh xạ sang 4 Luồng Core (`UJ-01…UJ-04`)

| Luồng | Actor | Hành trình & Surface trong Core | Kết nối giai đoạn nghiên cứu |
| --- | --- | --- | --- |
| **UJ-01** | Sinh viên (`Lan`) | `S01` (`/events/{code}`) đọc lịch/điều kiện → `S02` (`/register`) nhập tên/email → commit DB → `S03` nhận mã & "Đã đăng ký" | Giai đoạn 1 + 2 |
| **UJ-02** | Sinh viên (`Lan`) | `S04` (`/lookup`) nhập mã riêng → exchange cookie 8h → `S03` (`/registration`) xem trạng thái → dialog xác nhận hủy `US-05` | Giai đoạn 3 (xác nhận + thay đổi/hủy ở bản 16/11) |
| **UJ-03** | BTC (`Minh`) | `/btc/login` (OTP) → `S05` (`/registrations`) tìm/lọc → `S06` (`/[displayCode]`) đối chiếu → check-in 1 lần / dialog undo lý do | Giai đoạn 4 (tham dự/check-in) |
| **UJ-04** | BTC (`Minh`) | `/btc/events/{code}/report` (`S07`) xem 5 `StatCard` `BR-12` → snapshot preview → tải CSV 4 cột | Giai đoạn 5 (tổng hợp sau sự kiện) |

---

### Mục 11. Product Backlog

- **Nguồn đối chiếu:** [acceptance-criteria.md](../01-product/acceptance-criteria.md), [tasks-checklist.md](tasks-checklist.md), [current-sprint-or-phase.md](current-sprint-or-phase.md).

| Epic | Mục tiêu giá trị | Danh sách Story & Dependency | Quy mô đề xuất |
| --- | --- | --- | --- |
| **E-01 — Đăng ký và theo dõi** | Sinh viên biết thông tin, đăng ký đúng 1 lần, giữ quyền riêng và tự hủy | `US-01` (P1/S) → `US-02` (P1/M) → `US-03` (P1/S) → `US-04` (P1/M) → `US-05` (P2/M) | 5 story · 17 AC |
| **E-02 — Đối chiếu tại cửa** | BTC đăng nhập phân quyền, tìm đúng người, check-in 1 lần & hoàn tác có dấu vết | `US-06` (P1/M, phụ thuộc `US-02`) → `US-07` (P1/M) → `US-08` (P1/M) → `US-09` (P2/M) | 4 story · 13 AC |
| **E-03 — Tổng hợp và báo cáo** | BTC đối chiếu số liệu cùng snapshot và xuất đúng tệp CSV đã xem trước | `US-10` (P1/S, phụ thuộc `US-08`, không chờ `US-09`) → `US-11` (P2/M) | 2 story · 6 AC |
| **Tổng cộng** | **Chuỗi lát cắt dọc E-01 → E-02 → E-03** (kèm mở rộng dev `D-12/D-14`: quản lý user BTC, tạo sự kiện) | **11 User Story · 36 AC · 12 FR · 6 NFR · 14 BR** | *GitHub Board nằm ngoài repo, cần đồng bộ thủ công* |

---

### Mục 12. User Stories and Acceptance Criteria (Trọn bộ 11 US / 36 AC / 14 BR)

- **Nguồn đối chiếu:** [acceptance-criteria.md](../01-product/acceptance-criteria.md) (`namespace: force-core-2026-11-27`).

#### 12.1. Danh sách đầy đủ 11 User Story và 36 Acceptance Criteria

| Story (Epic / Prio / Dep) | Mô tả User Story | Acceptance Criteria (36 AC) |
| --- | --- | --- |
| **US-01** (`E-01` · P1/S · không) | Là sinh viên, tôi muốn đọc lịch, địa điểm, nội dung và điều kiện đăng ký để biết mình có thể tham gia hay không. | **AC-01.1:** Đủ tên/mô tả/lịch có múi giờ/địa điểm/trạng thái nhận đăng ký, không dùng lịch demo làm hạn thật.<br>**AC-01.2:** Ngừng nhận đăng ký chặn ở trang, deep link và POST trực tiếp; thông báo có cách quay lại/hỗ trợ.<br>**AC-01.3:** Khung 360px/zoom 200%, bàn phím, không bị che/đòi hover; không thấy sự kiện trả 404 thật, không tự dựng sự kiện giả. |
| **US-02** (`E-01` · P1/M · US-01) | Là sinh viên, tôi muốn gửi thông tin và sửa được lỗi để có một đăng ký được ghi nhận chính xác. | **AC-02.1:** Tên/email sai/trống báo lỗi cạnh trường + ErrorSummary focus/link, giữ dữ liệu hợp lệ; server áp cùng rule, không ghi DB.<br>**AC-02.2:** Hợp lệ & đang mở → ghi 1 hồ sơ `registered`, trả mã hiển thị & kết quả lượt gửi; lỗi không báo thành công.<br>**AC-02.3:** 2 lượt đồng thời cùng email chuẩn hóa → chỉ 1 hồ sơ; lượt trùng không lộ tên/mã/token/link cũ; sự kiện khác không chặn.<br>**AC-02.4:** Replay cùng `requestKey`/payload trả kết quả cũ, không tạo thêm; đổi payload từ chối `409`; key khác không lấy receipt cũ.<br>**AC-02.5:** Mất mạng trước gửi giữ form; timeout sau gửi báo chưa xác định & đối soát trước retry; bấm lặp không tạo trùng; không queue offline. |
| **US-03** (`E-01` · P1/S · US-02) | Là sinh viên, tôi muốn thấy mã và trạng thái rõ ràng sau đăng ký để biết bước tiếp theo và giữ cách xem hồ sơ của mình. | **AC-03.1:** Biên nhận có sự kiện, mã đối chiếu và `"Đã đăng ký"`; không dùng `"Đã tham dự"` hoặc `"Đã gửi email"`.<br>**AC-03.2:** Đọc lại hồ sơ `checked`/`cancelled` hiển thị đúng trạng thái hiện tại, không dựng mốc chưa xảy ra.<br>**AC-03.3:** Hướng dẫn giữ bí mật mã riêng; mã tuần tự không thay quyền; tải lại ứng dụng thật hồ sơ vẫn còn trong DB. |
| **US-04** (`E-01` · P1/M · US-03) | Là sinh viên, tôi muốn dùng cách truy cập đã được cấp để tìm lại hồ sơ và kiểm tra trạng thái khi cần. | **AC-04.1:** Quyền hợp lệ chỉ mở đúng 1 hồ sơ/sự kiện thuộc quyền, đọc trạng thái hiện tại từ server.<br>**AC-04.2:** Trống/sai/hết hiệu lực giữ trường, focus lỗi, hướng thử lại/hỗ trợ; không lộ tên/email hoặc xác nhận chủ thể.<br>**AC-04.3:** Chỉ biết email/MSSV/mã hiển thị của người khác không xem/hủy được (kể cả API trực tiếp); có giới hạn dò tìm. |
| **US-05** (`E-01` · P2/M · US-04) | Là sinh viên đã đăng ký, tôi muốn xác nhận hủy hồ sơ của mình để BTC biết tôi không còn tham gia theo đăng ký đó. | **AC-05.1:** `registered` thuộc quyền → xác nhận hủy chuyển 1 lần sang `cancelled`; BTC đọc lại thấy cùng trạng thái, không xóa hồ sơ.<br>**AC-05.2:** Dialog hủy chọn giữ hoặc `Escape` giữ nguyên trạng thái, trả focus nơi mở; không mutation.<br>**AC-05.3:** `checked`/`cancelled`/stale version từ chối, đọc lại đối soát; lỗi quyền/mạng không giả báo xong; không tự đăng ký lại. |
| **US-06** (`E-02` · P1/M · US-02) | Là BTC, tôi muốn đăng nhập và chỉ vào sự kiện mình được phân công để thao tác trên đúng dữ liệu. | **AC-06.1:** Phiên hợp lệ & quyền sự kiện → server xác nhận và chỉ trả dữ liệu sự kiện được phép.<br>**AC-06.2:** Chưa đăng nhập/hết phiên → từ chối/dẫn đăng nhập, không lộ dữ liệu, không tự replay thao tác chờ sau đổi người.<br>**AC-06.3:** BTC sự kiện A đổi ID sang B → mọi đọc/ghi/preview/export B bị từ chối; toolbar demo không là đăng nhập. |
| **US-07** (`E-02` · P1/M · US-06) | Là BTC, tôi muốn tìm và lọc đăng ký theo trạng thái để đối chiếu người đang đến bàn. | **AC-07.1:** Tìm tên/email/mã & lọc trạng thái chỉ trả bản ghi khớp trong sự kiện được phép.<br>**AC-07.2:** Phân biệt rõ không có hồ sơ vs không khớp lọc; có bỏ lọc/thử lại; không hàng giả.<br>**AC-07.3:** Mở chi tiết rồi quay lại giữ bộ lọc URL; chọn không check-in; lỗi tải giữ cũ kèm nhãn chưa làm mới; chọn được bằng bàn phím. |
| **US-08** (`E-02` · P1/M · US-07) | Là BTC, tôi muốn đối chiếu và xác nhận check-in để ghi nhận đúng người mà không đếm lặp. | **AC-08.1:** `registered` + quyền `check_in` → chuyển `checked`, ghi người/thời điểm; đọc lại thấy đã tham dự.<br>**AC-08.2:** `checked`/`cancelled`/không tìm thấy → không tăng tham dự hay tạo mới; có thông báo trạng thái/đối chiếu; chọn không tự xác nhận.<br>**AC-08.3:** 2 máy check-in hoặc 1 hủy vs 1 check-in từ cùng version → đúng 1 thắng, bên kia nhận xung đột.<br>**AC-08.4:** Lỗi mạng/quyền không báo xong; timeout sau gửi đối soát `requestKey`; không lưu offline rồi tuyên bố đã đồng bộ. |
| **US-09** (`E-02` · P2/M · US-08) | Là BTC được cấp quyền hoàn tác, tôi muốn nêu lý do khi sửa check-in để danh sách đúng và vẫn kiểm tra được lịch sử. | **AC-09.1:** `checked` + quyền `undo_check_in` + lý do hợp lệ → về `registered`; cùng giao dịch ghi actor/thời điểm/lý do/trước/sau, giữ dấu check-in cũ.<br>**AC-09.2:** Lý do trống sau trim hoặc `>300` ký tự → giữ dialog, focus lỗi trường, không đổi state; `Escape` trả focus.<br>**AC-09.3:** Thiếu quyền/không `checked`/stale version từ chối; lỗi audit rollback; lý do render plain text (không script/công thức). |
| **US-10** (`E-03` · P1/S · US-08) | Là BTC, tôi muốn xem các số đếm có định nghĩa rõ để biết báo cáo khớp với hồ sơ tham dự. | **AC-10.1:** Cùng snapshot: `total = registered + checked + cancelled`; lặp không lệch.<br>**AC-10.2:** Fixture `2/1/1` → tổng `4`, còn hiệu lực `3`, tỷ lệ `33%`; mẫu số `0` → `0%` kèm nhãn rõ.<br>**AC-10.3:** Thiếu quyền/lỗi làm mới không rò số liệu, không giả số cũ như mới; không gọi `no-show`, không tự cấp điểm/chứng nhận. |
| **US-11** (`E-03` · P2/M · US-10) | Là BTC có quyền xuất, tôi muốn xem trước và tải CSV cùng phạm vi để bàn giao dữ liệu mình đã đối chiếu. | **AC-11.1:** UTF-8, 4 cột core, toàn bộ hồ sơ gồm `cancelled`, khớp thứ tự/nội dung preview; không âm thầm trộn 2 lần đọc.<br>**AC-11.2:** Quote/escape dấu nháy/phẩy/xuống dòng; vô hiệu công thức cả sau khoảng trắng; không có secret trong tệp.<br>**AC-11.3:** Rỗng chỉ có tiêu đề (`0` bản ghi); lỗi giữ preview & thử lại; thiếu quyền `export` bị API chặn. |

#### 12.2. Trọn bộ 14 Business Rules (`BR-01` → `BR-14`)

| ID | Quy tắc nghiệp vụ có thể kiểm tra | Story |
| --- | --- | --- |
| **BR-01** | Chỉ nhận đăng ký khi cấu hình sự kiện cho phép; ngày minh họa không thay quy tắc mở/đóng; server kiểm tra lại khi ghi | US-01, US-02 |
| **BR-02** | Tên trim/gộp khoảng trắng, 2–80 Unicode code point; email trim/lowercase, ≤254 ký tự, đúng định dạng; chỉ tên/email bắt buộc | US-02 |
| **BR-03** | Một hồ sơ cho `(event, normalizedEmail)` kể cả `cancelled`; replay cùng key/payload trả cũ; khác payload conflict; không lộ hồ sơ cũ | US-02 |
| **BR-04** | Chỉ hiện `"Đã đăng ký"` sau khi ghi DB thành công; không báo `"đã gửi email"`; chưa có duyệt/waitlist | US-03 |
| **BR-05** | Xem/hủy cần quyền chủ hồ sơ hoặc quyền BTC; tên/email/MSSV/mã tuần tự không đủ quyền; không log/xuất token | US-03, US-04, US-05 |
| **BR-06** | Chủ hồ sơ chỉ hủy `registered` sau xác nhận; đóng/Escape giữ nguyên; không xóa hồ sơ/lịch sử, không tự đăng ký lại | US-05 |
| **BR-07** | Chỉ BTC có quyền `check_in` của sự kiện mới ghi `registered` → `checked`; chọn không tự ghi; chặn `checked`/`cancelled` | US-08 |
| **BR-08** | Chỉ quyền `undo_check_in` mới hoàn tác `checked` → `registered`; lý do 1–300 ký tự; giữ actor/thời điểm/trước/sau | US-09 |
| **BR-09** | Mọi đọc/ghi/xuất BTC kiểm phiên và quyền sự kiện ở server; cấm dùng toolbar/ẩn nút/route guard client thay phân quyền | US-06…11 |
| **BR-10** | Mutation + audit + receipt trong cùng giao dịch; so `version` chống ghi đè; số đếm tính từ dữ liệu, không từ click | US-02, US-05, US-08, US-09, US-10 |
| **BR-11** | Lỗi trước gửi giữ form; timeout sau gửi ghi `"chưa xác định kết quả"`, đối soát `requestKey`; không queue offline | Mọi story |
| **BR-12** | `total = r + c + x`; `active = r + c`; tỷ lệ = `round(100 * c / active)`; `active = 0` → `0%` + nhãn rõ; không gọi `no-show` | US-10 |
| **BR-13** | CSV 4 cột (mã, tên, email, trạng thái), gồm `cancelled`, cùng snapshot với preview; escape RFC 4180 + chống công thức | US-11 |
| **BR-14** | Thu tối thiểu dữ liệu; không công khai danh sách/log bí mật; dữ liệu thật cần chốt mục đích/người nhận/retention (`OQ-08/10`) | US-02…11 |

---

### Mục 13. UI/UX Prototype

- **Nguồn đối chiếu:** [design-system.md](../03-ui-ux/design-system.md), [screen-specs.md](../03-ui-ux/screen-specs.md), 7 tệp HTML/CSS/JS trong `docs/03-ui-ux/prototypes/` ([index.html](../03-ui-ux/prototypes/index.html), [components.html](../03-ui-ux/prototypes/components.html), [key-event.html](../03-ui-ux/prototypes/key-event.html), [key-attendees.html](../03-ui-ux/prototypes/key-attendees.html), [key-check-in.html](../03-ui-ux/prototypes/key-check-in.html), `app.js`, `styles.css`).

- **Định hướng thị giác (`D-02`, 18/11/2026):** **Campus Friendly + Bento Grid, Blue/Orange/White** — `primary #245CE7`, `primary-hover #1743B5`, `ink #182B3A`, `muted #546474`, `surface #FFFFFF`, `background #F5F8FF`, `accent #FFF0E2`, `accent-strong #F97316`, `success #176446`, `warning #805600`, `danger #B42335`; font hệ thống `"Segoe UI", Arial, sans-serif`; control tối thiểu `44px`; breakpoint `720px` / `960px`, content max `1200px`, sidebar BTC `224px`. *(Bản mở rộng `D-16/17/18` ngày 22–23/12 phát triển tiếp ngôn ngữ poster `#F3F1EC` / `#3B36F4` / `#FF6B35` / `#FFC83D`, Anton + Be Vietnam Pro.)*
- **Hệ 15 Component chuẩn:** `AppShell`, `EventPanel`, `Button`, `FormField`, `ErrorSummary`, `StatusBadge`, `Notice`, `FilterBar`, `ParticipantList`, `StatCard`, `ConfirmationDialog`, `StatusTimeline`, `EmptyState`, `ReportTable`, `DemoToolbar` (chỉ fixture).
- **8 bề mặt màn hình (`S01`–`S08`) & 5 trạng thái bắt buộc** (`Loading`, `Empty`, `Error`, `Disabled`, `Active`).
- **Cô lập 8 sai khác `DX-01…08` giữa prototype HTML và core dev (không kế thừa vào core):**

| ID | Sai khác trong prototype `prototypes/app.js` | Xử lý ở Core Dev `force-core-2026-11-27` |
| --- | --- | --- |
| **DX-01** | Bắt buộc nhập MSSV 3–20 chữ/số | Chỉ thu tên/email (`BR-02`); MSSV chờ `OQ-03` |
| **DX-02** | `CAPACITY=6`, waitlist và tự đôn chỗ khi hủy | 3 trạng thái, không waitlist/đôn chỗ (`OQ-04/05`) |
| **DX-03** | Tra cứu công khai bằng `displayCode`/MSSV | Mã riêng `<id>.<secret256bit>` đổi cookie `force_owner` 8h (`US-04`) |
| **DX-04** | Duplicate lộ mã/nút mở hồ sơ cũ, bỏ qua `cancelled` | Duplicate chung không PII; `UNIQUE` gồm cả `cancelled` (`BR-03/05`) |
| **DX-05** | CSV 7 cột, đếm thêm waitlist | CSV 4 cột core, 3 trạng thái (`BR-12/13`) |
| **DX-06** | `generateQrSvg` dựng hoa văn hash giả lập quét | Ngoài core `27/11`, không giả lập quét camera |
| **DX-07** | Timeline dùng giờ máy cục bộ | Thời điểm server UTC/ISO 8601 + bảng `audit_entries` (`US-09`) |
| **DX-08** | Nút gạt role/mạng/quyền RAM 1 tab | Auth server-side OTP + cookie `force_btc` + PostgreSQL (`US-06`) |

---

### Mục 14. Solution Architecture and Database Design

- **Nguồn đối chiếu:** [tech-stack-and-adr.md](../02-architecture/tech-stack-and-adr.md), [module-boundaries.md](../02-architecture/module-boundaries.md), [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md), `db/migrations/001_event.sql`…`007_undo_check_in.sql` (Git commit `71db5d1`).

#### 14.1. Sơ đồ kiến trúc phân lớp (`AD-1`)

```mermaid
flowchart TB
  subgraph Client["Trình duyệt (Responsive 360px / Desktop)"]
    UI_Pub["SV: S01, S02, S03, S04"]
    UI_Btc["BTC: Login, S05, S06, S07, Users, New Event"]
  end

  subgraph Server["Next.js 16.4.6 App Router (Node 24.23.0)"]
    APP["app/ (Pages & Route Handlers)"]
    APP_UC["src/application/ (Use Cases & Tx Boundary)"]
    DOM["src/domain/ (BR-01..14, State, CSV, Summary - Pure TS)"]
    CTR["src/contracts/ (Shared DTOs & Errors)"]
    INFRA["src/infrastructure/ (pg Pool, btc-guard, Mailer, Limiter, HTTP)"]
  end

  subgraph Data["Dịch vụ dữ liệu cục bộ (Docker Compose)"]
    PG[("PostgreSQL 16.16 (role tối thiểu force_app)")]
    MP["Mailpit v1.21 (SMTP 1025 / Web 8025)"]
  end

  UI_Pub -->|HTTP JSON / Cookie force_owner| APP
  UI_Btc -->|HTTP JSON / Cookie force_btc| APP
  APP --> APP_UC
  APP_UC --> DOM
  APP_UC --> INFRA
  APP --> CTR
  APP_UC --> CTR
  DOM --> CTR
  INFRA --> PG
  INFRA -->|OTP dev| MP
```

#### 14.2. Tóm tắt 8 quyết định kiến trúc (`AD-1` → `AD-8`)

| ID | Quy tắc kiến trúc cốt lõi | Phương án tránh |
| --- | --- | --- |
| **AD-1** | 1 ứng dụng phân lớp, 1 DB; `Registration` sở hữu state, `Reporting` chỉ đọc | Tránh mỗi epic 1 danh sách/số đếm riêng, không microservices |
| **AD-2** | 3 state chuẩn; `UNIQUE(event_id, normalized_email)` gồm `cancelled`; phân biệt `id`, `display_code`, `access_secret_hash` | Không suy MSSV/pending/waitlist từ demo |
| **AD-3** | Quyền hiện tại → receipt → version/state → mutation + audit + receipt nguyên tử trong 1 tx ngắn (`FOR UPDATE`) | Tránh race, cộng lặp, mất audit, `SELECT` trước `INSERT` không khóa |
| **AD-4** | Principal BTC từ auth adapter + `event_memberships`; guard `authorizeBtcRequest` chạy trước mọi truy vấn | Tránh tin role/event client hoặc toolbar demo |
| **AD-5** | Secret ngẫu nhiên 256-bit do client sinh, DB chỉ lưu SHA-256; exchange đổi cookie `HttpOnly`/`SameSite=Strict` 8h; rate limit | Không dò email/MSSV/mã tuần tự; không secret trong URL/log/CSV |
| **AD-6** | Contract dùng chung; UTC/ISO 8601, hiển thị `Asia/Ho_Chi_Minh`; kiểm `Origin`+`Host` chống CSRF; `no-store, private` | Không GET mutation; không queue offline |
| **AD-7** | Summary & Export đọc snapshot `REPEATABLE READ READ ONLY`; preview và file tải cùng serializer, vô hiệu công thức | Tránh query lại lúc tải gây lệch preview |
| **AD-8** | Tách dev/test/pilot & credential; migration versioned; role `force_app` quyền cột tối thiểu | Không dùng credential mẫu cho dữ liệu thật |

#### 14.3. Thiết kế Cơ sở dữ liệu — 7 Migration (`001` → `007` tại `71db5d1`)

```mermaid
erDiagram
  EVENTS ||--o{ REGISTRATIONS : has
  EVENTS ||--o{ EVENT_MEMBERSHIPS : scopes
  EVENTS ||--o{ AUDIT_ENTRIES : tracks
  EVENTS ||--o{ COMMAND_RECEIPTS : dedupes
  REGISTRATIONS ||--o{ OWNER_SESSIONS : authorizes
  REGISTRATIONS ||--o{ AUDIT_ENTRIES : logs
  REGISTRATIONS ||--o{ COMMAND_RECEIPTS : references
  BTC_PRINCIPALS ||--o{ EVENT_MEMBERSHIPS : assigned
  BTC_PRINCIPALS ||--o{ BTC_LOGIN_CODES : verifies
  BTC_PRINCIPALS ||--o{ BTC_SESSIONS : owns
```

| Migration | Bảng / thay đổi chính | Ràng buộc & quyền `force_app` nổi bật |
| --- | --- | --- |
| **`001_event.sql`** | `events` (`id`, `public_code`, `name`, `description`, `starts_at`, `ends_at`, `timezone`, `location`, `accepting_registrations`) | `CHECK (ends_at > starts_at)`, `public_code UNIQUE` |
| **`002_registration.sql`** | `registrations`, `audit_entries`, `command_receipts` | `display_code` sinh tự động `FORCE-001…`; `status IN ('registered','checked','cancelled')`; `CHECK ((status='checked')=(checked_at IS NOT NULL))`; `UNIQUE (event_id, normalized_email)`; `UNIQUE (event_id, command, access_secret_hash, request_key)` |
| **`003_owner_session.sql`** | `owner_sessions` (`token_hash`, `registration_id`, `created_at`, `expires_at`, `revoked_at`) | Hạn mặc định DB cố định `+8 hours`; `force_app` chỉ `INSERT(token_hash, registration_id)` và `UPDATE(revoked_at)` |
| **`004_cancel.sql`** | Mở rộng `CHECK` cho `cancel` | Cho phép `action`/`command` = `cancel`, `next_status` = `cancelled`; `force_app` thêm `UPDATE(status, version)` |
| **`005_btc_access.sql`** | `btc_principals`, `event_memberships`, `btc_login_codes`, `btc_sessions` | `role IN ('admin','member')`; `permissions` bắt buộc chứa `'read'`, thuộc 5 quyền chuẩn; OTP 6 số hash SHA-256 hạn `10 minutes`, `attempts BETWEEN 0 AND 5`; phiên `8 hours` |
| **`006_check_in.sql`** | Mở rộng `audit_entries` & `command_receipts` cho `check_in` | Thêm `principal_id`, cho phép `access_secret_hash NULL`; `CHECK` phân tách scope chủ hồ sơ vs BTC; `UNIQUE (event_id, principal_id, command, request_key)` |
| **`007_undo_check_in.sql`** | Mở rộng `audit_entries` cho `undo_check_in` | Thêm `reason` (`1..300`, đã `btrim`) và `registration_version` (`>0`); cập nhật `CHECK` phân tách actor scope |

*(Ghi chú mở rộng 24/12/2026: nhánh HEAD hiện tại có thêm `006_expansion_features.sql` → `015_cloud_ready_materials.sql` cho EMS 3 Actor, tài liệu PDF `bytea`, cuộc thi & email Resend — xem [README.md](../../README.md).)*

#### 14.4. Danh mục API Endpoints Core (`71db5d1`)

| Nhóm | Method & Endpoint | Quyền / Guard | Chức năng chính |
| --- | --- | --- | --- |
| Công khai | `GET /api/events/{eventCode}` | Public | Đọc thông tin sự kiện (404/503 thật) |
| Công khai | `POST /api/events/{eventCode}/registrations` | Public + Origin/Host + 120/phút | Tạo/replay đăng ký (`201`, `409 DUPLICATE`/`CLOSED`, `422`) |
| Chủ hồ sơ | `POST /api/events/{eventCode}/owner-access` | Origin/Host + 30/phút | Exchange `<id>.<secret>` → cookie `force_owner` 8h |
| Chủ hồ sơ | `GET /api/events/{eventCode}/registration` | Cookie `force_owner` | Đọc trạng thái hiện tại đúng 1 hồ sơ |
| Chủ hồ sơ | `DELETE /api/events/{eventCode}/owner-access` | Cookie `force_owner` + Origin/Host | Thu hồi phiên & xóa cookie |
| Chủ hồ sơ | `POST /api/events/{eventCode}/registration/cancel` | Cookie `force_owner` + Origin/Host | Hủy `registered` → `cancelled` (`expectedVersion`, `requestKey`) |
| BTC Auth | `POST /api/btc/login-code` · `POST /api/btc/session` · `DELETE /api/btc/session` | Origin/Host + 30/phút | Gửi OTP 6 số (phản hồi đồng nhất) / đổi cookie `force_btc` 8h / đăng xuất |
| BTC Event | `GET /api/btc/events` · `POST /api/btc/events` | Phiên BTC (`POST`: chỉ `admin`) | Danh sách event theo quyền / tạo sự kiện mới (`D-14`) |
| BTC Users | `GET/POST /api/btc/users` · `PATCH /api/btc/users/{id}` | Chỉ `admin` | Quản lý thành viên, phân công quyền, khóa/mở tài khoản (`D-12`) |
| BTC Ops | `GET /api/btc/events/{code}` · `/registrations?q=&status=` · `/team` | `authorizeBtcRequest(..., 'read')` | Chi tiết sự kiện / tìm lọc ≤500 dòng / danh sách BTC |
| BTC Ops | `POST /api/btc/events/{code}/check-in` | `authorizeBtcRequest(..., 'check_in')` | Check-in nguyên tử 1 lần (`FOR UPDATE` + `requestKey`) |
| BTC Ops | `POST /api/btc/events/{code}/undo-check-in` | `authorizeBtcRequest(..., 'undo_check_in')` | Hoàn tác có lý do 1–300 ký tự + audit version |
| BTC Report | `GET /api/btc/events/{code}/summary` | `authorizeBtcRequest(..., 'report')` | Đếm snapshot `BR-12` |
| BTC Export | `POST /api/btc/events/{code}/exports` | `authorizeBtcRequest(..., 'export')` | Snapshot CSV UTF-8 4 cột bất biến (`REPEATABLE READ`) |

#### 14.5. Sơ đồ chuyển trạng thái hồ sơ (`Registration State Machine`)

```mermaid
stateDiagram-v2
  [*] --> registered : CreateRegistration (US-02, v=1)
  registered --> cancelled : CancelRegistration (US-05, owner, v+1)
  registered --> checked : CheckIn (US-08, BTC check_in, v+1)
  checked --> registered : UndoCheckIn (US-09, BTC undo + reason, v+1)
  cancelled --> [*] : Terminal (giữ unique email)
```

---

## Tuần 3 — Develop I (Mục 15 → 19)

### Mục 15. Development Environment

- **Nguồn đối chiếu:** `.nvmrc`, [package.json](../../package.json), `package-lock.json`, [compose.yaml](../../compose.yaml), `.env.example`, `.env.test.example`, [README.md](../../README.md).

| Thành phần | Phiên bản ghim | Vai trò |
| --- | --- | --- |
| Node.js / npm | `24.23.0` / `10.8.2` | Runtime & package manager |
| Next.js / React / TypeScript | `16.4.6` / `19.3.1` / `5.9.3` | Web framework App Router, UI & static types |
| PostgreSQL (`pg`) | `16.16-alpine` (`pg 8.23.1`) | `db` (`force_dev`, `127.0.0.1:55432`, volume bền) & `db-test` (`force_test`, `127.0.0.1:55433`, `tmpfs`) |
| Mailpit | `axllent/mailpit:v1.21` | Hộp thư thử OTP BTC (SMTP `1025`, Web UI `http://127.0.0.1:8025`) |
| Kiểm thử & Lint | Vitest `4.0.14`, Playwright `1.65.1`, ESLint `10.16.0`, `tsx 4.21.0` | Unit, integration, E2E Chromium, lint |

Lệnh khởi động chuẩn: `docker compose up -d --wait db db-test mail` → `npm run db:migrate` → `npm run db:seed` → `npm run db:demo` → `npm run build` → `npm run dev`.

---

### Mục 16. Repository and Project Structure

- **Nguồn đối chiếu:** [module-boundaries.md](../02-architecture/module-boundaries.md), cây tệp Git `71db5d1`.

```text
Force/
├── app/                         # Next.js App Router: /events/[eventCode]/{,register,lookup,registration},
│                                #   /btc/{,login,users,events/new,events/[eventCode]/{,registrations,team,report}},
│                                #   /api/events/**, /api/btc/**
├── src/
│   ├── contracts/               # DTO, enum, error envelope dùng chung (registration, owner-access, btc-access, export)
│   ├── domain/                  # Pure TS: BR-01..14, state machine, summary, CSV sanitizer
│   ├── application/             # Use cases, transaction boundary, cổng repo/auth
│   ├── infrastructure/          # postgres.ts, btc-guard.ts, btc-access.ts, owner-access.ts, export.ts, http.ts, mailer.ts, create-limiter.ts
│   └── ui/                      # 16 component UI core (71db5d1): EventPanel, RegistrationForm, OwnerHandoff, OwnRegistration,
│                                #   BtcLoginForm, BtcSession, BtcEvent, BtcReport, ReportExportPanel, BtcUsers, BtcCreateEvent...
├── db/
│   ├── migrations/              # 001_event.sql … 007_undo_check_in.sql (tại 71db5d1; HEAD hiện có 001…015)
│   └── fixtures/event.sql       # Sự kiện mẫu force-dev
├── scripts/                     # migrate.mjs, seed.mjs, demo-seed.mjs, btc-admin.mjs, check-doc-links.py, install-*.sh/py
├── tests/                       # unit/ (7 file), integration/ (8 file), e2e/ (8 file) tại 71db5d1
├── docs/                        # Nguồn chuẩn 00-index.md + 01..05 + prototypes/ + _archive/ (SHA-256)
└── _bmad-output/                # Hồ sơ spec/review/retro từng story
```

- **Quy tắc chiều phụ thuộc:** `app/` & `src/ui/` → `src/application/` → `src/domain/` & cổng; `src/infrastructure/` thực thi cổng; `src/contracts/` không phụ thuộc DB/framework.

---

### Mục 17. Database and API Foundation

- **Nguồn đối chiếu:** `db/migrations/001`–`007` (`71db5d1`), `scripts/migrate.mjs`, `src/infrastructure/{postgres,http,btc-guard,create-limiter,mailer}.ts`.

- **`scripts/migrate.mjs`:** Quản lý `schema_migrations` idempotent, tách credential admin (`MIGRATION_DATABASE_URL`) và app (`DATABASE_URL`), cấp quyền tối thiểu theo từng cột cho role **`force_app`**, và có **guard bắt buộc `TEST_DATABASE=true` + tên DB kết thúc `_test`** trước khi mở kết nối khi chạy `--test`.
- **`src/infrastructure/http.ts`:** Kiểm tra nghiêm ngặt `Origin` và HTTP `Host` khớp `APP_ORIGIN` (chống CSRF), giới hạn body `8192` byte, kiểm media type `application/json` chính xác, gắn `requestId` UUID và header `Cache-Control: no-store, private`.
- **`src/infrastructure/btc-guard.ts`:** `authorizeBtcRequest(request, eventCode, permission, mutation)` xác minh theo thứ tự: Origin/Host → cookie `force_btc` trong DB (gồm check `disabled_at IS NULL`) → membership đúng event & quyền; event lạ và thiếu quyền cùng trả `403 FORBIDDEN`.
- **`src/infrastructure/create-limiter.ts`:** Bộ giới hạn hữu hạn trong bộ nhớ tiến trình (`120` POST tạo/phút, `30` lượt OTP/exchange/phút) trả `429` kèm `Retry-After`.

---

### Mục 18. Initial Working Application

- **Nguồn đối chiếu:** Git merge `6435ae9` (PR `#44`, 02/12/2026) → tiến tới `c8be2ce` (PR `#64`, 18/12/2026).

- PR `#44` (`feat/force-core-dev`, merge `6435ae9`) đưa lát cắt chạy thật đầu tiên **`US-01…04`** vào `main`: trang chi tiết sự kiện `/events/force-dev`, form đăng ký chống trùng & replay an toàn `/events/force-dev/register`, handoff mã 256-bit, tra cứu `/events/force-dev/lookup`, hồ sơ riêng `/events/force-dev/registration` (cookie `force_owner` 8 giờ), migration `001`–`003`, đã qua review 3 lớp + kiểm chứng độc lập (`60` unit, `33` integration, `32` E2E).

---

### Mục 19. Pull Requests and Code Review Records

- **Nguồn đối chiếu:** Git log (`git log --merges`), Review Triage Log trong `_bmad-output/implementation-artifacts/spec-us-01-02-dang-ky-core-dev.md` và `spec-us-03-04-truy-cap-ho-so-rieng-core-dev.md`.

#### 19.1. Lịch sử PR / Merge chính trong repo

| Giai đoạn | PR / Merge commit | Ngày | Nội dung chính |
| --- | --- | --- | --- |
| **Tuần 2 — Research** | `#24` (`684336a`), `#25` (`06ed562`), `#26` (`65cb99a`), `#28` (`9d7752e`), `#29` (`a751beb`), `#30` (`9d1f543`), `#31` (`67a3544`), `#32` (`9fcdcdc`), `#33` (`e562176`) | 12–20/11 | TV02 đối thủ, TV03 stakeholder, TV04/05 khảo sát BTC/SV, TV06 persona, TV07 problem statement, TV08 canvas, TV09 journey, TV10 assumption |
| **Tuần 3 — Review & UX** | `#34` (`db28f4b`), `#36` (`efeaf2d`), `#38` (`8bb8d2a`), `#39` (`88911e9`), `#40` (`573777a`), `#41` (`092c3cd`), `#42` (`9ad899d`) | 20–27/11 | Tinh chỉnh prototype UX/PO và báo cáo đọc chéo tuần 3 (`TV02`, `TV04`, `TV05`, `TV08`, `TV09`, `TV10`) |
| **Tinh gọn kho** | `0947989` (`D-04`) | 01/12 | Rút 106 tệp Markdown xuống 15 tệp chuẩn + archive SHA-256 152 tệp |
| **Core dev E-01** | `#44` (`6435ae9`), `#57` (`e9e1bcd`) | 02–04/12 | `US-01…04` (đăng ký, mã riêng, lookup) & `US-05` (hủy đăng ký) |
| **Core dev E-02 & E-03** | `#59` (`c5dc5da`), `#60` (`1920a27`), `#61` (`41f4ada`), `#62` (`3b0ca7b`), `#63` (`908a6bd`), `#64` (`c8be2ce`) | 09–18/12 | `US-06` BTC OTP + user/event (`D-12/14`), `US-07` tìm/lọc, `US-08` check-in, `US-09` undo, `US-10` summary, `US-11` export CSV |
| **Kiểm toán & Closure** | `#68` (`6b9ba01`), `#69` (`71db5d1`), `#67` (`b0307df`), `#71` (`bbf7fbf`) | 19–22/12 | Audit 6 tuần, fix `1543f59` (`62/62` E2E), docs Tuần 5–6, CI Actions & Automated UAT (`#67`), sửa link gãy (`#71`) |
| **Mở rộng EMS** | `57cc837` (merge `feat/event-platform-ui`) | 24/12 | EMS 3 Actor, 21 CLB VKU, tài liệu PDF `bytea`, cuộc thi + `judge`, Resend `mail.force.ap.vn`, Vercel + Supabase |

#### 19.2. Hồ sơ Review 3 lớp (Triage Log từ `spec-us-01-02` & `spec-us-03-04`)

- **`US-01/02` (blind / edge / verification-gap — 16 finding, 15 patched, 1 rejected):** Bắt và sửa nhánh `403`/`STATE_CONFLICT` xóa pending (`B1`), envelope `{data:null}` (`B2`), NUL byte (`B3`/`E2`), regex email sai (`B4`), race đóng nhận giữa SELECT và INSERT (`B5`/`E3`), guard `db:test:setup` (`B6`), pending status RSC (`B7`), semantics `required` (`B8`), log `requestId` (`B9`), closure unmount khi chờ `201` (`E1`), test POST 503/đóng nhận/raw JSON (`V1`–`V3`).
- **`US-03/04` (16 finding, 14 patched, 2 rejected):** Bắt và sửa `GET 401` xóa cookie mới (`BH-02`/`EC-01`), mounted guard S04/handoff (`BH-01`/`EC-02`), envelope logout (`BH-04`), MIME chính xác (`BH-06`), `maxLength` trước `trim` (`BH-07`/`EC-04`), thu hẹp `GRANT INSERT` bảng `owner_sessions` (`BH-08`), ép `String(row.status)` (`EC-03`), auto-refresh khi quay tab (`VG-01`), test cap `8192` với mã thật + padding (`VG-02`).

---

## Tuần 4 — Develop II (Mục 20 → 24)

### Mục 20. Core MVP Features

- **Nguồn đối chiếu:** [acceptance-criteria.md](../01-product/acceptance-criteria.md), `docs/05-execution/release-notes-draft.md` (`71db5d1`), `src/ui/` & `app/` (`71db5d1`).

- Đã hoàn thiện đầy đủ **11/11 User Story** thuộc 3 epic `E-01…E-03` trên dữ liệu giả (cùng tạo sự kiện `D-14` và quản lý người dùng BTC `D-12`):
  - **E-01 (`US-01…05`):** Chi tiết sự kiện công khai + đóng nhận server (`409`); đăng ký chuẩn hóa/chống trùng/idempotency/giữ pending `sessionStorage`; handoff mã 256-bit; tra cứu đổi cookie `force_owner` 8h; hủy `registered` → `cancelled` có dialog xác nhận & khóa `expectedVersion`.
  - **E-02 (`US-06…09`):** Đăng nhập OTP 6 số (Mailpit); quản lý tài khoản/phân quyền 5 quyền theo sự kiện; tạo sự kiện mới; tìm/lọc giữ bộ lọc URL & chi tiết `S06` bằng bàn phím; check-in 1 lần `FOR UPDATE` (vá hồi quy `AC-08.2` tại `1543f59`); hoàn tác lý do 1–300 ký tự kèm audit `registration_version`.
  - **E-03 (`US-10…11`):** Báo cáo 5 `StatCard` `BR-12` (xử lý mẫu số `0`); xem trước & xuất CSV UTF-8 BOM 4 cột bất biến `REPEATABLE READ READ ONLY` + neutralize công thức.

---

### Mục 21. Integrated Frontend and Backend

- **Nguồn đối chiếu:** Commit `1543f59` (`src/ui/BtcEvent.tsx:682-708`), `docs/05-execution/ac-to-test-traceability.md` (`71db5d1`).

- Luồng End-to-End nối thông UI → API Route → Application → Domain → PostgreSQL thật xuyên suốt `S01` → `S02` → `S03` ↔ `S04` và `/btc/login` → `/btc` → `S05` → `S06` → `S07`.
- **Xử lý lỗi tích hợp xuyên story (`1543f59`):** Trên `main` (`c8be2ce`), khi `US-09` thêm nút hoàn tác trên `S06` đã ghi đè mất nút disabled `"Xác nhận check-in"` & thông báo `"không cộng lặp"` của `AC-08.2` (`btc-check-in.spec.ts:123` fail). Sau khi vá `src/ui/BtcEvent.tsx:682-708` và rebuild `.next`, cả nút check-in disabled lẫn nút undo riêng đều hoạt động đúng.

---

### Mục 22. Test Cases and Test Data

- **Nguồn đối chiếu:** `docs/05-execution/ac-to-test-traceability.md` (`71db5d1`), `db/fixtures/event.sql`, `scripts/demo-seed.mjs`.

#### 22.1. Dữ liệu kiểm thử & Fixture
- **DB test (`force_test:55433`, `tmpfs`):** Seed từ `db/fixtures/event.sql` (1 sự kiện `force-dev`, lịch `2026-12-20T02:00:00Z`–`04:00:00Z`). Mỗi suite xóa sạch fixture giữa các ca và chạy tuần tự (`fileParallelism: false`, `workers: 1`). Fixture `force-other` trong `btc-check-in.test.ts:114` được cố định `ON CONFLICT (public_code) DO UPDATE SET accepting_registrations = true`.
- **DB dev (`force_dev:55432`, volume bền):** `npm run db:demo` nạp 3 sự kiện mẫu (`force-dev` 26 lượt, `dem-giao-luu-tan-sinh-vien` 38 lượt, `workshop-thiet-ke-slide` 32 lượt gồm 24 checked & 3 cancelled — tổng 96 lượt mẫu `@example.com`) cùng 2 thành viên BTC mẫu (`hoang.nam@example.com`, `thu.ha@example.com`). Script từ chối chạy trên DB `_test`.

#### 22.2. Ma trận truy vết đầy đủ 36 AC → Unit / Integration / E2E (`71db5d1`)

| AC | Unit (`tests/unit/`) | DB / API Integration (`tests/integration/`) | Playwright E2E (`tests/e2e/`) |
| --- | --- | --- | --- |
| **AC-01.1** | — | `registration.test.ts` (GET event DTO + UTC ISO) | `registration.spec.ts:12` (`Asia/Ho_Chi_Minh`) |
| **AC-01.2** | — | `registration.test.ts` (`409 REGISTRATION_CLOSED`, race đóng nhận) | `registration.spec.ts:38` (chặn CTA, deep link, POST) |
| **AC-01.3** | — | `registration.test.ts` (404/503 thật) | `registration.spec.ts:12,48,122,240` (360/640, keyboard, 404) |
| **AC-02.1** | `registration.test.ts:7-34` | `registration.test.ts` (`422 fieldErrors`, raw JSON lỗi) | `registration.spec.ts:12` (ErrorSummary focus, giữ form) |
| **AC-02.2** | `registration.test.ts:35` | `registration.test.ts` (1 row/audit/receipt, rollback) | `registration.spec.ts:12` (chỉ báo sau `201`) |
| **AC-02.3** | — | `registration.test.ts` (race 12 req, `cancelled` unique) | `registration.spec.ts:96` (duplicate không PII) |
| **AC-02.4** | `registration.test.ts:35` | `registration.test.ts` (10 replay đồng thời, key khác) | `registration.spec.ts:61,188` (replay sau mất phản hồi/đóng) |
| **AC-02.5** | `create-limiter.test.ts:3` | `registration.test.ts` (`429/503/403 Origin`) | `registration.spec.ts:61,96,133,188,208` (offline, timeout 8s, double click) |
| **AC-03.1** | — | `owner-access.test.ts` | `owner-access.spec.ts:25,133` (giữ handoff) |
| **AC-03.2** | — | `owner-access.test.ts` | `owner-access.spec.ts:69,265,282` (`checked`/`cancelled`, auto-refresh) |
| **AC-03.3** | `owner-access.test.ts:6-15` | `owner-access.test.ts` (migration 003, quyền `force_app`) | `owner-access.spec.ts:25,79` (copy, reload, context khác) |
| **AC-04.1** | `owner-access.test.ts:16-30` | `owner-access.test.ts` (trùng hash 2 hồ sơ, sai event `401`) | `owner-access.spec.ts:25,229` (`GET 401` cũ không xóa cookie) |
| **AC-04.2** | `owner-access.test.ts:12-15` | `owner-access.test.ts` | `owner-access.spec.ts:56,91,101,111,145,184,245` |
| **AC-04.3** | `owner-access.test.ts:12-15,23` | `owner-access.test.ts` (body cap `8192`, Origin, MIME, `429`) | `owner-access.spec.ts:56,118,272` (keyboard, 360/640) |
| **AC-05.1** | `owner-access.test.ts:32-60` | `cancel.test.ts` (rollback, quyền cột `force_app`) | `cancel.spec.ts:26` (reload giữ `"Đã hủy"`) |
| **AC-05.2** | — | — | `cancel.spec.ts:26,125` (Escape, trả focus, 360px) |
| **AC-05.3** | `owner-access.test.ts:54-60` | `cancel.test.ts` (race 10 req, replay, `401/403`) | `cancel.spec.ts:64,81,103` (`409`, mất phản hồi, `503`) |
| **AC-06.1** | `btc-access.test.ts:51-156,167,215-272` | `btc-access.test.ts` (OTP hash/60s/5 lần/10p, D-10/12/14) | `btc-access.spec.ts:48,58,107,131,182,223` |
| **AC-06.2** | `btc-access.test.ts:158-166` | `btc-access.test.ts` (khóa user giữa phiên `401`) | `btc-access.spec.ts:92` + `btc-check-in.spec.ts:288` |
| **AC-06.3** | `btc-access.test.ts:167-177,251` | `btc-access.test.ts` (event B & lạ cùng `403`) | `btc-access.spec.ts:83` |
| **AC-07.1** | `btc-access.test.ts:274-313` | `btc-registrations.test.ts:105-141` (escape `%`/`_`) | `btc-registrations.spec.ts:56` *(DB session seed)* |
| **AC-07.2** | — | `btc-registrations.test.ts:109-120` (`eventTotal:0` vs `matched:0`) | `btc-registrations.spec.ts:56` (empty vs no-match + Bỏ lọc) |
| **AC-07.3** | `btc-access.test.ts:292-312` | `btc-registrations.test.ts:143-218` | `btc-registrations.spec.ts:100,162,253` (URL filter, `503` cũ) |
| **AC-08.1** | `btc-access.test.ts:315-437` | `btc-check-in.test.ts:123+` | `btc-check-in.spec.ts:72` (S05→S06, 4 tab BTC) |
| **AC-08.2** | `btc-access.test.ts:392-436` | `btc-check-in.test.ts` (`409`/`404`) | `btc-check-in.spec.ts:72` *(đã vá `1543f59`)* |
| **AC-08.3** | — | `btc-check-in.test.ts` (10 check-in & đua cancel US-05) | `btc-check-in.spec.ts:170` (`409` tự đọc lại) |
| **AC-08.4** | `btc-access.test.ts:357-366` | `btc-check-in.test.ts` (replay, rollback, `401/403/422`) | `btc-check-in.spec.ts:211,288,490` (offline, `503`, 360/640) |
| **AC-09.1** | `btc-access.test.ts:59-93` | `btc-check-in.test.ts:582+` | `btc-check-in.spec.ts:382` |
| **AC-09.2** | `btc-access.test.ts:62-70` | `btc-check-in.test.ts:582+` (`422`) | `btc-check-in.spec.ts:382,474` (rỗng, 300/301 emoji, Escape) |
| **AC-09.3** | `btc-access.test.ts:71-92` | `btc-check-in.test.ts:582+` (`403/409`/rollback/replay) | `btc-check-in.spec.ts:422` (mạng sau commit) |
| **AC-10.1** | `summary.test.ts:4-68` | `btc-summary.test.ts:121-166` | `btc-summary.spec.ts:64` *(thêm mới ở `1543f59`)* |
| **AC-10.2** | `summary.test.ts:5-60` | `btc-summary.test.ts:121-181` | `btc-summary.spec.ts:64,97` (5 `StatCard`, mẫu số `0`, 360/640) |
| **AC-10.3** | — | `btc-summary.test.ts:183-193` (`401/403`) | `btc-summary.spec.ts:64,97` (`503` ẩn số, 0 `no-show`) |
| **AC-11.1** | `export.test.ts:34-85,178-192` | `btc-export.test.ts:139-205` (`REPEATABLE READ`) | `btc-export.spec.ts:67` (0 query khi tải, khớp preview) |
| **AC-11.2** | `export.test.ts:17-85,98-128` | `btc-export.test.ts:207-240` (log sạch PII) | `btc-export.spec.ts:67` |
| **AC-11.3** | `export.test.ts:87-96,155-176` | `btc-export.test.ts:242-321` (rỗng, `401/403/422/429`) | `btc-export.spec.ts:121` (rỗng, `503` giữ preview, 360px) |

---

### Mục 23. Unit and Integration Test Results

- **Nguồn đối chiếu:** `docs/05-execution/release-notes-draft.md` & `ac-to-test-traceability.md` (`71db5d1`), [syllabus-audit-week-1-6.md](syllabus-audit-week-1-6.md).

| Tầng kiểm thử | Lệnh chạy | Nền `main` cũ (`c8be2ce`) | Nhánh `docs/syllabus-alignment-ba-qa` (`1543f59` + rebuild `.next`) | Chi tiết file |
| --- | --- | --- | --- | --- |
| **Typecheck** | `npm run typecheck` | Pass | **Pass** (0 lỗi) | `app/`, `src/`, `tests/` |
| **Unit** | `npm test` | `120/120` pass | **`120/120` pass** | **7/7 file:** `db-setup` (10), `btc-access` (28), `export` (9), `registration` (28), `owner-access` (36), `summary` (8), `create-limiter` (1) |
| **DB / API Integration** | `npm run test:integration` (`--env-file=.env.test`, `force_test:55433`) | `85/86` (`btc-check-in.test.ts:550` fail) | **`86/86` pass** | **8/8 file** |
| **Playwright E2E** | `npm run build` rồi `npm run test:e2e` (`force_test:55433`, cổng `3100`) | `57/60` (`btc-check-in.spec.ts:123` + `btc-registrations.spec.ts:69` fail) | **`62/62` pass** | **8/8 file** (gồm 2 ca mới `btc-summary.spec.ts`) |

*(Cập nhật bổ sung từ lịch sử Git: PR `#67` `b0307df` sau đó cũng chạy GitHub Actions CI pass `120/120` unit, `86/86` integration, `60/60` E2E + `4/4` nhóm Automated UAT; bản mở rộng EMS `24/12/2026` trên HEAD hiện tại ghi nhận `11/11` file / `156/156` unit test pass, `lint`, `typecheck`, `build` sạch.)*

---

### Mục 24. Updated Technical Documentation

- **Nguồn đối chiếu:** Commit `0323e46`, `ea5b76d`, `99c18c5`, `8a78010` (PR `#69` / `71db5d1`) và [docs/00-index.md](../00-index.md).

- Trên mốc `71db5d1`, nhóm đã đồng bộ toàn bộ `README.md`, `current-sprint-or-phase.md`, `acceptance-criteria.md`, `data-and-api-contracts.md`, `screen-specs.md`, `tasks-checklist.md`, bổ sung `ac-to-test-traceability.md`, `opportunity-backlog.md`, bảng Canvas trong `evidence-and-traceability.md`, và trọn bộ tài liệu Tuần 5–6.
- Trên HEAD hiện tại (`35f89ea`), `README.md`, `docs/00-index.md`, `current-sprint-or-phase.md`, `decision-log.md` (`D-15…D-23`) và `ems-3-actor-audit-and-architecture.md` đã được cập nhật cho bản EMS 3 Actor ngày 24/12/2026 *(lưu ý nhỏ: `docs/05-execution/btc-guide.md` vẫn giữ ngữ cảnh bàn giao US-06 cũ)*.

---

## Tuần 5 — Verify & Release (Mục 25 → 30)

### Mục 25. Test Execution Report

- **Nguồn đối chiếu:** `docs/05-execution/release-notes-draft.md` (`71db5d1`) và `docs/05-execution/FINAL-DELIVERY-STATUS.md` (`b0307df`, PR `#67`).

**Tiến trình thực thi kiểm thử qua các PR (mốc `force-core-2026-11-27`):**

| Mốc / PR | Unit | Integration (`force_test`) | Playwright E2E | Ghi chú xác minh |
| --- | ---: | ---: | ---: | --- |
| `US-01/02` (`#44`, 01/12) | 39/39 | 20/20 | 14/14 | Production server Chromium |
| `US-03/04` (`#44`, 02/12) | 60/60 | 33/33 | 32/32 | Qua review 3 lớp (`BH/EC/VG`) |
| `US-05` (`#57`, 04/12) | 75/75 | 47/47 | 37/37 | Thêm `cancel.test.ts` & `cancel.spec.ts` |
| `US-06` (`#59`, 04/12) | 80/80 | 51/51 | 41/41 | OTP Mailpit / outbox file |
| `US-07` (`#60`, 10/12) | 98/98 | 68/68 | 50/50 | Tìm/lọc `%`/`_`, giữ URL |
| `US-08` (`#61`, 11/12) | 101/101 | 75/75 | 55/55 | Race `FOR UPDATE` + replay |
| `US-09` (`#62`, 11/12) | 103/103 | *(chưa chạy do thiếu Docker)* | *(chưa chạy)* | Gây hồi quy `DEF-03`/`DEF-04` trên `main` |
| `US-11` (`#64`, `c8be2ce`, 12/12) | 120/120 | 85/86 | 57/60 | Riêng `US-11` pass (`3/3` int, `2/2` E2E); fail ở `US-08`/`US-07` |
| **Fix & Audit (`#69`, `1543f59`, 21/12)** | **120/120** | **86/86** | **62/62** | `typecheck` pass, rebuild `.next`, `force_test:55433` |

---

### Mục 26. Defect Log (`DEF-01` → `DEF-07`)

- **Nguồn đối chiếu:** `docs/05-execution/release-notes-draft.md` (`71db5d1`).

| ID | Nguồn / Commit phát hiện | Mức độ | Mô tả lỗi & tác động AC | Trạng thái & cách xử lý |
| --- | --- | --- | --- | --- |
| **DEF-01** | `spec-us-01-02` (`B1`–`B9`, `E1`, `V1`–`V3`) | Medium | Nhánh `4xx` xóa pending kể cả `403/STATE_CONFLICT`; parser nhận NUL; race đóng nhận giữa SELECT và INSERT; guard `_test` chạy sau migrate | **Closed** — Vá trước PR `#44` (`6435ae9`) |
| **DEF-02** | `spec-us-03-04` (`BH-01`–`08`, `EC-01`–`04`, `VG-01/02`) | Medium | `GET 401` xóa cookie mới ở tab khác; S04/handoff thiếu mounted guard; `owner_sessions` mở `INSERT` rộng; focus lúc logout gọi lại GET | **Closed** — Vá trước PR `#44` (`6435ae9`) |
| **DEF-03** | PR `#62` (`0c5137e`), `src/ui/BtcEvent.tsx:682-700` | High (`AC-08.2`) | Khi hồ sơ `checked`, UI `US-09` ghi đè mất nút disabled `"Xác nhận check-in"` & text `"không cộng lặp"`, làm fail `btc-check-in.spec.ts:123` | **Verified (`1543f59`)** — Giữ cả khối check-in disabled + undo riêng; pass `62/62` E2E |
| **DEF-04** | PR `#62` (`0c5137e`), `tests/integration/btc-check-in.test.ts:114,547-550` | Medium | So sánh `row_to_json(audit_entries)` trước/sau `007_undo_check_in.sql` thêm 2 cột → fail `85/86`; fixture `force-other` dùng `DO NOTHING` làm lệch cờ | **Verified (`1543f59`)** — So đúng cột gốc + `reason IS NULL AND registration_version IS NULL`, `DO UPDATE` cho `force-other`; pass `86/86` integration |
| **DEF-05** | `tests/e2e/btc-registrations.spec.ts:69` & `btc-export.spec.ts` | Low / Flaky | Đăng nhập OTP qua HTTP ở nhiều suite liên tiếp chạm cap `btcLimiter` (`30/phút`) gây `429` | **Verified (`1543f59`)** — Đổi sang seed `btc_sessions` DB `_test` trực tiếp (giữ `btc-access.spec.ts` test OTP thật); pass `62/62` E2E |
| **DEF-06** | `US-10` trên `c8be2ce` | Medium (Gap) | `US-10` mới có unit + integration, thiếu E2E kiểm 5 `StatCard`, nhãn mẫu số `0`, lỗi `503` ẩn số liệu & `360px`/`640px` | **Verified (`1543f59`)** — Thêm `tests/e2e/btc-summary.spec.ts` (2 ca); pass trong `62/62` E2E |
| **DEF-07** | `docs/` so với `c8be2ce` | Medium (Drift) | `README.md`, `current-sprint-or-phase.md`, `acceptance-criteria.md`, `screen-specs.md`, `data-and-api-contracts.md` tụt sau PR `#59`–`#64` | **Fixed in branch** (PR `#68`/`#69`) |

---

### Mục 27. UAT Results

- **Nguồn đối chiếu:** [syllabus-audit-week-1-6.md](syllabus-audit-week-1-6.md) mục 27; `docs/05-execution/FINAL-DELIVERY-STATUS.md` & `uat-results.md` (`b0307df`, PR `#67`).

- **Hiện trạng trung thực (Human UAT):** **CHƯA thực hiện UAT với người dùng ngoài nhóm / đại diện VSC.** Các câu hỏi mở `OQ-01…10` vẫn giữ nguyên trạng thái mở; không có biên bản xác nhận nghiệm thu từ client hoặc giảng viên trong repo.
- **Bổ sung kỹ thuật từ PR `#67` (`b0307df`):** Đã có **Automated UAT** (`tests/uat/uat-acceptance.spec.ts`, ánh xạ 15 kịch bản qua 4 nhóm test Playwright, pass trên CI GitHub Actions `#50504905344`). *Automated UAT không được tính thay cho Human UAT.*

---

### Mục 28. Deployed MVP

- **Nguồn đối chiếu:** [syllabus-audit-week-1-6.md](syllabus-audit-week-1-6.md) mục 28; [current-sprint-or-phase.md](current-sprint-or-phase.md) và [README.md](../../README.md) (cập nhật 24/12/2026).

- **Tại mốc `force-core-2026-11-27` (`71db5d1` / PR `#69`):** **Chưa có URL triển khai công khai**; ứng dụng chỉ chạy cục bộ `http://127.0.0.1:3000` qua Docker Compose + Mailpit (`127.0.0.1:8025`), chưa chốt hosting dữ liệu thật (`OQ-02`, `OQ-10`).
- **Cập nhật thực tế ngày 24/12/2026 (`D-23`, commit `57cc837`):** Bản mở rộng **Force EMS 3 Actor** (dữ liệu mẫu trình bày `npm run db:demo`, không phải dữ liệu thật VSC) đã được triển khai live trên **Vercel (`sin1` Singapore, `Node 24.x`)** tại **`https://force-delta.vercel.app`**, kết nối **Supabase `force-events` (`ap-southeast-1` Singapore, PostgreSQL 17, pooler `:6543`, bật RLS, role tối thiểu `force_app`)** và xác minh email thật **Resend (`mail.force.ap.vn`)**. Tên miền riêng `force.ap.vn` đang chờ Vercel cập nhật PSL `.ap.vn`.

---

### Mục 29. Release Notes

- **Nguồn đối chiếu:** `docs/05-execution/release-notes-draft.md` (`71db5d1`, bản nháp `v0.1.0-dev` — Core Dev `force-core-2026-11-27`).

- **Điểm nổi bật (11/11 US — `E-01…E-03`):**
  1. **Luồng Sinh viên (`US-01…05`):** Trang sự kiện múi giờ Việt Nam + khóa server `409 REGISTRATION_CLOSED`; đăng ký tên/email chuẩn hóa + chống trùng + đối soát `requestKey` qua `sessionStorage`; handoff mã riêng `<id>.<secret256bit>` + cookie `force_owner` 8h; hủy `registered` → `cancelled` khóa lạc quan `expectedVersion`.
  2. **Không gian BTC (`US-06…09`):** Đăng nhập email + OTP 6 số qua Mailpit; quản lý user & phân quyền 5 quyền (`/btc/users`); tạo sự kiện (`/btc/events/new`, `D-14`); tìm kiếm thoát `%`/`_` & lọc URL; check-in nguyên tử 1 lần (`FOR UPDATE`); hoàn tác có lý do 1–300 code point kèm audit version.
  3. **Báo cáo & Xuất CSV (`US-10…11`):** 5 `StatCard` `BR-12` (xử lý mẫu số `0`); xem trước & tải CSV UTF-8 BOM 4 cột từ snapshot `REPEATABLE READ READ ONLY` + vô hiệu hóa công thức (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Giới hạn đã biết (Known Limitations):** Chỉ dùng dữ liệu hư cấu; `OQ-01…10` vẫn mở; chưa có email/QR/camera/MSSV/waitlist thật trong mốc core `27/11`; mất mã truy cập riêng chưa cấp lại (`OQ-06`); chưa có UAT/pilot VSC.

---

### Mục 30. Product Usage Guide

- **Nguồn đối chiếu:** `docs/05-execution/product-usage-guide-draft.md` (`71db5d1`) và [btc-guide.md](btc-guide.md).

#### 30.1. Dành cho Sinh viên tham gia (`E-01`)
1. **Xem & Đăng ký (`S01` → `S02`):** Mở `/events/force-dev` → kiểm tra lịch `Asia/Ho_Chi_Minh (UTC+07:00)` & trạng thái mở/đóng → bấm **Đăng ký tham gia** → nhập Họ tên (2–80 ký tự) & Email giả hợp lệ. Nếu sai trường, hộp tóm tắt lỗi focus về đúng ô; nếu mất mạng/timeout `8 giây`, **không tạo lượt mới** mà bấm nút đối soát cùng lượt đang giữ trong tab.
2. **Giữ mã riêng & Tra cứu (`S03` ↔ `S04`):** Sao chép **Mã truy cập riêng** (`<id>.<secret>`) ra ngoài tab, tick xác nhận đã lưu rồi bấm **Đã lưu, xem hồ sơ** (cookie `8 giờ`). Khi mở trên tab/thiết bị khác: vào `/events/{eventCode}/lookup` dán mã riêng. *(Mất mã trong bản dev chưa cấp lại.)*
3. **Hủy đăng ký (`US-05`):** Tại trạng thái **Đã đăng ký**, bấm **Hủy đăng ký** → hộp thoại *"Hủy đăng ký này?"* → `Escape` / **Giữ đăng ký** (không đổi state) hoặc **Xác nhận hủy** (`cancelled`, không xóa lịch sử, không tự đăng ký lại cùng email).

#### 30.2. Dành cho Ban tổ chức & Cộng tác viên (`E-02` & `E-03`) — 4 tab hiện hành
1. **Đăng nhập (`/btc/login`):** Tạo quản trị đầu tiên `npm run db:btc:admin -- --email ten@example.com --name "Tên BTC"` → nhập email → lấy OTP 6 số tại Mailpit `http://127.0.0.1:8025` (hạn 10 phút, sai tối đa 5 lần, chờ 60 giây gửi lại).
2. **Điều hướng sự kiện (`/btc/events/{eventCode}` — đúng 4 tab, không còn `Check-in · Sắp có`):**
   - **Tab 1 — Tổng quan** (`/btc/events/{eventCode}`): số liệu nhanh (nếu có `report`), mô tả, lịch/địa điểm, link công khai & quyền của bạn.
   - **Tab 2 — Người đăng ký** (`/registrations`): tìm tên/email/mã (`Enter` hoặc trễ 300ms), lọc 3 trạng thái giữ trên URL; lỗi mạng giữ dữ liệu cũ kèm nhãn `"chưa làm mới"`; bấm mở chi tiết `S06` để **Xác nhận check-in** (khóa + `"không cộng lặp"` khi đã `checked`) hoặc **Hoàn tác ghi nhận tham dự** (tách biệt bên dưới, lý do 1–300 ký tự).
   - **Tab 3 — Ban tổ chức** (`/team`): danh sách **Ban tổ chức** (`admin`) và **Cộng tác viên** (`member`) được phân công cùng 5 quyền; quản trị có lối tắt sang `/btc/users`.
   - **Tab 4 — Báo cáo** (`/report`): 5 thẻ số liệu `BR-12` (mẫu số `0` hiện nhãn rõ) + snapshot xem trước CSV 4 cột (gồm `Đã hủy`) + **Tải tệp CSV** không query ngầm (dùng **Làm mới xem trước** để lấy snapshot mới).

*(Ghi chú: ở bản mở rộng EMS ngày 24/12/2026 trên `main`, khu BTC đã mở rộng thêm đăng nhập mật khẩu tại `/login`, quản lý CLB `/btc/clubs`, tài liệu PDF, cuộc thi/giám khảo và 7 tab — xem [README.md](../../README.md).)*

---

## Tuần 6 — Validate & Showcase (Mục 31 → 36)

### Mục 31. Final Working Product

- **Nguồn đối chiếu:** Commit `1543f59` (`71db5d1`, mốc `force-core-2026-11-27`) và `57cc837` / `35f89ea` (mốc EMS mở rộng 24/12/2026).

- **Sản phẩm Core Dev (`force-core-2026-11-27`):** Đủ **11/11 User Story (`E-01…E-03`)**, hoạt động ổn định trên Docker Compose + PostgreSQL `16.16` + Mailpit `v1.21`, xác minh đạt **`typecheck` pass, `120/120` unit, `86/86` integration, `62/62` Playwright E2E** trên `force_test:55433` (sau vá `DEF-03…06` và rebuild `.next`).
- **Mở rộng thực tế hiện có trên `main`:** Bản **Force EMS 3 Actor** chạy live tại `https://force-delta.vercel.app` (dữ liệu mẫu), `lint`/`typecheck`/`build` sạch, `156/156` unit test pass. Cả hai mốc đều **chưa phải pilot dữ liệu thật VSC** (`OQ-01…10` mở).

---

### Mục 32. Complete SDLC Artifact Repository

- **Nguồn đối chiếu:** [docs/00-index.md](../00-index.md), [docs/_archive/README.md](../_archive/README.md), [manifest.json](../_archive/drafts-and-superseded/manifest.json), `_bmad-output/`.

| Lớp hiện vật SDLC | Vị trí trong kho | Nội dung lưu vết |
| --- | --- | --- |
| **Knowledge Vault chuẩn (chỉ 1 nguồn)** | `docs/00-index.md`, `01-product/`, `02-architecture/`, `03-ui-ux/`, `04-engineering-rules/`, `05-execution/` | Tinh gọn từ 106 → 15 tệp chuẩn (`D-04`), không tạo nguồn cạnh tranh |
| **Kho lưu trữ gốc có SHA-256** | `docs/_archive/drafts-and-superseded/vault-before-2026-12-01.tar.gz` + `manifest.json` + `review-TV09-9ad899d.md.txt` | **152 tệp gốc** (bài tuần 1–3, research 16/11, UX 18/11, PRD/arch 27/11, team/board/templates, demo cũ) |
| **Implementation Specs & Review** | `_bmad-output/implementation-artifacts/spec-us-*.md` (HEAD giữ `01-02`, `03-04`, `05`, `06`; `07`–`11` & retro lưu ở `71db5d1`) | `<frozen-after-approval>`, Review Triage Logs, Verification Notes |
| **Mã nguồn, DB & Tests** | `app/`, `src/`, `db/migrations/`, `scripts/`, `tests/`, `compose.yaml`, `package.json` | 7 migration core (HEAD 15 migration), 3 tầng test (unit / integration / E2E) |
| **Release & Showcase (mốc core)** | `71db5d1` (`release-notes-draft.md`, `ac-to-test-traceability.md`, `product-usage-guide-draft.md`, `ai-skills-kit-*.md`, `product-value-assessment-draft.md`, `final-demo-script.md`, `epic-1-3-retrospective.md`) & `b0307df` (`ci.yml`, `Force-Final-Presentation.pptx`, 12 screenshots) | Lưu toàn vẹn trong lịch sử Git |
| **Kiểm tra tự động tài liệu** | `scripts/check-doc-links.py` & `git diff --check` | Kiểm toàn bộ link nội bộ Markdown/Obsidian & lỗi whitespace |

---

### Mục 33. AI Skills Kit (Đủ 4/4 vai trò: PO, BA, Developer, QA)

- **Nguồn đối chiếu:** `docs/04-engineering-rules/ai-skills-kit-ba-qa.md` & `ai-skills-kit-po-dev.md` (`71db5d1`), [coding-and-testing-rules.md](../04-engineering-rules/coding-and-testing-rules.md), [AGENTS.md](../../AGENTS.md).
- Hệ công cụ ghim phiên bản **BMAD Core + BMM `6.12.4`** (29 skill, `.tools/BMAD-METHOD/`) và **UI UX Pro Max `2.15.0`** (adapter `tools/skills/ui-ux-pro-max/`, kiểm checksum). **Không bịa đặt skill không tồn tại** (`bmad-agent-po`, `bmad-ingest`, `bmad-shard-pro` không có trong bản cài BMAD 6.12.4).

| Vai trò | Skill thật sử dụng | Quy trình tái sử dụng & Guardrail chính |
| --- | --- | --- |
| **Product Owner (PO)** | `bmad-agent-pm` (John), `bmad-forge-idea`, `bmad-prfaq`, `bmad-product-brief`, `bmad-prd`, `bmad-sprint-planning`, `bmad-correct-course`, `bmad-retrospective` | **`PO-01` Scope Guard:** xếp thứ tự `E-01 → E-02 → E-03`, chặn trượt sang non-goals/`DX-01…08`, ghi `D-xx` thật trước code. **`PO-02` Go/No-Go Gate:** tách dữ liệu demo vs thật, Output vs Outcome, giữ `OQ-01…10` trung thực |
| **Business Analyst (BA)** | `bmad-agent-analyst` (Mary), `bmad-spec`, `bmad-create-epics-and-stories`, `bmad-project-context`, `bmad-review`, `superpowers-review` | **`BA-01` Evidence-Grounded Spec:** lập `I/O & Edge-Case Matrix` phủ Unicode/NUL/`401/403`/`409`/`429`/`503`/360px, khóa `<frozen-after-approval>`. **`BA-02` Doc Alignment:** mỗi AC đủ neo `BR` + `Data/API` + `Screen surface`, đúng 3 nhãn trạng thái |
| **Developer** | `bmad-agent-architect` (Winston), `bmad-agent-dev` (Amelia), `bmad-architecture`, `bmad-build`, `bmad-walkthrough`, `bmad-code-review`, `ui-ux-pro-max` | **`DEV-01` Stack & Layering:** Next.js 16 (tra `node_modules/next/dist/docs/`), pure TS `domain/`. **`DEV-02` 6 Guardrail thực chiến:** (1) `authorizeBtcRequest` đồng nhất `403`, (2) `FOR UPDATE` + `requestKey` + audit cùng tx, (3) cẩn trọng `row_to_json`/fixture khi thêm migration, (4) bảo toàn AC cũ trên `BtcEvent.tsx`, (5) DB `_test:55433` + seed session tránh `btcLimiter` + `build` trước E2E, (6) không sửa `<frozen-after-approval>` hoặc lane ngoài |
| **Quality Assurance (QA)** | `bmad-code-review`, `bmad-qa-generate-e2e-tests`, `bmad-retrospective`, `superpowers-review` | **`QA-01` 6 nhóm Edge Case bắt buộc:** (1) biên Unicode/NUL/CSV formula, (2) `401/403`/CSRF/không lộ secret, (3) `503` giữ `"chưa làm mới"` vs ẩn số vs `requestKey` đối soát, (4) race `FOR UPDATE` & rollback audit, (5) `360px`/`640px`/bàn phím/focus, (6) cô lập `_test`. **`QA-02` Verification Gate:** chạy đủ `lint → typecheck → test → test:integration → build → test:e2e → check-doc-links → diff --check` |

---

### Mục 34. Product Value Assessment (Output vs Outcome)

- **Nguồn đối chiếu:** `docs/05-execution/product-value-assessment-draft.md` (`71db5d1`).

| Khía cạnh giá trị | Product Output (**đã kiểm chứng trên core dev**) | Product Outcome (**chưa có baseline/UAT tại VSC**) |
| --- | --- | --- |
| **Giảm trùng lặp & lệch danh sách (`P-01`)** | Race 12 request cùng email chỉ 1 thắng; `UNIQUE(event_id, normalized_email)` gồm `cancelled`; transaction `FOR UPDATE` chống race check-in vs hủy | Chưa đo tỷ lệ giảm lỗi nhập liệu/trùng tên thực tế so với Google Forms + Sheets trong một sự kiện VSC (`RD-A01`) |
| **Sinh viên rõ kết quả, tự tìm lại & tự hủy (`P-04`)** | Replay an toàn khi mất mạng, lookup/logout/`401`/`403`, tách bạch `"Đã đăng ký"` vs `"Đã tham dự"` | Chưa thử nhiệm vụ thực tế với SV VSC để đo tỷ lệ tự hoàn thành, xử lý mất mã (`OQ-06`) hay tác động báo vắng (`RD-A05/09`) |
| **BTC check-in chính xác & hoàn tác có dấu vết (`P-02`)** | Khóa nút trùng `"không cộng lặp"` (`AC-08.2`), 10 check-in đồng thời chỉ 1 thắng, đối soát `requestKey`, audit trước/sau khi undo | Chưa đo tốc độ tại cửa khi mạng yếu/đông người (`OQ-09`) hoặc quyết định MSSV/QR (`OQ-03/07`) |
| **Minh bạch số liệu & báo cáo (`P-03`)** | Công thức `2/1/1 → 4/3/33%`, mẫu số `0`, ẩn số liệu khi `503`/thiếu quyền, preview khớp 100% CSV tải về & chống formula injection | Chưa đo thời gian chốt báo cáo thực tế so với đối chiếu thủ công >2 giờ (`RD-A03`); mẫu cột thật chờ `OQ-08` |

- **Guardrail & khung đo đề xuất cho pilot:** (1) Tỷ lệ tự hoàn thành tác vụ; (2) Lỗi trùng/check-in lặp khi thao tác 2 thiết bị song song; (3) Thời gian chốt báo cáo từ kết thúc check-in → xuất CSV khớp danh sách (đối chứng với Forms/Sheets trên kịch bản ~50–100 lượt); (4) Tác dụng phụ cần theo dõi (tỷ lệ mất mã truy cập riêng, hiểu nhầm `"Đã đăng ký"` vs `"Đã tham dự"`).

---

### Mục 35. Final Presentation (Kịch bản Demo cuối kỳ & Slide/Video)

- **Nguồn đối chiếu:** `docs/05-execution/final-demo-script.md` (`71db5d1`) và `docs/05-execution/Force-Final-Presentation.pptx` (`b0307df`, PR `#67`).

#### 35.1. Kịch bản Demo trực tiếp 6–8 phút (`final-demo-script.md`)

| Phần | Thời lượng | Nội dung trình bày & thao tác live |
| --- | :---: | --- |
| **0. Chuẩn bị** | Trước giờ G | `docker compose up -d --wait db db-test mail` → `db:migrate` → `db:seed` → `db:btc:admin` → `db:demo` → `npm run dev`; mở 3 tab: `/events/force-dev`, Mailpit (`:8025`), `/btc/login` |
| **1. Mở đầu & Phạm vi** | 1 phút | Nêu bài toán Forms+Sheets, minh bạch khảo sát tuần 2 là `imported-unverified`, giữ nguyên `OQ-01…10`, khóa core 11 story dữ liệu hư cấu |
| **2. Luồng SV (`E-01`)** | 2 phút | `S01` múi giờ Việt Nam → `S02` lỗi email (`ErrorSummary` focus) → đăng ký thành công → thử trùng (không lộ PII) → lưu mã riêng 256-bit → `S03`/ẩn danh `S04` → `US-05` dialog `Escape` rồi xác nhận hủy |
| **3. Luồng BTC (`E-02`)** | 2.5 phút | `/btc/login` nhận OTP 6 số từ Mailpit → `/btc/users` chỉ phân quyền server (khác `DX-08`) → 4 tab BTC → `S05` lọc **Đã hủy** thấy hồ sơ vừa hủy → mở `S06` check-in 1 lần (nút khóa `"không cộng lặp"`) → undo lý do trống bị giữ dialog → nhập lý do hợp lệ, giữ audit cũ |
| **4. Báo cáo (`E-03`)** | 1.5 phút | `S07` 5 `StatCard` (mẫu số còn hiệu lực, không `no-show`) → preview CSV 4 cột (gồm `Đã hủy`) → tải đúng snapshot bất biến & giải thích vô hiệu công thức |
| **5. Kết luận** | 1 phút | Quy trình AI-Native BMAD + kiểm chứng `typecheck`, `120/120` unit, `86/86` integration, `62/62` E2E trên `force_test:55433` + việc còn mở (`OQ-01…10`) |

#### 35.2. Hiện trạng Slide Deck & Video
- **Slide Deck:** Không có trên cây thư mục HEAD hiện tại (`35f89ea`), nhưng **đã tồn tại tệp `docs/05-execution/Force-Final-Presentation.pptx` (1.44 MB, nhúng 12 ảnh chụp UI thật)** trong lịch sử Git tại PR `#67` (`b0307df`). Nhóm nên trích xuất lại tệp này (hoặc cập nhật thêm slide mở rộng EMS + link live Vercel) trước buổi bảo vệ.
- **Video demo dự phòng:** **Chưa có trong repository** (output ngoài repo, nhóm cần tự quay dự phòng phòng sự cố mạng/Docker).

---

### Mục 36. Team Retrospective

- **Nguồn đối chiếu:** `_bmad-output/implementation-artifacts/epic-1-3-retrospective.md` (`71db5d1`, phương pháp `bmad-retrospective`).
- **Kết luận nghiệm thu nội bộ (Verdict):** **`accepted-with-open-items`** (đạt chức năng core dev dữ liệu giả & kỷ luật kiến trúc phân tầng; còn mở: đồng bộ PR/Board và các đầu ra ngoài repo như Human UAT VSC, baseline KPI, video demo).

#### 36.1. Điểm làm tốt (What Went Well — có bằng chứng)
1. **Tinh gọn kho tri thức đúng lúc (`0947989`, `D-04`):** Giảm từ 106 → 15 tệp Markdown chuẩn kèm snapshot archive SHA-256 152 tệp, giúp thành viên & coding agent bám đúng spec từng story.
2. **Kỷ luật ranh giới module & khóa spec (`CORE-T02` `#58`):** Duy trì xuyên suốt `app/` → `src/application/` → `src/domain/` ← `src/infrastructure/`; dùng `<frozen-after-approval>` ngăn trượt phạm vi sang MSSV/QR/waitlist (`DX-01…08`).
3. **Toàn vẹn dữ liệu mức DB:** Mọi mutation dùng transaction ngắn với `command_receipts` + `audit_entries` nguyên tử, `pg_advisory_xact_lock`, `FOR UPDATE`, và phân quyền cột tối thiểu cho `force_app`.
4. **Review đa lớp phát hiện sớm bug tinh vi:** Review 3 lớp ở `US-01/02` và `US-03/04` vá kịp `GET 401` xóa cookie mới, closure unmount khi chờ `201`, parser nhận NUL, `GRANT INSERT` quá rộng.

#### 36.2. Điểm chưa ổn & Nguyên nhân gốc
1. **Hồi quy xuyên story trên màn hình chung (`DEF-03`, `DEF-04`):** PR `#62` (`US-09`) sửa `src/ui/BtcEvent.tsx` ghi đè hành vi `AC-08.2` của `US-08` và thêm cột `007_undo_check_in.sql` làm lệch test `row_to_json`; do thiếu Docker khi làm `US-09` nên lỗi không bị chặn trước merge.
2. **Rate limiter chia sẻ giữa nhiều E2E suite (`DEF-05`):** `btc-registrations.spec.ts` & `btc-export.spec.ts` gọi OTP HTTP liên tiếp gây chạm trần 30/phút của `btcLimiter` (`src/infrastructure/create-limiter.ts`).
3. **Tài liệu vận hành tụt sau tốc độ code Tuần 4 (`DEF-07`):** PR `#59`–`#64` ưu tiên code và `spec-us-*.md`, bỏ qua bước cập nhật đồng bộ `docs/`.
4. **Thiếu E2E riêng cho `US-10` (`DEF-06`) & thiếu xác minh thực địa VSC (`OQ-01…10`):** Đã vá `DEF-06` bằng `btc-summary.spec.ts` ở `1543f59`; riêng tiếp xúc chính thức với VSC vẫn còn mở.

#### 36.3. Action Items cải tiến

| ID | Hành động cải tiến | Chủ sở hữu đề xuất | Trạng thái / Điều kiện kiểm chứng |
| --- | --- | --- | --- |
| **AI-01** | Khôi phục nút disabled `"Xác nhận check-in"` + `"không cộng lặp"`, sửa test cột gốc `audit_entries`, seed DB session cho E2E BTC, thêm `btc-summary.spec.ts` | BA/QA Lead + Owner tích hợp | **Đã hoàn tất & xác minh** ở `1543f59` (`120/120` unit, `86/86` int, `62/62` E2E) |
| **AI-02** | Bắt buộc chạy full regression (`test:integration` + `test:e2e` trên `_test` / CI) trước khi merge PR; cấm merge PR chỉ pass unit | Owner tích hợp (`TV01`) | Đưa vào checklist PR ([coding-and-testing-rules.md](../04-engineering-rules/coding-and-testing-rules.md)) |
| **AI-03** | Cập nhật đồng bộ `docs/` và bảng AC-to-Test ngay trong cùng PR mỗi story; không để lệch quá 1 PR | BA Lead & tác giả PR | Áp dụng từ PR `#68`/`#69` |
| **AI-04** | Hoàn tất đầu ra ngoài repo trước bảo vệ: đồng bộ GitHub Board, chuẩn bị slide (`Force-Final-Presentation.pptx` ở `b0307df`) + quay video backup, và tổ chức UAT thực tế nếu được giảng viên/VSC xác nhận | Nhóm phụ trách `#65`, `#66` & cả nhóm | Theo [syllabus-audit-week-1-6.md](syllabus-audit-week-1-6.md) mục 3 |

---

## Phụ lục — Danh sách mục còn thiếu nguồn ngoài repo (Không tự bịa)

Để đảm bảo tính trung thực học thuật tuyệt đối khi nộp cuối kỳ, các mục sau **chưa có bằng chứng thật trong repository**:
1. **Dữ liệu khảo sát thô từng người** (`TV04` n=8, `TV05` n=6), xác nhận người trả lời thuộc **VSC**, và frame Miro trực tiếp của **Product Opportunity Canvas**.
2. **Baseline KPI thực tế tại VSC** (tỷ lệ trùng/no-show, thời gian check-in, thời gian lập báo cáo) — chưa có để cam kết con số cải thiện định lượng.
3. **Human UAT Results** từ người dùng ngoài nhóm / đại diện VSC (`OQ-01…10` vẫn giữ mở; Automated UAT không thay thế Human UAT).
4. **Video demo dự phòng** và **đồng bộ trạng thái GitHub Project Board** (nằm ngoài thao tác Markdown local). *(Slide `Force-Final-Presentation.pptx` hiện có trong commit `b0307df`, cần lấy ra nếu nộp kèm; URL live Vercel `https://force-delta.vercel.app` thuộc bản mở rộng EMS 24/12 dùng dữ liệu mẫu.)*
