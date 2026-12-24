---
title: Force — Bằng chứng và truy vết
status: active
evidence_status: imported-unverified
updated: 2026-12-02
tags: [force, evidence, traceability]
---

# Bằng chứng và truy vết

Đây là phần bổ sung vào cấu trúc PDF để giữ căn cứ khi bỏ các bản tổng hợp trùng nhau. Lần tinh gọn đọc hồ sơ trong repo, không tuyển mẫu, phỏng vấn, quan sát, đọc CSV trên Drive hoặc kiểm tra lại sản phẩm/URL bên ngoài. Mọi đường dẫn **bản gốc** dưới đây là tên member trong [[docs/_archive/README|archive có checksum]], không phải tài liệu cần nạp khi code.

## Nguồn còn giá trị và giới hạn

| Mã giữ từ nguồn | Bản gốc trong archive | Điều giữ lại |
| --- | --- | --- |
| W1-TV01; SRC-TV01-01…05 | `docs/discovery/results/Week-1/TV01.md` | Cơ sở chọn VSC/đề tài; tra cứu được báo cáo07/11. Trang VSC năm2023 không xác nhận người phụ trách hoặc nhu cầu hiện tại |
| W1-TV03/07/10 | `docs/discovery/results/Week-1/TV03.md`, `TV07.md`, `TV10.md` | Đề xuất ban đầu. Quy mô50–150, hạn hủy 24h, dưới 3/5 giây và phạm vi rộng chưa được xác nhận; các bài còn lại chủ yếu template |
| W2-TV01 | `docs/discovery/results/Week-2/TV01.md` | Khung điều phối tám template, Todo/chưa có kết quả trong nội dung; không thêm bằng chứng nhu cầu |
| W2-TV02; SRC-W2-TV02-01…21 | `docs/discovery/results/Week-2/TV02.md` | Nghiên cứu bàn giấy/tự thử Forms+Sheets, Luma, Eventbrite ngày 11–12/11; thiếu ảnh/log được dẫn, có mâu thuẫn; không dùng giá/tính năng để quyết định mua hiện tại |
| W2-TV03; SRC-W2-TV03-01/02 | `docs/discovery/results/Week-2/TV03.md` | Stakeholder/quyền sơ bộ; n=12 thiếu bảng hỏi/tuyển mẫu/file gốc nên không dùng định lượng. Power/Interest BTC không khớp ô Keep Satisfied, cần xác nhận lại |
| W2-TV04; SRC-W2-TV04-01 | `docs/discovery/results/Week-2/TV04.md` | Khảo sát BTC 12/11, N10/n8,21 câu; tự chọn/hồi tưởng, chưa xác nhận thuộc VSC; báo cáo có đối chiếu CSV20/11 nhưng lần này không xác minh độc lập |
| W2-TV05; SRC-W2-TV05-01 | `docs/discovery/results/Week-2/TV05.md` | Khảo sát SV 12/11,N7/n6,11 câu; Q1 hỏi từng đăng ký, khác mô tả từng tham gia. Không có bảng đáp án từng người trong repo |
| W2-TV06/07/08/09/10 | Các `TV06.md`…`TV10.md` cùng thư mục Week-2 | Persona/vấn đề/canvas/journey/giả thuyết là tổng hợp thứ cấp, không thêm mẫu. TV06 frontmatter Done nhưng checklist đọc chéo chưa xong; không suy trạng thái thật từ nhãn |
| Research16/11 | `_bmad-output/planning-artifacts/research/user-voice-research-discovery-process-2026-11-16/` | 11 báo cáo được nhập thành snapshot/import/digest/claims; 14 claim unverified,0 verified là tally lịch sử, không phải xác minh lại corpus01/12 |
| UX 18/11, core 27/11 | `_bmad-output/planning-artifacts/ux-designs/ux-Chuyende3-2026-11-18/`, `prds/`, `architecture/`, BR/story/traceability | Nguồn thiết kế/đề xuất, không là khảo sát độc lập hoặc client approval |
| BID/demo và review tuần3 | `06-Planning/BID.md`, `prototype/`, `docs/discovery/results/Week-3/review-TV08.md`, `_bmad-output/review-*.md` | Biến thể và góp ý lịch sử; yêu cầu thêm MSSV/waitlist/QR/Storage/độ trễ giả là đề xuất, không phê duyệt hiện hành |

Nguồn công khai được giữ nguyên mã: [SRC-TV01-01: VKU/VSC](https://vku.udn.vn/vi/cau-lac-bo-ky-nang-vku-vsc/), [SRC-TV01-02: workshop HaUI](https://sict.haui.edu.vn/vn/tin-tuc/dang-ky-tham-du-workshop-tro-thanh-cong-dan-toan-cau-hanh-trinh-tu-dai-hoc-toi-google/70780), [SRC-TV01-03: FPT Cần Thơ](https://it.fpt.edu.vn/cantho/huong-dan-su-dung-he-thong-quan-ly-diem-trai-nghiem-sinh-vien/), [SRC-TV01-04: Forms](https://support.google.com/docs/answer/139706?hl=vi), [SRC-TV01-05: Scrum Guide](https://scrumguides.org/scrum-guide.html). Đơn vị khác/phương pháp không chứng minh nhu cầu VSC.

Nguồn khảo sát: [Form BTC](https://docs.google.com/forms/d/e/1FAIpQLSfaY-FmNnci8JwGf9W0ZyXj-rJumXbop3qcCL1fIwlrcBXPjA/viewform), [Drive BTC](https://drive.google.com/drive/folders/1LhCY_2m7HLFlwTdprdg9uKoklpYAePmN?usp=sharing); [Form SV](https://forms.gle/RK3HdgwP8sgHpV7v6), [Drive SV](https://drive.google.com/drive/folders/1n2aeFfCrq4ORgyRIm1GIvgzC7YsPJj-y?usp=drive_link). Quyền chia sẻ chưa được kiểm tra lần này. [Miro chung](https://miro.com/app/board/uXjVEPjbc28=/) không tự là frame đã nghiệm thu hoặc dữ liệu độc lập.

## Những số liệu cần giữ đúng nghĩa

- **BTC n8/10:** 8/8 Forms,7/8 Sheets/Excel;6/8 báo trùng,5/8 sai/thiếu,3/8 lệch phiên bản. TV04 hiện ghi hợp hai lỗi7/8, giao4/8 (P04/P05/P06/P08); P07 bỏ Q10/Q15, không suy ô trống thành “không vấn đề”. Đây là số người báo trải nghiệm, không tỷ lệ bản ghi lỗi hay mức “nghiêm trọng”.
- BTC check-in: mạng/thiết bị4/8, hàng chờ3/8, đi thay3/8, không tên2/8; phương thức QR5,Sheets4,giấy2,ký sổ2 là câu nhiều chọn. Báo cáo >2 giờ: 4/8;30 phút–2 giờ: 2;dưới 30 phút: 2. Đây là toàn bộ tổng hợp, không đo riêng đối chiếu >1 giờ.
- BTC Q16: số đăng ký/tham dự6/8, danh sách điểm/chứng nhận6/8, ảnh/truyền thông5/8, phản hồi4/8; bên nhận BCN7/8,Đoàn/Hội5/8,khoa/phòng5/8,đối tác3/8. Chưa xác nhận mẫu báo cáo/thẩm quyền VSC. Hài lòng trung vị4/5, không mô tả hiện trạng chỉ toàn bất mãn.
- **SV n6/7:** Forms5/6; xác nhận ngay 3, sát ngày 2, không nhận 1; kênh vé/QR email 5,chat 1,App/Web0. Q6 chỉ hỏi kênh nhận vé, không đo nhu cầu portal/tài khoản/tra cứu/hủy; không suy cần email tự động hoặc bỏ toàn bộ web.
- SV Q7:3/6 chọn không báo **trong tình huống “nếu bận”**, không là50% no-show quan sát hoặc do thiếu nút hủy. Q9: không thấy tên3/6,hàng chờ2/6,mạng/thiết bị2/6,không vấn đề2/6; check-in QR 3/6,giấy 2/6,Excel 1/6. Không có bảng người để kết luận “2/2 ca QR lỗi” hay lỗi mạng chỉ ở QR.
- SV Q10:4/6 xem danh sách công khai,1 email,1 không quan tâm là cách biết trạng thái hiện tại, không chứng minh5/6 muốn tính năng. Điểm trung bình được báo cáo20/6≈3,3/5; phân bố từng người chưa có. Không so trực tiếp với trung vị BTC vì khác câu hỏi.
- TV04/05 là hai khảo sát riêng, **chưa chứng minh không trùng người/sự kiện**; không cộng thành14 người duy nhất. Persona/journey/TV10 nhắc lại không thành bằng chứng mới. Không gán câu trả lời cho P01_SV…P06_SV khi chưa có dữ liệu gốc.

TV04 P04 kể danh sách chưa cập nhật và người đăng ký vắng; P06 kể đổi phân công qua nhiều chat. Là lời tự thuật được tóm tắt, không transcript/nguyên nhân đã quan sát. Ý tưởng QR/cập nhật phân công là đề xuất người trả lời, chưa là yêu cầu đã duyệt.

## Mâu thuẫn đã phân loại khi hợp nhất

1. Snapshot 16/11 và review 20/11 còn nói TV09 trống; bản hiện hành có journey5 giai đoạn,Doing/chờ đọc chéo. TV08 có phân tích nhưng ô Canvas/frame vẫn trống; câu “TV07 chưa có kết quả” trong TV08 đã cũ. Không gán trạng thái snapshot cho bản hiện tại.
2. C-06/H2 của bộ 16/11 nói chưa biết hợp/giao; TV04 hiện đã bổ sung7/8 và4/8. Phần số đếm được cập nhật ở trên; kết luận thời gian/nhân quả H2 vẫn chưa đủ phép đo.
3. TV09/TV10 còn suy dữ liệu phân tán gây tắc cửa, email thay portal, fallback MSSV/offline bắt buộc hoặc tiết kiệm>60%. Không chuyển các diễn giải này thành dữ kiện/quyết định; cần quan sát/thử nghiệm và đo chi phí thật.
4. TV02 có nhãn [D]/[S]/[G]/[?]/[T] cần giữ khi tra cứu bản gốc. Ảnh “mục7” không có trong repo; Forms hủy, Luma tiếng Việt, Eventbrite Việt Nam và phí/gói còn giới hạn. Không suy không thấy tính năng là không tồn tại; không nhập giá lịch sử vào quyết định mua mới.
5. Không sửa lịch sử để làm claim trông đã verified. Giữ bản snapshot/digest/claim/memlog trong archive; C-01…08, ref1…14 vẫn tra lại được. Ngày thu thập/ngày review/ngày đọc khác ngày xuất bản.

## Initial Product Opportunity Canvas (tổng hợp từ TV08 & PRD)

Bảng dưới đây tổng hợp các ô chuẩn của **Product Opportunity Canvas** từ hai nguồn thực sự có trong kho: `docs/discovery/results/Week-2/TV08.md` (trong [archive](../_archive/README.md), gồm phân tích mục 3–5) và [overview.md](overview.md) / PRD đã hợp nhất. **Tuyệt đối không bịa nội dung** cho các ô còn trống trên Miro hoặc chưa có dữ liệu baseline/client thật.

| Ô Opportunity Canvas                                                  | Nội dung tổng hợp (giữ nguyên giới hạn chứng cứ)                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Nguồn trong repo                                                                                                               | Trạng thái ô                                                 |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| **1. Problem (Vấn đề)**                                               | Bốn cụm vấn đề giả thuyết/khám phá: `P-01` nhất quán & độ chính xác danh sách (trùng 6/8, sai/thiếu 5/8, lệch phiên bản 3/8 trong TV04 n=8); `P-02` đối chiếu đăng ký, hủy và tham dự tại cửa (không thấy tên 3/6 SV, sự cố mạng/thiết bị 4/8 BTC, hàng chờ 3/8 BTC); `P-03` công sức tổng hợp sau sự kiện (4/8 BTC báo > 2 giờ cho toàn bộ tổng hợp); `P-04` tìm lại xác nhận/trạng thái phía SV (cần bằng chứng trực tiếp hơn). Chưa xác minh xảy ra tại VSC và chưa chứng minh nhân quả giữa các cụm. | `W2-TV08.md` §3.3, §3.5–3.6; `W2-TV04/05`; [overview.md](overview.md)                                                          | **Đã có nháp** *(chưa xác minh VSC)*                         |
| **2. Users & Customers (Người dùng & Client)**                        | **Client tiềm năng:** Ban chủ nhiệm CLB Kỹ năng VKU (**VSC**) — *chưa xác nhận hợp tác hoặc người duyệt*. **Người dùng vận hành (Persona A):** thành viên BTC/người trực cửa/người nhận báo cáo. **Người dùng tham gia (Persona B):** sinh viên đăng ký/tham dự. Lưu ý TV03 xếp BTC vào “Keep Satisfied” nhưng mô tả Power/Interest chưa khớp, cần xác nhận lại.                                                                                                                                         | `W2-TV08.md` §3.1; `W1-TV01.md`; `W2-TV03/06`; [overview.md](overview.md)                                                      | **Đã có nháp** *(chưa xác nhận đầu mối VSC)*                 |
| **3. Solutions Today (Giải pháp hiện tại / đối thủ)**                 | Trong mẫu TV04: 8/8 dùng Google/Microsoft Forms, 7/8 dùng Sheets/Excel; check-in bằng QR 5, Sheets 4, giấy 2, ký sổ 2 (nhiều chọn). Trong mẫu TV05: 5/6 đăng ký qua Forms, 1/6 nhắn tin. Nghiên cứu bàn giấy `W2-TV02` so sánh Forms+Sheets, Luma, Eventbrite — không chứng minh VSC đang dùng công cụ nào hay cần xây website riêng; cần so với cải tiến quy trình trước xây mới.                                                                                                                       | `W2-TV08.md` §3.2, §3.3.C; `W2-TV02.md`                                                                                        | **Đã có nháp** *(chưa quan sát trực tiếp VSC)*               |
| **4. Proposed Solution Ideas (Ý tưởng giải pháp đề xuất)**            | Phạm vi lõi `force-core-2026-11-27` (web responsive tiếng Việt, 3 trạng thái `registered` / `checked` / `cancelled`, 12 FR / 11 US): xem sự kiện & đăng ký chống trùng theo email/sự kiện (`US-01…02`), mã biên nhận & tự hủy (`US-03…05`), phân quyền BTC server-side & tra cứu/check-in một lần/hoàn tác có audit (`US-06…09`), đối chiếu số liệu & xuất CSV 4 cột (`US-10…11`). **Không đưa vào core:** MSSV, waitlist, email vé SV, QR/camera, thanh toán, offline sync.                             | [overview.md](overview.md); [acceptance-criteria.md](acceptance-criteria.md) | **Đã có** *(core dev dữ liệu giả; chưa client duyệt)*        |
| **5. User Value (Giá trị kỳ vọng cho người dùng)**                    | **BTC:** một nguồn dữ liệu nhất quán cho đăng ký, hủy, tham dự và báo cáo đối chiếu; hạn chế nhầm/cộng lặp check-in; truy vết hoàn tác có lý do. **Sinh viên:** biết rõ kết quả đăng ký, tìm lại trạng thái bằng quyền riêng và tự báo hủy. *Lưu ý:* 5/6 SV chọn Email nhận vé/QR, 0/6 chọn App/Web riêng trong câu hỏi kênh vé — không suy ra SV muốn cổng tài khoản.                                                                                                                                   | `W2-TV08.md` §3.3.B, §3.7; [overview.md](overview.md)                                                                          | **Đã có** *(giả thuyết giá trị)*                             |
| **6. Business Challenges / Risks & Assumptions (Rủi ro & Giả định)**  | Giả định cốt lõi `RD-A01…A10` (mục phía trên) và `A01…A07` trong `W2-TV08.md` §5: VSC có thật sự gặp vấn đề và muốn thử nghiệm không? Công cụ hiện tại có đủ sau khi chỉnh quy trình? Có cần MSSV/email trường, QR khi mạng yếu, hay mẫu báo cáo điểm rèn luyện riêng? Rủi ro **tự giải bài toán chưa xác minh** và **mở rộng phạm vi quá MVP**. `OQ-01…10` vẫn đang mở.                                                                                                                                 | `W2-TV08.md` §3.4, §5; [decision-log.md](../05-execution/decision-log.md)                                                      | **Đã có** *(cần kiểm chứng thực địa)*                        |
| **7. Business Metrics / Baseline KPI (Chỉ số thành công định lượng)** | `W2-TV08.md` §3.7 mới liệt kê **chỉ dấu đề xuất** (số bản ghi trùng/sai, thời gian check-in mỗi lượt, thời gian lập báo cáo, số yêu cầu hỏi lại BTC) và [overview.md](overview.md) ghi cách đo trước–sau. **Chưa có số baseline thật tại VSC và chưa có ngưỡng KPI được chấp thuận** (không kế thừa `< 3s`, `< 5s`, `> 60%`, `50% no-show`).                                                                                                                                                             | `W2-TV08.md` §3.7; [overview.md](overview.md)                                                                                  | **Trống phần số liệu baseline / KPI** *(chờ đo thực tế)*     |
| **8. Adoption Strategy (Kế hoạch tiếp nhận & thử nghiệm)**            | Mới có kế hoạch khảo sát/đối chiếu định tính (liên hệ đầu mối VSC → quan sát sự kiện → chạy thử tác vụ). **Chưa có** đầu mối vận hành VSC, lịch sự kiện pilot, phương án chuyển đổi từ công cụ cũ, backup/restore vận hành thật hay ngân sách hosting (`OQ-01`, `OQ-02`, `OQ-10` mở).                                                                                                                                                                                                                    | `W2-TV08.md` §5; [decision-log.md](../05-execution/decision-log.md)                                                            | **Trống kế hoạch pilot thực tế** *(chờ client & `OQ-01/10`)* |
| **9. Link frame Miro & bản xuất trực quan Canvas**                    | `W2-TV08.md` mục 6 ghi rõ để trống **Frame Miro trực tiếp**, **Nội dung các ô Problem Canvas** và **Ảnh/bản xuất Canvas**. Repo chỉ có liên kết board chung `https://miro.com/app/board/uXjVEPjbc28=/` (chưa xác minh quyền/frame trực tiếp).                                                                                                                                                                                                                                                            | `W2-TV08.md` §6                                                                                                                | **Trống — nằm ngoài repo (Miro)**                            |
| **10. Đối chiếu & Review chéo Canvas (`TV07`)**                       | Trong `W2-TV08.md` mục 7, thời điểm TV08 viết báo cáo thì `W2-TV07.md` còn ở trạng thái `Todo`, nên chưa có biên bản đọc chéo/chốt Canvas giữa TV07 và TV08. *(Ghi chú: TV07 sau đó đã hoàn thành Problem Statement ở bản archive 263 dòng, nhưng review chéo Canvas vẫn chưa có bằng chứng trong repo.)*                                                                                                                                                                                                | `W2-TV08.md` §7–8                                                                                                              | **Trống biên bản review chéo**                               |

---

## Vấn đề và giả thuyết còn cần kiểm chứng

P-01: tính nhất quán danh sách; P-02: check-in/ngoại lệ; P-03: công sức tổng hợp; P-04: tìm xác nhận/trạng thái. Đây là hướng điều tra, không chuỗi nhân quả đã chứng minh.

| RD-ID / TV10-ID | Giả thuyết | Cách đóng khoảng trống |
| --- | --- | --- |
| RD-A01/A01 | VSC cần thay/đổi cách dùng công cụ | Đại diện thật nêu vấn đề, so cải tiến quy trình/công cụ trước xây mới |
| RD-A02/A02 | Check-in hiện tại gây chậm/sót | Quan sát cùng sự kiện, phân loại ca/phương thức và đo; tín hiệu sự cố chưa chọn QR |
| RD-A03/A03 | Có thể giảm công đối chiếu/báo cáo | Đo baseline từng tác vụ và cùng đầu ra, không dùng Q18 thay thời gian lọc trùng |
| RD-A04/A04 | Cần tài khoản/portal cho vé/lịch sử | Thử tác vụ có/không tài khoản; chưa kiểm chứng hoặc bác bỏ |
| RD-A05/A05 | Vắng không báo gây tác động đáng kể | Đối chiếu đăng ký/hủy/check-in cùng sự kiện, lý do và tác động thật |
| RD-A06/A06 | VSC sẵn sàng pilot | Phản hồi thật về đầu mối/phạm vi/dữ liệu/người vận hành |
| RD-A07/A07 | Email là kênh phù hợp hơn | Thử nhận/tìm lại;5/6 là sở thích trong mẫu, không delivery thực tế |
| RD-A08/A08 | QR và dự phòng phù hợp mạng/thiết bị | Sau chọn định danh, thử mất mã/trùng/không tên/nhầm/mạng yếu; không tự chọn MSSV/cache |
| RD-A09/A09 | Nút hủy đơn giản tăng báo hủy | Thử tác vụ trước; muốn kết luận tác động phải baseline/đối chứng phù hợp |
| RD-A10/A10 | Email bị Spam ảnh hưởng nhận mã | Nếu chọn email, đo gửi/nhận/tìm lại;20 email là kế hoạch cũ, chưa kết quả |

H1 của TV10 không đo được phổ biến toàn trường/hiệu quả QR; H2 không tách thời gian lọc trùng/đối chiếu; H3 hỏi kênh nhận vé, không tài khoản. Các ngưỡng40%/50%/>60%/<40% lịch sử không trở thành KPI/AC mới. RD-A* khác A* tuần1/TV08; TV08 A03/A04 đổi nghĩa giữa§3.4/§5, luôn trích kèm nguồn.

Vòng kiểm chứng tiếp: xác nhận client → kiểm tra dữ liệu mẫu/bảng hỏi → quan sát một quy trình cả ca thuận lợi/ngoại lệ → so cùng tác vụ trên công cụ hiện tại/phương án mới → ghi cả kết quả phủ định → quyết định xây/thu hẹp/dùng công cụ. Chốt mẫu/định nghĩa/chỉ số/ngưỡng trước thử; chưa có baseline thì không đặt số cải thiện. Lịch làm mới lịch sử11/02/2027 cho Forms,12/02 cho Luma/Eventbrite,12/05/2028 cho tín hiệu người dùng chỉ là mốc tính từ ngày thu thập tạm; **kiểm tra trước khi dùng để quyết định**, không chờ lịch.

## Chuyển nghĩa BID cũ

| Namespace BID | Quan hệ core 27/11 | Điều chưa kế thừa |
| --- | --- | --- |
| REG-01/US-01 | FR-01/US-01 | Mở/đóng thật chờ OQ-04 |
| REG-02/03,US-02 | FR-02/03,US-02 | Thêm kiểm tra server/idempotency/quyền, không chỉ RAM |
| REG-04/US-03 | FR-04/US-03 | Core đề xuất registered ngay; pending/duyệt chờ OQ-04 |
| REG-05/US-04 **cũ** | Email mô phỏng ở demo riêng; chưa story email thật trong core | US-04 mới là tìm lại riêng; nếu chọn email thêm mốc gửi/lỗi/retry/story |
| REG-06/US-04 **cũ** | QR ngoài core | Hình hash giống QR không chứng minh vé có thể quét |

Các đề xuất chờ duyệt/sức chứa/email/QR vẫn ở backlog khám phá. Bỏ demo cũ khỏi thư mục active không có nghĩa bác bỏ nghiệp vụ đó.

## Traceability của core đề xuất

Các bảng sau là liên kết yêu cầu, không chứng nhận client approval hoặc test pass.

Ngày01/12/2026, FR-01…03 đã có core dev US-01/02 riêng với PostgreSQL thật và dữ liệu hư cấu. Bằng chứng chạy theo từng AC nằm tại [[docs/01-product/acceptance-criteria|AC-01.1…3 và AC-02.1…5]]; quyết định kỹ thuật tại D-07. Cột “Tình trạng prototype” phía dưới tiếp tục mô tả HTML cũ, không thay bằng chứng triển khai hoặc nâng độ tin cậy nghiên cứu VSC. Các story còn lại chưa được nhận nghiệm thu bởi thay đổi này.


Ngày02/12/2026, FR-04/05 có core dev US-03/04 theo D-08: tự giữ mã riêng, exchange lấy cookie8 giờ, query trạng thái hiện tại và logout thu hồi. Bằng chứng theo từng AC ở [[docs/01-product/acceptance-criteria|AC-03.1…3/04.1…3]], contract ở [[docs/02-architecture/data-and-api-contracts|Data/API]], UX ở [[docs/03-ui-ux/screen-specs|Screen specs]]. Đã qua review3 lớp và kiểm chứng độc lập sau sửa lỗi; chờ nhóm tiếp nhận/merge. Đây là bằng chứng phần mềm với dữ liệu giả; không xác minh thêm RD-A04/07/10 hoặc nhu cầu VSC, không sửa nghĩa cột HTML prototype bên dưới, không là nghiệm thu client/pilot.

| FR | Nguồn / giới hạn | Rule | Epic / story / AC | Journey / surface | AD | Tình trạng prototype |
| --- | --- | --- | --- | --- | --- | --- |
| FR-01 | W1-TV01, P-04; thông tin sự kiện là giả định thử | BR-01 | E-01 / US-01 / AC-01.1…3 | UJ-01 / S01 | AD-1/6/8 | Có chi tiết; chưa có hạn mở/đóng đúng core |
| FR-02 | W2-TV04 Q10, W2-TV05; giới hạn/field chưa được client duyệt | BR-01/02/11/14 | E-01 / US-02 / AC-02.1/2/5 | UJ-01 / S02 | AD-1/2/3/6 | Có validate nhưng thêm MSSV/waitlist lệch core |
| FR-03 | W2-TV04 Q10: 6/8 trùng; không suy tỷ lệ VSC | BR-03/10 | E-01 / US-02 / AC-02.3/4 | UJ-01 / S02 | AD-2/3/5 | Chặn trùng demo khác core; chưa có transaction/concurrency thật |
| FR-04 | W2-TV05 Q4/Q6/Q10; RD-A04/07/10 chưa xác minh | BR-04/05 | E-01 / US-03 / AC-03.1…3 | UJ-01 / S03 | AD-2/5/6 | Có badge; có hình QR mô phỏng, không email thật |
| FR-05 | P-04, RD-A04; tác vụ tra cứu riêng cần kiểm chứng | BR-05/11/14 | E-01 / US-04 / AC-04.1…3 | UJ-02 / S04→03 | AD-4/5/6 | Có tìm bằng mã/MSSV demo; chưa bảo vệ hồ sơ như core |
| FR-06 | W2-TV05 Q7 là tình huống; RD-A05/09 chưa đo tác động | BR-05/06/10/11 | E-01 / US-05 / AC-05.1…3 | UJ-02 / S03/dialog | AD-2/3/5 | Có hủy; đang tự đôn waitlist, khác core |
| FR-07 | W2-TV03 vai trò sơ bộ; quyền là thiết kế KT | BR-09/14 | E-02 / US-06 / AC-06.1…3 | UJ-03/04 / bề mặt chưa dựng | AD-4/6/8 | Chưa có auth; toolbar chỉ mô phỏng |
| FR-08 | W2-TV04 Q10…15, P-01/02 | BR-09/11/14 | E-02 / US-07 / AC-07.1…3 | UJ-03 / S05/S06 | AD-1/4/6 | Có tìm/lọc/chọn fixture |
| FR-09 | W2-TV04 Q13…15, W2-TV05, RD-A02/08; chưa biết nguyên nhân | BR-07/09/10/11 | E-02 / US-08 / AC-08.1…4 | UJ-03 / S06 | AD-1/2/3/4 | Có chuyển state một tab, chưa có nhiều máy/camera |
| FR-10 | P-02, RD-A08; undo/lý do là giả định UX | BR-08/09/10/11 | E-02 / US-09 / AC-09.1…3 | UJ-03 / S06/dialog | AD-2/3/4 | Có dialog lý do; chưa có audit máy chủ |
| FR-11 | W2-TV04 Q16…19, P-03, RD-A03; chưa baseline | BR-09/10/12 | E-03 / US-10 / AC-10.1…3 | UJ-04 / S07 | AD-1/4/7 | Có tổng hợp, bản mở rộng tính thêm waitlist |
| FR-12 | W2-TV04 Q16…19; mẫu/cột xuất là giả định | BR-09/11/13/14 | E-03 / US-11 / AC-11.1…3 | UJ-04 / S07 | AD-4/6/7/8 | Có CSV 7 cột khác core 4 cột; chưa quyền thật |

## Chất lượng và UX → nơi kiểm chứng

| Yêu cầu | Story chịu trách nhiệm chính | Bằng chứng cần để đạt |
| --- | --- | --- |
| NFR-01 | US-04/06, áp dụng US-05/07…11 | API test session hết hạn, sai owner, đổi event ID, quyền export/undo; toolbar không tính |
| NFR-02 | US-02/05/08/09 | DB integration: unique, receipt, optimistic version, rollback audit và race hai request |
| NFR-03 | US-02/04/05/07…11 | Mất phản hồi sau commit, retry cùng key, lỗi quyền và lỗi trước gửi được phân biệt |
| NFR-04 | US-01…11 theo surface | Bàn phím, focus/error/dialog, 360px/zoom 200%, màu và wrap; kiểm tra thật trước tuyên bố đạt |
| NFR-05 | US-02…11 | DTO/log/CSV không secret; kiểm tra rò dữ liệu, chốt OQ-03/06/08 |
| NFR-06 | Bootstrap US-01 và mỗi story có hạ tầng | Lệnh kiểm tra thật trong manifest, môi trường riêng, request ID, migration/restore; đóng OQ-09/10 trước pilot |
| UX-DR01/02/03 | US-01/02/03/04/07/08/10 | Token/AppShell/EventPanel/Button; FormField/ErrorSummary; StatusBadge/Notice/StatusTimeline |
| UX-DR04/05/06 | US-05/09; US-07/08; US-10/11 | ConfirmationDialog; FilterBar/ParticipantList/EmptyState; StatCard/ReportTable |
| UX-DR07/08 | Tất cả story; công cụ thử riêng | Focus/bàn phím/responsive; DemoToolbar/S08 ghi rõ fixture, không auth |

UX-DR01…08 giữ nghĩa:01khung/sự kiện;02form;03kết quả;04xác nhận;05vận hành;06báo cáo;07bàn phím/mobile/focus;08công cụ fixture. Danh mục15 component tại [[docs/03-ui-ux/design-system|Design system]]; DX hiện hành tại [[docs/03-ui-ux/screen-specs|Screen specs]].
