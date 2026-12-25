---
title: Force — Bảng truy vết AC-to-Test & Kiểm thử EMS 3 Actor
status: active
scope: force-core-2026-11-27
updated: 2026-12-25
tags: [force, qa, traceability, testing]
---

# Bảng truy vết AC-to-Test (`force-core-2026-11-27` & EMS 3 Actor)

Tài liệu ánh xạ **11 User Story / 36 Acceptance Criteria lõi** ([acceptance-criteria.md](../01-product/acceptance-criteria.md)) cùng các **nghiệp vụ mở rộng EMS 3 Actor** (`D-18…D-24`) sang bằng chứng kiểm thử hiện có trên nhánh **`main` (`59046ec`)**.

> [!NOTE]
> **Minh bạch về nhánh kiểm thử:** Trong quá trình tái cấu trúc lên EMS 3 Actor (`D-23`), bộ integration/E2E lõi `US-01…11` (**86/86 Integration, 60–62/62 E2E**) đã chạy và lưu biên bản trên nhánh tiền nhiệm **`outdatev1`** (`c8be2ce` / `af25131` / `1543f59`). Trên **`main` (`59046ec`)** hiện có **11/11 suite Unit (`156/156` passed)**, **4 suite Integration**, **4 suite E2E**, cùng kiểm chứng trực tiếp trên **Cloud Production (`https://force-delta.vercel.app`)**.

## 1. Tổng hợp độ phủ kiểm thử trên `main` (`59046ec`)

| Tầng kiểm thử | Lệnh chạy | Kết quả xác minh (`2026-12-25`) | Tệp kiểm thử |
| --- | --- | --- | --- |
| **Static Lint** | `npm run lint` | **0 errors** *(2 warnings `<img>` ở `ClubPages.tsx`)* | `app`, `src`, `tests`, `scripts/*.mjs` |
| **Typecheck** | `npm run typecheck` | **0 errors** | Toàn bộ repo TypeScript |
| **Unit Tests** | `npm test` | **11/11 files, 156/156 passed** | `tests/unit/*.test.ts` |
| **Production Build** | `npm run build` | **Passed** (`Next.js 16.4.6`) | `38` pages, `69` API routes |
| **Integration (DB `_test`)** | `npm run test:integration` | *Chạy qua Docker/CI trên DB `_test`* (`86/86` ở mốc `outdatev1`) | `tests/integration/{registration,owner-access,cancel,btc-access}.test.ts` |
| **Playwright E2E** | `npm run test:e2e` | *Chạy qua Docker/CI trên DB `_test`* (`60–62/62` ở mốc `outdatev1`) | `tests/e2e/{registration,owner-access,cancel,btc-access}.spec.ts` |
| **Live Cloud Smoke & Visual** | Playwright Chrome + HTTP check | **HTTP 200** (`/`, `/clubs`, `/events/vku-hackathon-2026`, `/login`, `/btc`, `/admin`), `0` overflow | [test-execution-report.md](test-execution-report.md) |

---

## 2. Ma trận truy vết Core (`US-01…11` / `AC-01.1…11.3`)

| Epic / Story | Các AC | Quy tắc (`BR`) | Unit Test trên `main` | Integration / E2E trên `main` | Ghi chú mốc kiểm chứng đầy đủ |
| --- | --- | --- | --- | --- | --- |
| **E-01 · US-01** Xem sự kiện | AC-01.1…01.3 | BR-01, NFR-04 | `tests/unit/db-setup.test.ts` | `tests/integration/registration.test.ts`, `tests/e2e/registration.spec.ts` | Live HTTP 200 + responsive `390px`/`1440px` trên Vercel |
| **E-01 · US-02** Đăng ký chống trùng | AC-02.1…02.5 | BR-01…03, BR-10/11/14 | `tests/unit/registration.test.ts` (28), `create-limiter.test.ts` (1) | `tests/integration/registration.test.ts`, `tests/e2e/registration.spec.ts` | Unique `(event_id, normalized_email)`, `requestKey` replay, race 12 req (`outdatev1`: pass) |
| **E-01 · US-03** Biên nhận & bàn giao | AC-03.1…03.3 | BR-04/05/11/14 | `tests/unit/owner-access.test.ts` (36) | `tests/integration/owner-access.test.ts`, `tests/e2e/owner-access.spec.ts` | Secret 256-bit chỉ lưu hash, handoff qua reload |
| **E-01 · US-04** Tra cứu hồ sơ riêng | AC-04.1…04.3 | BR-05/11/14 | `tests/unit/owner-access.test.ts` (36) | `tests/integration/owner-access.test.ts`, `tests/e2e/owner-access.spec.ts` | Cookie `HttpOnly` 8h cố định, logout thu hồi phiên |
| **E-01 · US-05** Hủy đăng ký | AC-05.1…05.3 | BR-05/06/10/11 | `tests/unit/owner-access.test.ts` (36) | `tests/integration/cancel.test.ts`, `tests/e2e/cancel.spec.ts` | Dialog `Escape`, không xóa cứng lịch sử, race với check-in |
| **E-02 · US-06** Quyền BTC & OTP | AC-06.1…06.3 | BR-09/14 | `tests/unit/btc-access.test.ts` (20) | `tests/integration/btc-access.test.ts`, `tests/e2e/btc-access.spec.ts` | Guard server-side `authorizeBtcRequest` + `scrypt` password (`008`) |
| **E-02 · US-07** Tìm & lọc danh sách | AC-07.1…07.3 | BR-09/11/14 | `tests/unit/btc-access.test.ts` (20) | Kiểm chứng lịch sử ở `outdatev1` (`btc-registrations.test.ts/.spec.ts`) | Giữ bộ lọc URL, chọn dòng không tự check-in |
| **E-02 · US-08** Check-in 1 lần | AC-08.1…08.4 | BR-07/09/10/11 | `tests/unit/btc-access.test.ts` (20), `expansion.test.ts` (9) | Kiểm chứng lịch sử ở `outdatev1` (`btc-check-in.test.ts/.spec.ts`) | Khóa dòng `FOR UPDATE`, 10 request đồng thời chỉ 1 thắng |
| **E-02 · US-09** Hoàn tác có lý do | AC-09.1…09.3 | BR-08/09/10/11 | `tests/unit/btc-access.test.ts` (20) | Kiểm chứng lịch sử ở `outdatev1` (`btc-check-in.test.ts/.spec.ts`) | Lý do 1–300 ký tự, giữ lịch sử audit cũ |
| **E-03 · US-10** Tổng hợp số liệu | AC-10.1…10.3 | BR-09/10/12 | `tests/unit/expansion.test.ts` (9) | Kiểm chứng lịch sử ở `outdatev1` (`btc-summary.test.ts/.spec.ts`) | Đồng bộ snapshot `total = r + c + x` |
| **E-03 · US-11** Xem trước & Xuất CSV | AC-11.1…11.3 | BR-09/11/13/14 | `tests/unit/expansion.test.ts` (9) | Kiểm chứng lịch sử ở `outdatev1` (`btc-export.test.ts/.spec.ts`) | UTF-8 BOM, RFC 4180, chống CSV formula injection |

---

## 3. Ma trận kiểm thử mở rộng EMS 3 Actor, CLB, Cuộc thi & Email Resend (`D-18…D-24`)

| Mảng nghiệp vụ | Suite kiểm thử / Bằng chứng | Số test | Nội dung xác minh chính |
| --- | --- | ---: | --- |
| **Mở rộng RBAC, Sức chứa & CSV** | `tests/unit/expansion.test.ts` | 9 | 8 quyền sự kiện + phụ thuộc tiên quyết, mẫu vai trò, sức chứa/waitlist, CSV formula neutralization |
| **3 Actor & Cô lập CLB** | `tests/unit/three-actor.test.ts` | 19 | `admin`/`organizer`/`member`/`participant`, `club_memberships`, cảnh báo trùng phòng/giờ, QR ISO/IEC 18004 V1–V10 |
| **EMS Enterprise (`D-20`)** | `tests/unit/ems-upgrade.test.ts` | 7 | `coordinator`, chứng nhận `CERT-...`, yêu thích, Q&A, báo cáo vi phạm, quyền riêng tư |
| **Tài liệu PDF & Vé điện tử (`D-21`)** | `tests/unit/materials-and-tickets.test.ts` | 9 | Quyền xem `public`/`registered`/`checked_in`, lưu nhị phân `bytea`, tạo vé QR PNG & PDF vector |
| **Cuộc thi & Thể lệ PDF (`D-21`)** | `tests/unit/competition-and-policy.test.ts` | 11 | Hình thức nộp bài cá nhân/đội, quyền Giám khảo `judge`, xếp hạng/công bố kết quả, `category='policy'` |
| **Resend Ticket Email (`D-22`)** | `tests/unit/ticket-email-delivery.test.ts` | 6 | Inline CID `ticket-qr.png`, đính kèm PDF vector QR, retry không trùng, theo dõi `ticket_email_status` |
| **DB Setup & Migration Guard** | `tests/unit/db-setup.test.ts` | 10 | Bảo vệ DB `_test`, từ chối xóa dữ liệu `force_dev`, idempotency setup |
| **Bộ dữ liệu trình diễn (`scripts/demo-seed.mjs`)** | Live Supabase `force-events` | — | **21 CLB** (20 hoạt động, 1 chờ duyệt), **60 memberships** (`lead`/`coordinator`/`staff`), **233 lượt theo dõi**, **9 sự kiện**, **116 đăng ký**, **44 check-in**, **4 PDF thể lệ** |

**Tổng Unit Tests trên `main` (`59046ec`):** `28 + 36 + 20 + 10 + 19 + 11 + 9 + 9 + 7 + 6 + 1 = 156/156 passed`.
