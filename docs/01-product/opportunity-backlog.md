---
title: Force — Opportunity Backlog (Tổng hợp ứng viên Tuần 1)
status: active
evidence_status: imported-unverified
scope: force-core-2026-11-27
updated: 2026-12-21
tags: [force, product, opportunity, discovery]
---

# Opportunity Backlog (Tổng hợp bài toán ứng viên Tuần 1)

Tài liệu này tổng hợp trung thực toàn bộ bài toán và hướng phạm vi ứng viên **thực sự xuất hiện trong kho lưu trữ Tuần 1** ([docs/_archive/README.md](../_archive/README.md), member `docs/discovery/results/Week-1/TV01.md`…`TV10.md` trong snapshot `vault-before-2026-12-01.tar.gz`), làm cơ sở truy vết cho quyết định **`D-01` (10/11/2026)** tại [decision-log.md](../05-execution/decision-log.md) và mục 1 của [checklist-evidence-map.md](../05-execution/checklist-evidence-map.md).

> [!IMPORTANT]
> **Ranh giới bằng chứng:** Toàn bộ đề xuất trong Tuần 1 đều là **giả thuyết khám phá từ nguồn công khai / kinh nghiệm suy luận**, chưa phỏng vấn hoặc được CLB Kỹ năng VKU (**VSC**) xác nhận hợp tác hay nhu cầu. Trong 10 báo cáo Tuần 1 ở archive, **6/10 tệp chỉ là template khung (`Todo`)**, và **4/10 tệp có nội dung đều hướng tới cùng một client tiềm năng là VSC** — **không có ≥ 3 đề tài/client độc lập hoàn toàn khác lĩnh vực** trong archive. Tài liệu này không bịa thêm đề tài ngoài archive.

---

## 1. Bảng so sánh các bài toán ứng viên thực tế từ archive Tuần 1

| Mã | Tên bài toán / hướng ứng viên | Nguồn archive / thành viên | Đối tượng & vấn đề chính được nêu | Bằng chứng hiện có (mức độ) | Quyết định / xử lý theo `D-01` & `force-core-2026-11-27` |
| --- | --- | --- | --- | --- | --- |
| **OPP-01** | **Đăng ký, chống trùng & đồng bộ danh sách đăng ký/tham dự sự kiện CLB** | `W1-TV01.md` (mục 3–4, `Done`, 07/11); `W1-TV07.md` (mục 3–4, `Review`, 08/11); `W1-TV10.md` (mục 3–4, `Done`, 07–09/11) | **BTC & Sinh viên:** danh sách đăng ký và tham dự tách rời; nhiều người cùng sửa Google Sheets gây lệch/mất bản ghi; một người đăng ký lặp nhiều lần hoặc nhập sai/thiếu thông tin; SV không biết mình đã được ghi nhận chưa. | **Giả thuyết** (nguồn công khai `SRC-TV01-01…04`, chưa khảo sát VSC ở Tuần 1; Tuần 2 mới bổ sung khảo sát khám phá chưa xác minh tại [evidence-and-traceability.md](evidence-and-traceability.md)). | **CHỌN VÀO LÕI (`D-01` → `FR-01…05`, `FR-08`).** Phù hợp mục tiêu hẹp 1 CLB, tạo thành 1 danh sách tập trung có 3 trạng thái (`registered`, `checked`, `cancelled`) và kiểm tra trùng theo sự kiện/email (`US-01…04`, `US-07`). |
| **OPP-02** | **Ghi nhận tham dự (check-in) & tra cứu ngoại lệ tại cửa** | `W1-TV01.md` (mục 3–4); `W1-TV03.md` (mục 3–4, ghi ngày 10/11, `Todo`); `W1-TV07.md` (mục 3–4); `W1-TV10.md` (mục 3–4) | **BTC / nhân sự trực cửa & Sinh viên:** điểm danh bằng giấy hoặc `Ctrl+F` trên Sheets gây hàng chờ, nhầm lẫn/sót người, khó xử lý khi người đến không thấy tên hoặc ghi nhận nhầm. *(Riêng `TV03` nêu mục tiêu `< 3s/SV`, `TV10` nêu `< 5s/SV`.)* | **Giả thuyết** (không có phép đo thời gian thực tế tại Tuần 1; ngưỡng `< 3s` và `< 5s` là ước đoán không được kế thừa làm KPI/AC). | **CHỌN PHẦN ĐỐI CHIẾU & CHECK-IN THỦ CÔNG (`D-01` → `FR-09`, `FR-10`).** Core làm check-in một lần nguyên tử và hoàn tác có lý do/audit (`US-08`, `US-09`). **Hoãn QR camera & đồng bộ offline** (xem `OPP-05`, `OQ-07`, `OQ-09`). |
| **OPP-03** | **Tổng hợp số liệu & xuất báo cáo sau sự kiện** | `W1-TV01.md` (mục 3–4); `W1-TV03.md` (mục 3–4); `W1-TV07.md` (mục 3–4); `W1-TV10.md` (mục 3–4) | **BTC & Ban chủ nhiệm / Khoa/Đoàn:** mất công đối chiếu danh sách đăng ký với danh sách có mặt để tổng hợp báo cáo/minh chứng. *(Riêng `TV10` ước lượng mất 2–3 giờ hoặc 1–2 ngày.)* | **Giả thuyết** (số giờ ở `TV10` chưa có log/baseline; chưa có mẫu báo cáo chính thức từ VSC). | **CHỌN PHẦN TỔNG HỢP & XUẤT CƠ BẢN (`D-01` → `FR-11`, `FR-12`).** Core làm đối chiếu snapshot `BR-12` và xuất CSV 4 cột (`US-10`, `US-11`). **Hoãn tự động xuất mẫu điểm rèn luyện/chứng nhận riêng** chờ `OQ-08`. |
| **OPP-04** | **Xử lý vắng mặt không báo (no-show), hủy có hạn & quản lý hết chỗ / danh sách chờ (waitlist)** | `W1-TV01.md` (mục 3, đề cập vắng không báo); `W1-TV07.md` (mục 3–4, giới hạn sức chứa & waitlist); `W1-TV10.md` (mục 3–4, no-show & nút hủy trước 24h) | **BTC & Sinh viên:** SV đăng ký giữ chỗ rồi vắng không báo gây lãng phí chuẩn bị; khi sự kiện kín chỗ, người đăng ký sau không còn cơ hội tham gia. | **Giả thuyết** (quy mô 50–150 người và hạn hủy 24h là đề xuất nội bộ chưa được VSC xác nhận). | **CHỌN MỘT PHẦN, HOÃN PHẦN RỦI RO (`D-01` → `FR-06`).** Core chỉ giữ hủy đăng ký `registered` (`US-05`) để tách bạch trạng thái. **Loại khỏi vòng core hiện tại / hoãn** sức chứa, waitlist tự đôn chỗ và hạn hủy 24h (chờ `OQ-04`, `OQ-05`). |
| **OPP-05** | **Tự động gửi vé điện tử qua Email & quét mã QR check-in** | `W1-TV01.md` (mục 4, ưu tiên trung bình, cảnh báo QR có thể gửi hộ); `W1-TV03.md` (mục 4); `W1-TV07.md` (mục 4, 8); `W1-TV10.md` (mục 2–4, Mail Merge dễ lỗi/Spam, P2) | **Sinh viên & BTC:** muốn nhận vé có mã định danh tự động qua email ngay khi đăng ký và quét QR tại bàn tiếp đón. | **Giả thuyết / ngoài core** (chưa xác minh tỷ lệ rơi Spam, chất lượng mạng hội trường hay quy trình chống chia sẻ QR). | **HOÃN / CHƯA ĐƯA VÀO CORE (`force-core-2026-11-27`).** Core thay bằng mã biên nhận riêng (`US-03`, `US-04`) và tra cứu/check-in tay để giảm phụ thuộc dịch vụ ngoài. Email thật chỉ mới dùng Mailpit cho OTP đăng nhập BTC dev (`D-12`); QR/camera & email vé SV chờ `OQ-03`, `OQ-06`, `RD-A07`, `RD-A08`. |
| **OPP-06** | **Hệ thống quản lý toàn bộ CLB, tài chính/thu chi, bán vé có phí, tích hợp tài khoản trường, AI/nhận diện khuôn mặt, app native & mạng xã hội nội bộ** | `W1-TV01.md` (mục 5 & mục 8: phản biện *"Quản lý CLB quá rộng"*); `W1-TV07.md` (mục 5.2); `W1-TV10.md` (mục 5) | **CLB / tổ chức sinh viên:** gom toàn bộ vận hành, tài chính, bán vé, chat nội bộ, SSO trường, AI điểm danh và app iOS/Android vào một dự án học phần. | **Không có bằng chứng nhu cầu; vượt ràng buộc thời gian/phạm vi nhóm.** | **LOẠI NGAY TỪ `D-01` & MVP.** Theo phản biện `W1-TV01.md` mục 8 và non-goals trong [overview.md](overview.md): giữ phạm vi hẹp, miễn phí, web responsive 1 CLB để có thể giao Increment kiểm thử được qua từng Sprint. |

> [!NOTE]
> **Ghi chú đối chiếu `D-01`:** Lý do trưởng nhóm chọn đề tài của `TV01` ngày 10/11/2026 (theo `docs/planning/Board - week 2.md` trong archive) là: *"theo quyết định của trưởng nhóm, tuần 2 cả nhóm sử dụng đề tài từ bài TV01 tuần 1, do các bài khác chưa được cập nhật để lựa chọn"*, sau đó cả nhóm thống nhất hướng **Website hỗ trợ đăng ký và quản lý tham dự sự kiện cho CLB sinh viên (client tiềm năng VSC)** — gồm `OPP-01`, `OPP-02`, `OPP-03` và phần hủy của `OPP-04`.

---

## 2. Kiểm kê đầy đủ 10 tệp thành viên Tuần 1 trong archive

Để đảm bảo minh bạch (không bỏ sót hoặc chọn lọc thiên lệch), dưới đây là trạng thái thực tế của toàn bộ 10 tệp trong `docs/discovery/results/Week-1/`:

| Thành viên | Tệp archive | Trạng thái frontmatter | Số dòng | Nội dung thực tế |
| --- | --- | --- | ---: | --- |
| TV01 — Doãn Văn Chiến | `Week-1/TV01.md` | `Done` | 182 | Đầy đủ; đề xuất đề tài VSC, phản biện thu hẹp từ *"Quản lý CLB"*, 5 vấn đề giả định, 5 nguồn `SRC-TV01-01…05`, 7 giả định `A01…A07`. |
| TV02 — Huỳnh Văn Lợi | `Week-1/TV02.md` | `Todo` | 38 | Template khung chưa điền (`Client / đề tài: Chưa xác định`). |
| TV03 — Huỳnh Thanh Thuận | `Week-1/TV03.md` | `Todo` | 56 | Bản sơ bộ ghi ngày 10/11/2026: cùng đề tài VSC, nhấn mạnh check-in giấy/QR `< 3s/SV`. |
| TV04 — Nguyễn Ánh Kim Ngân | `Week-1/TV04.md` | `Todo` | 38 | Template khung chưa điền. |
| TV05 — Nguyễn Nhã Quỳnh Nhi | `Week-1/TV05.md` | `Todo` | 38 | Template khung chưa điền. |
| TV06 — Lê Quang Anh | `Week-1/TV06.md` | `Todo` | 38 | Template khung chưa điền. |
| TV07 — Hoàng Phan Hà | `Week-1/TV07.md` | `Review` | 210 | Đầy đủ; cùng đề tài VSC, bổ sung bài toán giới hạn sức chứa/waitlist, phân quyền BTC/nhân sự check-in, 6 giả định `G01…G06`. |
| TV08 — Võ Đình Minh Đức | `Week-1/TV08.md` | `Todo` | 38 | Template khung chưa điền. |
| TV09 — Phạm Nguyễn Phú Trọng | `Week-1/TV09.md` | `Todo` | 38 | Template khung chưa điền. |
| TV10 — Nguyễn Đức Phúc | `Week-1/TV10.md` | `Done` | 116 | Đầy đủ; cùng đề tài VSC, nhấn mạnh quy mô 50–150 SV, lỗi Mail Merge, no-show & hủy 24h, báo cáo 2–3 giờ/1–2 ngày, QR `< 5s/SV`. |

---

## 3. Liên kết tiếp theo

- Bằng chứng khảo sát khám phá Tuần 2 & Initial Product Opportunity Canvas: [evidence-and-traceability.md](evidence-and-traceability.md).
- Phạm vi lõi, FR/NFR và non-goals chính thức: [overview.md](overview.md).
- Story, AC và BR tương ứng: [acceptance-criteria.md](acceptance-criteria.md).
- Quyết định `D-01` và các câu hỏi mở `OQ-01…10`: [decision-log.md](../05-execution/decision-log.md).

---

## 4. Cập nhật tiến hóa sang Force EMS 3 Actor (`2026-12-25`)

Sau khi hoàn thành lõi `force-core-2026-11-27` (`US-01…11` trên nhánh tiền nhiệm `outdatev1`), dự án tiếp tục mở rộng theo các quyết định trực tiếp của người dùng (`D-18…D-24`) trên nhánh `main`:

- **`OPP-01`, `OPP-02`, `OPP-03`:** Giữ trọn nền tảng lõi và nâng cấp thành mô hình **EMS 3 Actor** (`Admin` / `CLB` / `Sinh viên`), **Danh bạ 21 CLB VKU** (20 hoạt động, 1 chờ duyệt), cô lập dữ liệu theo CLB (`club_memberships`), tỷ lệ Check-in/Hủy/No-show, xuất CSV UTF-8 và PDF.
- **`OPP-04` (Sức chứa, chờ duyệt, waitlist, hủy):** Đã hiện thực cơ chế cấu hình sức chứa, duyệt thủ công, danh sách chờ tự động đôn chỗ và hủy trực tiếp trên `/me`.
- **`OPP-05` (Email vé điện tử & QR thật):** Đã hiện thực gửi vé điện tử thật qua **Resend HTTP API** từ tên miền đã xác minh `mail.force.ap.vn` (đính kèm **QR PNG inline CID** và **PDF vé vector QR**), cùng **QR Poster chuẩn ISO/IEC 18004** trỏ thẳng form đăng ký.
- **`OPP-06` (Vẫn loại ngoài phạm vi):** Tài chính/thu chi CLB, bán vé có phí, tích hợp SSO trường, điểm danh nhận diện khuôn mặt AI, app native iOS/Android và mạng xã hội nội bộ vẫn **không triển khai**.
- **Ranh giới chứng cứ:** Việc mở rộng phần mềm theo `D-18…D-24` không thay đổi trạng thái **VSC vẫn là client tiềm năng** (`OQ-01…10` vẫn mở cho pilot dữ liệu thật).

