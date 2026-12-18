---
title: Force — Đánh giá Giá trị Sản phẩm (Product Value Assessment)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Product Value Assessment — Dự án Force

Báo cáo này đánh giá giá trị sản phẩm **Force Core Dev MVP** trên 9 tiêu chí. Mọi số liệu được phân loại minh bạch thành **`Measured`** (đo được từ mã nguồn/kiểm thử thực tế), **`Estimated`** (ước lượng phân tích từ kiến trúc, chưa đo thực nghiệm) và **`Pending Measurement`** (chờ đo trên người dùng thật / UAT).

---

## 1. Bảng Tổng hợp Đánh giá 9 Tiêu chí

| # | Tiêu chí | Cơ chế thiết kế trong Force | Trạng thái đo lường | Giá trị / Nhận định |
| --- | --- | --- | --- | --- |
| 1 | **Registration Efficiency** | Form tối giản 2 trường core (`name`, `email`), idempotency `requestKey`, giữ form khi lỗi | **Pending Measurement** | Luồng 2 bước (S01 → S02); chưa đo thời gian hoàn tất trung bình trên người dùng thật (`OQ-09`). |
| 2 | **Lookup Efficiency** | Mã riêng 256-bit đổi cookie `HttpOnly` 8 giờ (S04 → S03), không cần mật khẩu | **Pending Measurement** | Tra cứu trực tiếp theo hồ sơ thuộc phiên; chưa đo thời gian thao tác thực tế. |
| 3 | **Check-in Efficiency** | Tìm/lọc giữ bộ lọc URL (S05), check-in 1 lần + khóa `FOR UPDATE` (S06) | **Pending Measurement** | Tránh ghi đè đồng thời tại nhiều bàn check-in; chưa đo throughput thực tế tại cửa (`OQ-09`). |
| 4 | **Error Rate** | Validation đồng bộ client + server, `ErrorSummary` focus, dialog xác nhận hủy/hoàn tác | **Measured (Static/Unit)** + **Pending Measurement (Live)** | `0` lỗi lint/typecheck/build; `120/120` unit tests đạt. Tỷ lệ lỗi người dùng thật chờ UAT. |
| 5 | **Duplicate Prevention** | Unique constraint `(event_id, normalized_email)` (gồm `cancelled`), `requestKey` replay, `FOR UPDATE` check-in | **Measured (Code & Unit)** | Cơ chế ngăn trùng email và ngăn đếm lặp check-in được bảo vệ ở tầng DB + Domain (`9/9` unit export, `28/28` unit registration, `36/36` unit owner-access). |
| 6 | **Report Generation** | Tổng hợp BR-12 (`total`, `active`, `checked/(registered+checked)`) + CSV snapshot `REPEATABLE READ READ ONLY` | **Measured (Code & Unit)** | `8/8` unit summary + `9/9` unit export đạt; khớp 100% giữa preview và tệp CSV tải về. |
| 7 | **Usability** | 5 trạng thái bắt buộc trên 7 surface, reflow 360px/640px, điều hướng bàn phím, ARIA live region | **Pending Measurement** | Đã thiết kế theo chuẩn `screen-specs.md`; cần kiểm chứng E2E + UAT thực tế với 4 vai trò. |
| 8 | **Security** | Server guard `authorizeBtcRequest`, CSRF `Origin/Host`, OTP hash + rate limit, chống CSV injection | **Measured (Code Review & Unit)** | Không lưu mật khẩu/mã plaintext trong DB; log không chứa PII; vô hiệu hóa công thức `=`, `+`, `-`, `@`, `\t`, `\r`. |
| 9 | **User Satisfaction** | Đánh giá mức độ hài lòng của Student & BTC | **Pending Measurement** | Chờ thu thập qua biểu mẫu UAT (`uat-results.md`) và phản hồi từ VSC (`OQ-01`). |

---

## 2. Phương pháp Đo lường & Kịch bản Đề xuất (Khi mở UAT / Pilot)

1. **Đo thời gian tác vụ (Time-on-Task):** Ghi nhận thời gian hoàn tất cho 3 luồng chính (`UAT-ST-02` đăng ký, `UAT-ST-04` tra cứu, `UAT-CO-02` check-in) trên tối thiểu 5 người dùng thử mỗi vai trò.
2. **Đo tỷ lệ lỗi & chống trùng (Error & Duplicate Rate):** Kiểm tra log server (`requestId`, `action`, `result`) trong phiên thử nghiệm đồng thời (2–3 thiết bị check-in cùng lúc).
3. **Đo độ hài lòng (CSAT / SUS):** Thu thập điểm 1–5 sau khi hoàn thành checklist trong [UAT Results](uat-results.md).
4. **Nguyên tắc báo cáo:** Chỉ cập nhật số liệu phần trăm cải thiện sau khi có cả baseline thủ công và số đo thực tế từ môi trường thử nghiệm.

