---
title: Force — Bảng truy vết AC-to-Test (US-01…11 / AC-01.1…11.3)
status: active
scope: force-core-2026-11-27
updated: 2026-12-18
tags: [force, qa, traceability, testing]
---

# Bảng truy vết AC-to-Test (`force-core-2026-11-27`)

Tài liệu ánh xạ **toàn bộ 11 User Story và 36 Acceptance Criteria** trong [acceptance-criteria.md](../01-product/acceptance-criteria.md) sang bằng chứng kiểm thử ở 3 tầng (`Unit`, `DB/API Integration`, `Playwright E2E`), kèm trạng thái kiểm chứng trên nền `c8be2ce` và các điều chỉnh trên nhánh `docs/syllabus-alignment-ba-qa`.

> [!NOTE]
> Quy ước trạng thái:
> - **Đã phủ & xanh ở lần chạy gần nhất:** Có ca test tường minh và không ghi nhận hồi quy.
> - **Đã phủ nhưng hồi quy trên `c8be2ce` (đã vá trên nhánh này):** Cần chạy lại trên DB `_test` để xác nhận pass sau sửa.
> - **Thiếu tầng E2E trên `c8be2ce` (đã bổ sung trên nhánh này):** Mới có Unit/Integration trên `main`, đã thêm E2E `btc-summary.spec.ts` chờ chạy trên `_test`.

---

## 1. Epic E-01 — Đăng ký và theo dõi (`US-01…05`)

| AC | Mô tả ngắn | BR | Unit Test | DB / API Integration Test | Playwright E2E Test | Trạng thái & Lưu ý |
| --- | --- | --- | --- | --- | --- | --- |
| **AC-01.1** | Xem đủ tên, mô tả, lịch có múi giờ, địa điểm, trạng thái mở/đóng | BR-01 | — | `tests/integration/registration.test.ts` (GET event DTO + UTC ISO) | `tests/e2e/registration.spec.ts:12` (hiển thị `Asia/Ho_Chi_Minh (UTC+07:00)`) | Đạt |
| **AC-01.2** | Ngừng nhận đăng ký chặn UI, deep link và POST trực tiếp | BR-01 | — | `tests/integration/registration.test.ts` (409 `REGISTRATION_CLOSED`, xen commit đóng giữa SELECT & INSERT) | `tests/e2e/registration.spec.ts:38` (chặn CTA, deep link, POST) | Đạt |
| **AC-01.3** | 360px, reflow 640px (~zoom 200%), bàn phím, 404 không dựng event giả | NFR-04 | — | `tests/integration/registration.test.ts` (404/503 thật) | `tests/e2e/registration.spec.ts:12,48,122,240` (keyboard, 360/640, DB 503 an toàn, RSC loading giữ 404) | Đạt (640px là reflow tương đương 200%) |
| **AC-02.1** | Validate tên/email, ErrorSummary focus + link, server áp cùng rule | BR-02, BR-14 | `tests/unit/registration.test.ts:7-34` (biên 2–80 code point, email 254, NUL, +tag, Unicode) | `tests/integration/registration.test.ts` (422 `fieldErrors`, raw JSON sai, không ghi DB) | `tests/e2e/registration.spec.ts:12` (required semantics, ErrorSummary focus, giữ form) | Đạt |
| **AC-02.2** | Lưu 1 hồ sơ `registered`, version 1, audit + receipt cùng commit | BR-04, BR-10 | `tests/unit/registration.test.ts:35` (chỉ truyền hash) | `tests/integration/registration.test.ts` (1 row, 1 audit, 1 receipt, rollback khi audit/receipt lỗi) | `tests/e2e/registration.spec.ts:12` (chỉ báo sau 201) | Đạt |
| **AC-02.3** | Chống trùng `(event, email)` kể cả `cancelled`, không lộ hồ sơ cũ | BR-03, BR-14 | — | `tests/integration/registration.test.ts` (race 12 request, `cancelled` vẫn unique, event khác cho phép) | `tests/e2e/registration.spec.ts:96` (duplicate không lộ PII/mã/token) | Đạt |
| **AC-02.4** | Replay cùng `requestKey`/payload, từ chối đổi payload (`409`) | BR-03, BR-10 | `tests/unit/registration.test.ts:35` (fingerprint) | `tests/integration/registration.test.ts` (10 replay đồng thời, key khác không lấy receipt cũ) | `tests/e2e/registration.spec.ts:61,188` (replay sau mất phản hồi & đóng nhận) | Đạt |
| **AC-02.5** | Offline trước gửi giữ form; timeout/503/429 giữ pending đối soát | BR-11 | `tests/unit/create-limiter.test.ts:3` | `tests/integration/registration.test.ts` (429/503/403 Origin) | `tests/e2e/registration.spec.ts:61,96,133,188,208` (offline, timeout 8s, double click, pending hỏng, rời form khi chờ 201) | Đạt |
| **AC-03.1** | Biên nhận có sự kiện, mã đối chiếu, “Đã đăng ký”, giữ handoff | BR-04 | — | `tests/integration/owner-access.test.ts` | `tests/e2e/owner-access.spec.ts:25,133` (lỗi giữ handoff không bỏ pending) | Đạt |
| **AC-03.2** | Đọc trạng thái hiện tại `checked`/`cancelled`, không dựng mốc hủy | BR-04 | — | `tests/integration/owner-access.test.ts` | `tests/e2e/owner-access.spec.ts:69,265,282` (checked/cancelled, từ chối status array, auto-refresh khi quay tab) | Đạt |
| **AC-03.3** | Giữ bí mật mã riêng, persist qua reload, cookie 8h, logout thu hồi | BR-05, BR-14 | `tests/unit/owner-access.test.ts:6-15` (bigint + 256-bit secret) | `tests/integration/owner-access.test.ts` (migration 003, quyền `force_app` hẹp) | `tests/e2e/owner-access.spec.ts:25,79` (copy/fallback clipboard, reload, context khác) | Đạt |
| **AC-04.1** | Exchange đúng event+ID+hash → mở đúng 1 hồ sơ từ DB | BR-05 | `tests/unit/owner-access.test.ts:16-30` | `tests/integration/owner-access.test.ts` (cùng hash ở 2 hồ sơ không nhầm, sai event 401) | `tests/e2e/owner-access.spec.ts:25,229` (GET 401 cũ không xóa cookie mới) | Đạt |
| **AC-04.2** | Mã trống/sai/hết hạn giữ giá trị, focus summary, không lộ chủ thể | BR-05, BR-11 | `tests/unit/owner-access.test.ts:12-15` | `tests/integration/owner-access.test.ts` | `tests/e2e/owner-access.spec.ts:56,91,101,111,145,184,245` (422, 429, 503, logout race) | Đạt |
| **AC-04.3** | Email/MSSV/FORCE-ID không cấp quyền; cap 30/phút, CSRF, không PII | BR-05, BR-14 | `tests/unit/owner-access.test.ts:12-15,23` | `tests/integration/owner-access.test.ts` (body cap >8192, Origin/Host, MIME, 401/429) | `tests/e2e/owner-access.spec.ts:56,118,272` (keyboard, 360/640, bigint padding) | Đạt |
| **AC-05.1** | Chủ hồ sơ hủy `registered` → `cancelled`, version+1, audit + receipt | BR-06, BR-10 | `tests/unit/owner-access.test.ts:32-60` | `tests/integration/cancel.test.ts` (rollback khi audit/receipt lỗi, quyền cột `force_app`) | `tests/e2e/cancel.spec.ts:26` (xác nhận hủy, reload giữ “Đã hủy”) | Đạt |
| **AC-05.2** | Dialog hủy chọn giữ hoặc Escape giữ nguyên trạng thái, trả focus | BR-06 | — | — | `tests/e2e/cancel.spec.ts:26,125` (Escape, “Giữ đăng ký”, trả focus, 360px/keyboard) | Đạt |
| **AC-05.3** | `checked`/`cancelled`/race → 409; 503/mất phản hồi giữ lượt đối soát | BR-06, BR-11 | `tests/unit/owner-access.test.ts:54-60` | `tests/integration/cancel.test.ts` (10 request cạnh tranh chỉ 1 thắng, replay cùng key, 401/403) | `tests/e2e/cancel.spec.ts:64,81,103` (xung đột version, mất phản hồi, 503, không đăng ký lại) | Đạt |

---

## 2. Epic E-02 — Đối chiếu tại cửa (`US-06…09`)

| AC | Mô tả ngắn | BR | Unit Test | DB / API Integration Test | Playwright E2E Test | Trạng thái & Lưu ý |
| --- | --- | --- | --- | --- | --- | --- |
| **AC-06.1** | Đăng nhập BTC, server kiểm phiên và chỉ trả event được phân công | BR-09, BR-14 | `tests/unit/btc-access.test.ts:51-156,167,215-272` | `tests/integration/btc-access.test.ts` (OTP hash/60s/5 lần/10p, D-10/12/14, `force_app`) | `tests/e2e/btc-access.spec.ts:48,58,107,131,182,223` (OTP file outbox, tạo user, tạo event) | Đạt |
| **AC-06.2** | Chưa đăng nhập / hết phiên / bị khóa → 401, xóa dữ liệu, không replay sau đổi user | BR-09, BR-11 | `tests/unit/btc-access.test.ts:158-166` | `tests/integration/btc-access.test.ts` (khóa user giữa phiên trả 401) | `tests/e2e/btc-access.spec.ts:92` + `btc-check-in.spec.ts:288` (xóa pending khi 401/logout/đổi người) | Đạt |
| **AC-06.3** | Đổi event B / thiếu quyền → 403 cùng thông điệp; không toolbar auth | BR-09 | `tests/unit/btc-access.test.ts:167-177,251` | `tests/integration/btc-access.test.ts` (event B và event không tồn tại cùng 403) | `tests/e2e/btc-access.spec.ts:83` (chuyển event B/lạ bị chặn 403) | Đạt |
| **AC-07.1** | Tìm tên/email/mã (`%`/`_`), lọc 3 trạng thái, chỉ event được phép | BR-09, BR-14 | `tests/unit/btc-access.test.ts:274-313` | `tests/integration/btc-registrations.test.ts:105-141` (wildcard escape, event scope, không secret) | `tests/e2e/btc-registrations.spec.ts:75` (tìm Enter, chip lọc) | Đạt *(nhánh này đổi `btc-registrations.spec.ts` dùng `openBtcSession` tránh chạm `btcLimiter` 429)* |
| **AC-07.2** | Phân biệt `empty` và `no-match`, có nút `Bỏ lọc`, không hàng giả | BR-14 | — | `tests/integration/btc-registrations.test.ts:109-120` (`eventTotal: 0` vs `matched: 0`) | `tests/e2e/btc-registrations.spec.ts:75` (`Chưa có ai đăng ký` vs `Không có người phù hợp` + `Bỏ lọc`) | Đạt |
| **AC-07.3** | Mở chi tiết chuột/bàn phím giữ URL filter, không auto check-in; lỗi giữ dữ liệu cũ `"chưa làm mới"` | BR-09, BR-11 | `tests/unit/btc-access.test.ts:292-312` | `tests/integration/btc-registrations.test.ts:143-218` (401/403/404/422, không đổi version/audit) | `tests/e2e/btc-registrations.spec.ts:119,181,272` (keyboard, back giữ filter, race gõ nhanh, 503 giữ dữ liệu cũ + retry, 360px/640px) | Đạt |
| **AC-08.1** | Check-in `registered` → `checked`, ghi actor & `checked_at = occurred_at` | BR-07, BR-10 | `tests/unit/btc-access.test.ts:315-437` | `tests/integration/btc-check-in.test.ts:123+` (transaction, `occurred_at` khớp `checked_at`) | `tests/e2e/btc-check-in.spec.ts:72` (keyboard S05→S06, đồng bộ S03/Overview) | Đạt *(lỗi test migration 006+007 ở dòng 550 đã vá trên nhánh này)* |
| **AC-08.2** | `checked`/`cancelled`/mã lạ không cộng lặp, không tạo mới; chọn không check-in | BR-07 | `tests/unit/btc-access.test.ts:392-436` | `tests/integration/btc-check-in.test.ts` (409 `STATE_CONFLICT`, 404 `NOT_FOUND`) | `tests/e2e/btc-check-in.spec.ts:101,123,159` | **Hồi quy trên `c8be2ce` (đã vá tại `src/ui/BtcEvent.tsx:682-708`)** |
| **AC-08.3** | Hai máy check-in hoặc check-in đua hủy US-05 chỉ 1 thắng (`409`) | BR-07, BR-10 | — | `tests/integration/btc-check-in.test.ts` (10 check-in đồng thời + race song phương với cancel US-05) | `tests/e2e/btc-check-in.spec.ts:170` (hủy trước / stale version → 409 tự đọc lại) | Đạt |
| **AC-08.4** | Offline/503/mất phản hồi giữ `requestKey` đối soát; 401/logout/đổi user xóa pending | BR-11 | `tests/unit/btc-access.test.ts:357-366` | `tests/integration/btc-check-in.test.ts` (replay, rollback audit/receipt, 401/403/422) | `tests/e2e/btc-check-in.spec.ts:211,288,490` (offline, 503, drop-after-commit, dọn pending, 360px/640px) | Đạt |
| **AC-09.1** | Hoàn tác `checked` → `registered`, lưu actor/time/reason/trước-sau/version, giữ audit check-in cũ | BR-08, BR-10 | `tests/unit/btc-access.test.ts:59-93` | `tests/integration/btc-check-in.test.ts:582+` | `tests/e2e/btc-check-in.spec.ts:382` | Đạt |
| **AC-09.2** | Lý do trống hoặc >300 code point giữ dialog, focus lỗi; Escape trả focus | BR-08 | `tests/unit/btc-access.test.ts:62-70` (300 emoji code point, NUL) | `tests/integration/btc-check-in.test.ts:582+` (422 `VALIDATION`) | `tests/e2e/btc-check-in.spec.ts:382,474` (rỗng, 301 emoji, Escape trả focus, 300 emoji) | Đạt |
| **AC-09.3** | Thiếu quyền/sai state/version từ chối; audit lỗi rollback; lý do render plain text | BR-08, BR-09, BR-10 | `tests/unit/btc-access.test.ts:71-92` | `tests/integration/btc-check-in.test.ts:582+` (403/409/rollback/replay) | `tests/e2e/btc-check-in.spec.ts:422` (mạng sau commit đối soát 1 lần) | Đạt |

---

## 3. Epic E-03 — Tổng hợp và báo cáo (`US-10…11`)

| AC | Mô tả ngắn | BR | Unit Test | DB / API Integration Test | Playwright E2E Test | Trạng thái & Lưu ý |
| --- | --- | --- | --- | --- | --- | --- |
| **AC-10.1** | Đọc cùng snapshot, `total = r + c + x`, lặp không lệch số | BR-10, BR-12 | `tests/unit/summary.test.ts:4-68` | `tests/integration/btc-summary.test.ts:121-166` (2 lần đọc nhất quán) | `tests/e2e/btc-summary.spec.ts` *(mới thêm trên nhánh này)* | **Thiếu E2E trên `c8be2ce` → đã bổ sung `btc-summary.spec.ts`** |
| **AC-10.2** | Fixture `2/1/1` → `4 / 3 / 33%`; mẫu số `0` → `0%` + nhãn rõ | BR-12 | `tests/unit/summary.test.ts:5-60` (2/1/1, 0/0/0, 0/0/3, làm tròn 67%/17%) | `tests/integration/btc-summary.test.ts:121-181` | `tests/e2e/btc-summary.spec.ts` (kiểm tra DOM 5 `StatCard`, `ReportTable`, nhãn `Không có đăng ký còn hiệu lực`, 360px/640px) | **Thiếu E2E trên `c8be2ce` → đã bổ sung `btc-summary.spec.ts`** |
| **AC-10.3** | Thiếu quyền `report` hoặc lỗi 503 không rò số liệu, không giả số cũ/0; không gọi no-show | BR-09, BR-11, BR-14 | — | `tests/integration/btc-summary.test.ts:183-193` (401, 403 không `data`) | `tests/e2e/btc-summary.spec.ts` (503 ẩn số liệu + nút Thử lại, thiếu `report` ẩn StatCard, 0 text `no-show`) | **Thiếu E2E trên `c8be2ce` → đã bổ sung `btc-summary.spec.ts`** |
| **AC-11.1** | Snapshot bất biến 4 cột gồm `cancelled`; tải không query lại; làm mới tạo snapshot mới | BR-13 | `tests/unit/export.test.ts:34-85,178-192` | `tests/integration/btc-export.test.ts:139-205` (`REPEATABLE READ READ ONLY`, `ORDER BY id ASC`) | `tests/e2e/btc-export.spec.ts:92-144` (0 request khi tải, byte-for-byte khớp preview, refresh cập nhật) | Đạt *(nhánh này dùng `openBtcSession` tránh chạm `btcLimiter`)* |
| **AC-11.2** | Quote/escape RFC 4180, vô hiệu công thức cả sau khoảng trắng, đồng bộ preview/tệp, không secret/PII | BR-13, BR-14 | `tests/unit/export.test.ts:17-85,98-128` | `tests/integration/btc-export.test.ts:207-240` (log không PII/CSV/secret) | `tests/e2e/btc-export.spec.ts:92-144` | Đạt |
| **AC-11.3** | Rỗng chỉ tiêu đề (0 bản ghi); lỗi giữ preview + thử lại; thiếu quyền `export` bị chặn | BR-09, BR-11, BR-13 | `tests/unit/export.test.ts:87-96,155-176` | `tests/integration/btc-export.test.ts:242-321` (0 bản ghi, 401, 403, Origin, 422, 429) | `tests/e2e/btc-export.spec.ts:146-191` (0 bản ghi, 503 giữ preview + `"chưa được làm mới"`, 360px, disabled khi chỉ có `report`) | Đạt |
