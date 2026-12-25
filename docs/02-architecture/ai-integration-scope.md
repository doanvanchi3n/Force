---
title: Force — Phạm vi & Kiến trúc Tích hợp AI (AI Enhancement, Not Feature Duplication)
status: active
updated: 2026-12-25
tags: [force, ai, gemini, architecture]
---

# Báo cáo & Kiến trúc Tích hợp AI — Dự án Force

Tài liệu áp dụng xuyên suốt nguyên tắc: **AI Enhancement, Not Feature Duplication** — chỉ sử dụng **Google Gemini (`gemini-3.5-flash-lite`)** cho các tác vụ thực sự cần hiểu ngữ nghĩa, tổng hợp hoặc diễn giải ngôn ngữ tự nhiên; tuyệt đối **không** dùng AI làm lại những nghiệp vụ mà Backend, SQL và giao diện hiện tại đã giải quyết đầy đủ.

> [!IMPORTANT]
> **Phân loại rạch ròi trạng thái:**
> - **Đã triển khai trên `main` (`P0`):** `AI-01` (**AI Campus Assistant**) & `AI-02` (**AI Event Summary**).
> - **Chỉ nghiên cứu, chưa đưa vào MVP (`P2`):** `AI-03` (**Personalized Event Recommendations**).
> - **Loại bỏ khỏi phạm vi AI:** mọi nghiệp vụ CRUD, lọc/tìm thường, đăng ký, hủy, trạng thái, lịch sử, hạn đăng ký và trùng lịch.

---

## 1. Phân tích chức năng hiện có của Student Module

| Nhóm chức năng | Route / API hiện có | Mức độ đáp ứng |
| --- | --- | --- |
| Khám phá, tìm kiếm từ khóa, lọc thể loại/CLB/hình thức/thời gian | `/`, `GET /api/events` | Đầy đủ bằng SQL + UI Poster |
| Danh bạ & theo dõi 20 CLB VKU | `/clubs`, `/clubs/[slug]`, `/api/clubs/*` | Đầy đủ bằng PostgreSQL |
| Xem chi tiết, lịch trình, diễn giả, thể lệ PDF, tài liệu | `/events/[eventCode]`, `/api/events/[eventCode]/materials/*` | Đầy đủ dữ liệu, nhưng **nội dung dài khó đọc lướt** |
| Đăng ký, hủy, tra cứu hồ sơ riêng, vé QR, email Resend | `/events/[code]/register`, `/lookup`, `/me` | Đầy đủ & an toàn transaction |
| Yêu thích, Q&A BTC, đánh giá sao, báo cáo vi phạm, chứng nhận PDF | `/api/me/*`, `/api/events/[code]/{discussions,report}` | Đầy đủ ở Backend |

## 2. Nghiệp vụ đã được Backend xử lý (KHÔNG tái xây dựng bằng AI)

1. Xem danh sách sự kiện & chi tiết sự kiện.
2. Tìm kiếm theo tên, chủ đề, CLB, địa điểm; lọc theo danh mục, hình thức, thời gian.
3. Đăng ký sự kiện, kiểm tra sức chứa, xét duyệt thủ công, danh sách chờ (waitlist).
4. Hủy đăng ký, kiểm tra trạng thái hồ sơ, xem lịch sử tham gia & vé QR.
5. Kiểm tra thời hạn đăng ký, phát hiện trùng phòng/giờ (phía Admin) và đồng bộ Google Calendar / `.ics`.

*Lý do loại:* Backend/SQL cho kết quả **chính xác 100%, độ trễ thấp, 0 tốn token** và không có rủi ro ảo giác (hallucination).

## 3. Những vấn đề chưa được giải quyết tốt bằng chức năng hiện tại

1. **Quá tải thông tin ở sự kiện/cuộc thi dài:** Mô tả, lịch trình nhiều phiên, thể lệ PDF, tiêu chí chấm điểm và quy định nộp bài khiến sinh viên phải đọc rất nhiều mới nắm được *"mình có đủ điều kiện không, cần chuẩn bị gì?"*.
2. **Câu hỏi ngữ nghĩa & thuật ngữ chuyên môn:** Sinh viên năm nhất thường chưa hiểu các thuật ngữ trong mô tả (ví dụ: *hybrid*, *hackathon*, *repo GitHub*, *tiêu chí chấm theo vòng*, *chế độ duyệt hồ sơ vs ghi nhận ngay*).
3. **Diễn giải câu hỏi đa ngữ cảnh:** Khi hỏi *"Nếu em không chuyên code thì có nên tham gia sự kiện nào?"* hoặc *"Giải thích giúp em thể lệ đội thi của hackathon"*, ô tìm kiếm từ khóa thông thường không trả lời được.

## 4. Danh sách chức năng AI thực sự cần thiết

| Mã | Tên chức năng | Mức ưu tiên | Trạng thái (`2026-12-25`) |
| --- | --- | --- | --- |
| **AI-01** | **AI Campus Assistant** (Trợ lý hội thoại hỏi đáp ngữ nghĩa) | **P0** | **Đã triển khai (`POST /api/ai/assistant`, `AiCampusAssistant.tsx`)** |
| **AI-02** | **AI Event Summary** (Tóm tắt sự kiện có cấu trúc + cache `contentHash`) | **P0** | **Đã triển khai (`GET /api/events/[eventCode]/ai-summary`, `AiEventSummaryCard.tsx`)** |
| **AI-03** | **Personalized Event Recommendations** (Gợi ý cá nhân hóa) | **P2** | **Nghiên cứu mở rộng — chưa đưa vào MVP** |

## 5. Đặc tả chi tiết từng chức năng AI

### AI-01 — AI Campus Assistant (`P0`, đã triển khai)
- **Giao diện:** Nút nổi **`Trợ lý AI`** góc dưới phải trên các trang công khai/sinh viên (ẩn tại `/btc`, `/admin`, `/mock`). Tự động phát hiện `eventCode` khi đang xem `/events/[eventCode]` để ưu tiên ngữ cảnh sự kiện đó.
- **Đầu vào:** Câu hỏi đã chuẩn hóa (`2..600` ký tự), tối đa 6 lượt hội thoại gần nhất, `eventCode` tùy chọn.
- **Ngữ cảnh chính thức:** Sự kiện đang xem (gồm mô tả, lịch trình, thể lệ, cấu hình cuộc thi, tiêu chí chấm, tên tài liệu) + danh sách sự kiện công khai khác + danh sách CLB hoạt động.
- **Đầu ra:** Câu trả lời tiếng Việt dễ hiểu (tối đa ~180 từ) + mảng **`sources: AiSourceRef[]`** dẫn thẳng tới trang sự kiện gốc + cờ `missingDataNotice` khi dữ liệu chưa công bố.
- **Ràng buộc:** Không tự đăng ký/hủy/check-in thay người dùng; không bịa thông tin; báo thẳng *"Thông tin này chưa được Ban tổ chức công bố"* nếu thiếu dữ liệu.

### AI-02 — AI Event Summary (`P0`, đã triển khai)
- **Giao diện:** Thẻ **`Tóm tắt nhanh bằng Gemini AI`** ngay trên đầu phần nội dung `/events/[eventCode]`. **Không tự động gọi khi vừa mở trang** (người dùng chủ động bấm để tiết kiệm quota Free Tier).
- **Cơ chế cache & làm mới:** Tính **`contentHash = SHA-256(event fields).slice(0, 16)`** (`src/domain/ai-grounding.ts`). Lưu cache bộ nhớ (`max = 100`, TTL 6 giờ) theo khóa `${eventCode}:${contentHash}`. Khi BTC cập nhật mô tả, lịch trình hoặc thể lệ, `contentHash` tự đổi và tạo bản tóm tắt mới; hỗ trợ nút **Làm mới** (`?refresh=1`).
- **Schema JSON đầu ra:** `overview`, `goals[]`, `eligibility[]`, `competitionHighlights[]`, `keyDatesAndNotes[]`, `preparation[]`, `missingInfoNote`, kèm `provider: "gemini" | "grounded_fallback"`.

### AI-03 — Personalized Event Recommendations (`P2`, nghiên cứu mở rộng)
- **Dữ liệu hiện có:** Bảng `btc_principals` đã có `interests[]` (từ migration `009`), lịch sử `registrations` và `event_favorites`.
- **So sánh Rule-based vs AI-based:**
  - *Rule-based (khuyên dùng bước đầu):* khớp `interests[]` với `events.category`/`tags` và CLB đã follow — 0 chi phí, minh bạch, nhanh `< 20ms`.
  - *AI-based (Gemini):* chỉ cần thiết khi sinh viên mô tả nhu cầu tự do dài (ví dụ *"thích thiết kế nhưng ngại đứng trước đám đông, muốn tìm workshop cuối tuần"*) — khi đó có thể tái dùng trực tiếp `AI-01` thay vì tách hệ thống gợi ý riêng.
- **Điều kiện trước khi làm riêng:** Xác minh sự đồng ý quyền riêng tư (`privacy_hide_email` & opt-in gợi ý) và thu thập thêm dữ liệu sở thích thật từ pilot VSC.

## 6. Sơ đồ tích hợp AI với kiến trúc Force

```text
Sinh viên (Browser)
  ├── Nút "Tóm tắt nhanh"  ──► GET  /api/events/[eventCode]/ai-summary  (aiSummaryLimiter: 30/phút)
  └── Drawer "Trợ lý AI"   ──► POST /api/ai/assistant                   (checkOwnerRequest CSRF + aiChatLimiter: 20/phút)
                                      │
                                      ▼
                     Application Layer (src/application/ai.ts)
                     ├── Truy xuất dữ liệu công khai qua PostgresRegistrationStore
                     │   (KHÔNG lộ onlineUrl, KHÔNG lộ email/PII sinh viên, KHÔNG đưa DB creds cho AI)
                     ├── Kiểm tra Cache theo `${eventCode}:${contentHash}` (chỉ cho AI-02)
                     ├── Chuẩn hóa ngữ cảnh & Prompt chặt (src/domain/ai-grounding.ts)
                     └── Gọi Server-side Gemini REST (src/infrastructure/gemini.ts)
                         ├── Model: gemini-3.5-flash-lite (fallback: gemini-flash-lite-latest)
                         ├── Header: x-goog-api-key (chỉ đọc từ env server, KHÔNG bao giờ trả về client)
                         └── Nếu lỗi mạng/hết quota → Grounded Fallback cục bộ (gắn nhãn trung thực)
```

## 7. Đánh giá Google Gemini API Free Tier

| Tiêu chí | Đánh giá cho Force (`gemini-3.5-flash-lite`) |
| --- | --- |
| **Lý do chọn model** | Phù hợp khóa API dự án Google AI Studio mới tạo (`Force-v1` Free tier; phản hồi `HTTP 200` nhanh, chi phí/token thấp; `gemini-2.5-flash` và `gemini-2.0-flash` trả `404` cho khóa mới). |
| **Token dự kiến** | `AI-02` ≈ 700–1,200 input + 250–450 output tokens/lần (giảm mạnh nhờ cache `contentHash`). `AI-01` ≈ 800–1,500 input + 150–350 output tokens/lượt. |
| **Hiệu quả cache** | Với 1 sự kiện có 100 sinh viên bấm tóm tắt, cache `contentHash` giúp chỉ gọi Gemini **1 lần** thay vì 100 lần (tiết kiệm ~99% quota trong cùng instance ấm). |
| **Kiểm soát chi phí / abuse** | On-demand button (0 token khi load trang), rate limit `30/phút` (summary) và `20/phút` (chat), giới hạn câu hỏi `600` ký tự và lịch sử tối đa `6` lượt. |
| **Giới hạn thực tế** | Cache RAM trên Vercel Serverless chỉ tồn tại trong cùng warm instance; nếu quy mô pilot lớn cần chuyển sang Redis/Upstash hoặc bảng `ai_summary_cache` trong PostgreSQL. |

## 8. Phân tích dữ liệu, bảo mật & quyền riêng tư

- **Bảo vệ API Key:** `GEMINI_API_KEY` chỉ lưu tại `.env.local` (gitignore) và Vercel Encrypted Secret — không bao giờ xuất hiện trong bundle client, Git, tài liệu hay console log.
- **Tối thiểu hóa dữ liệu:** Ngữ cảnh gửi sang Gemini **chỉ gồm thông tin sự kiện/CLB công khai**. Tuyệt đối loại bỏ `onlineUrl` (link phòng họp riêng), email/tên sinh viên đã đăng ký, mã bí mật biên nhận và thông tin quản trị.
- **Chống CSRF & Spam:** `POST /api/ai/assistant` bắt buộc `checkOwnerRequest(request, true)` (same-origin) + giới hạn tần suất + kiểm tra `maxBytes = 12KB`.
- **Trung thực lỗi:** Nếu dịch vụ AI gián đoạn hoặc chưa cấu hình key, API trả `provider: "grounded_fallback"` và UI hiển thị rõ nhãn *Tổng hợp cục bộ*, không giả mạo Gemini.

## 9. Đề xuất MVP đã chốt & Triển khai

1. **Đã triển khai ngay (`P0`):** `AI-01` (*AI Campus Assistant*) + `AI-02` (*AI Event Summary* có cache `contentHash`), dùng chung `src/infrastructure/gemini.ts`, zero extra npm dependencies, kèm **7 unit tests** tại `tests/unit/ai-enhancement.test.ts`.
2. **Để dành giai đoạn sau (`P2`):** `AI-03` (*Personalized Event Recommendations* chuyên biệt) sau khi xác minh dữ liệu sở thích & opt-in quyền riêng tư với VSC.

## 10. Giả định chưa xác minh & Hướng phát triển

- Chưa đo mức độ sinh viên thật sử dụng `AI-01`/`AI-02` hay tỷ lệ hài lòng câu trả lời trên người dùng VSC (`OQ-01` vẫn mở).
- `AI-02` hiện tóm tắt từ trường text `policyContent` / `description` / `competition` trong DB; chưa trích xuất toàn văn từ file PDF đính kèm `event_materials.file_data` (có thể nâng cấp ở giai đoạn sau khi có nhu cầu thật).
- Các file unit test `tests/unit/ai-enhancement.test.ts` xác minh logic grounding/cache/fallback; lời gọi Gemini thật được kiểm chứng trực tiếp trên môi trường Vercel live.
