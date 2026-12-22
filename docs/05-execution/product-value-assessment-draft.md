---
title: Force — Bản nháp Đánh giá giá trị sản phẩm (Product Value Assessment)
status: draft
scope: force-core-2026-11-27
updated: 2026-12-21
tags: [force, value-assessment, product]
---

# Đánh giá giá trị sản phẩm (Bản nháp `#66` — Validate & Showcase)

> [!IMPORTANT]
> Tài liệu phân biệt rạch ròi giữa **Product Output (năng lực phần mềm đã kiểm chứng trên core dev dữ liệu giả: `typecheck` pass, `120/120` unit, `86/86` integration, `62/62` E2E trên `force_test:55433`)** và **Product Outcome (giá trị thực tế tại VSC — chưa có UAT, chưa có baseline và chưa đo trên pilot thật)** theo nguyên tắc của [overview.md](../01-product/overview.md) và [evidence-and-traceability.md](../01-product/evidence-and-traceability.md). Không gán số liệu suy đoán tuần 1–2 (`>60%`, `50% no-show`, `<3 giây`) thành kết quả đạt được.

---

## 1. Đối chiếu Giá trị Đề xuất vs. Bằng chứng hiện có

| Khía cạnh giá trị (`overview.md`) | Cách giải quyết trong Core Dev (`US-01…11`) | Bằng chứng kỹ thuật đã có (Output) | Khoảng trống cần đo thực tế (Outcome) |
| --- | --- | --- | --- |
| **Giảm trùng lặp & sai lệch danh sách giữa các bên (`P-01`)** | Chuẩn hóa email + ràng buộc `UNIQUE(event_id, normalized_email)` gồm cả `cancelled`; 1 bảng `registrations` làm nguồn chân lý chung cho đăng ký, hủy, check-in, báo cáo (`AD-1/2`). | Đã xác minh trong bộ `86/86` integration & `62/62` E2E: đua 12 request cùng email chỉ 1 thắng; transaction + `FOR UPDATE` chống race giữa check-in và hủy (`tests/integration/registration.test.ts`, `btc-check-in.test.ts`). | Chưa đo tỷ lệ giảm lỗi nhập liệu/trùng tên thực tế so với Google Forms + Sheets trong một sự kiện VSC (`RD-A01`). |
| **Sinh viên biết rõ kết quả, tự tìm lại & tự hủy (`P-04`)** | Biên nhận trạng thái tức thì (`S03`), mã truy cập riêng 256-bit chỉ lưu hash, đổi cookie 8h (`S04`), xác nhận hủy 1 lần (`US-05`) không rò PII người khác. | Đã xác minh replay an toàn khi mất mạng, lookup/logout/401/403 và tách bạch “Đã đăng ký” vs “Đã tham dự” (`registration.spec.ts`, `owner-access.spec.ts`, `cancel.spec.ts`). | Chưa thử nhiệm vụ thực tế với sinh viên VSC để kiểm tra tỷ lệ tự hoàn thành khi mất mã (`OQ-06`) hoặc tác động lên tỷ lệ báo vắng (`RD-A05/09`). |
| **BTC check-in chính xác & sửa nhầm có dấu vết (`P-02`)** | Tìm/lọc nhanh giữ bộ lọc URL (`US-07`), check-in 1 lần khóa hàng `FOR UPDATE` (`US-08`), hoàn tác bắt buộc lý do 1–300 ký tự kèm audit version (`US-09`). | Đã xác minh khóa trùng `checked`/`cancelled` (giữ nút disabled & lý do `"không cộng lặp"` theo `AC-08.2` sau `1543f59`), cạnh tranh 10 check-in đồng thời, đối soát `requestKey`, và audit trước/sau khi undo (`btc-registrations.*`, `btc-check-in.*`). | Chưa đo tốc độ thao tác tại cửa trong điều kiện mạng yếu/đông người (`OQ-09`) hoặc quyết định dùng MSSV/QR (`OQ-03/07`). |
| **Minh bạch số liệu & bàn giao báo cáo khớp danh sách (`P-03`)** | Tổng hợp `BR-12` từ 1 snapshot DB (`US-10`); xem trước & xuất CSV UTF-8 4 cột từ cùng snapshot `REPEATABLE READ` + chống formula injection (`US-11`). | Đã xác minh công thức `2/1/1 → 4/3/33%`, mẫu số `0`, ẩn số liệu khi `503`/thiếu quyền (`tests/e2e/btc-summary.spec.ts` mới), preview khớp 100% file tải về, và neutralize `= + - @ \t \r` (`summary.test.ts`, `export.test.ts`, `btc-export.*`). | Chưa đo thời gian lập báo cáo thực tế so với đối chiếu thủ công >2 giờ ở khảo sát cũ (`RD-A03`), và mẫu cột xuất thật còn chờ `OQ-08`. |

---

## 2. Kiểm soát rủi ro & mặt trái (Guardrails theo `overview.md`)

1. **Rủi ro mất mã truy cập riêng (`OQ-06`):** Hiện tại mất mã thì chưa có cơ chế cấp lại vì chưa tích hợp email thật / xác thực trường; điểm này minh bạch ghi nhận là giới hạn dev, cần đóng `OQ-06` trước pilot.
2. **Rủi ro phân quyền & bảo mật dữ liệu thật (`NFR-01/05`):** Đã chặn vượt quyền server-side (`401`/`403`), không lộ `access_secret_hash` trong DTO/log/CSV, nhưng quy định lưu trữ/xóa dữ liệu (`OQ-08`) và hosting/backup (`OQ-10`) chưa được chốt để chạy dữ liệu sinh viên thật.
3. **So sánh với phương án tối giản (Google Forms + Sheets):** Force vượt trội về tính toàn vẹn trạng thái theo vòng đời (`registered` → `checked` / `cancelled`), chống đếm lặp khi nhiều người check-in song song, và bảo vệ quyền riêng tư hồ sơ; tuy nhiên đòi hỏi chi phí vận hành server/DB (`OQ-10`) mà Forms/Sheets không cần.

---

## 3. Khung đo lường đề xuất cho vòng kiểm chứng với Client (sau học phần / trước Pilot)

Để chứng minh Outcome khi làm việc với đại diện VSC (hoặc nhóm thử nghiệm thực tế), thực hiện đo đối chứng trên **cùng kịch bản sự kiện ~50–100 lượt**:
- **Chỉ số 1 — Tỷ lệ tự hoàn thành tác vụ:** Số lượt đăng ký / tra cứu / hủy tự hoàn thành không cần hỗ trợ kỹ thuật / tổng số lượt thử.
- **Chỉ số 2 — Lỗi trùng & check-in lặp:** Số hồ sơ trùng hoặc cộng lặp check-in khi thử thao tác đồng thời từ 2 thiết bị bàn đón tiếp.
- **Chỉ số 3 — Thời gian chốt báo cáo sau sự kiện:** Thời gian từ lúc kết thúc check-in đến khi xuất được bảng tổng hợp + tệp CSV khớp danh sách (so với quy trình Forms + Sheets hiện tại).
- **Chỉ số 4 — Tác dụng phụ cần theo dõi:** Số lượt quên/mất mã truy cập riêng cần hỗ trợ thủ công; số lỗi người dùng hiểu nhầm giữa trạng thái “Đã đăng ký” và “Đã tham dự”.
