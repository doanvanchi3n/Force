---
title: Force — Báo cáo Thực thi Kiểm thử (Test Execution Report)
status: active
updated: 2026-12-25
namespace: force-core-2026-11-27
---

# Test Execution Report — Dự án Force

## 1. Môi trường & Build Information

- **Repository / Branch / Commit:** `doanvanchi3n/Force` · nhánh **`main`** · commit **`59046ec`** (`2026-12-25`)
- **Production Cloud URL:** `https://force-delta.vercel.app` (Vercel `sin1` Singapore, `Node 24.x`)
- **Database Cloud:** Supabase **`force-events`** (`ap-southeast-1` Singapore, PostgreSQL `17.12`, Supavisor IPv4 `:6543`, role `force_app` + RLS)
- **Email Service:** Resend HTTP API (`mail.force.ap.vn`, DKIM/SPF/DMARC `Verified`)
- **Framework & Tooling:** Next.js `16.4.6` (webpack build), React `19.3.1`, TypeScript `5.9.3`, Vitest `4.0.14`, Playwright `1.65.1`, ESLint `10.16.0`

## 2. Kết quả kiểm thử xác minh trên `main` (`59046ec`, `2026-12-25`)

| Hạng mục | Lệnh / Phương thức | Kết quả | Chi tiết |
| --- | --- | --- | --- |
| **ESLint** | `npm run lint` | **Passed** | **0 errors**, 2 warnings có sẵn (`@next/next/no-img-element` tại `src/ui/ClubPages.tsx`) |
| **TypeScript** | `npm run typecheck` | **Passed** | `tsc --noEmit` — **0 errors** |
| **Unit Tests** | `npm test` | **Passed** | **11/11 files, 156/156 test cases passed** (3.13s) |
| **Production Build** | `npm run build` | **Passed** | Biên dịch sạch `Next.js 16.4.6` (`38` pages, `69` API routes) |
| **Documentation Links** | `python3 scripts/check-doc-links.py` | **Passed** | **0 broken links** (chạy lại ở bước chốt tài liệu) |
| **Vercel Live Deploy** | `npx vercel --prod --yes` | **Ready (47s)** | Alias `https://force-delta.vercel.app` |
| **Live Smoke (Public)** | Playwright Chrome | **HTTP 200** | `/` (`scrollWidth=1440`, mobile `390`), `/clubs` (20 thẻ CLB, 4 ô mosaic), `/events/vku-hackathon-2026` (2 sticker + artwork SVG), `/login` |
| **Live Smoke (Auth & Isolation)** | Playwright Chrome | **HTTP 200** | `clb.vic@force.local` → `/btc` (chỉ thấy **1** sự kiện của VIC, cô lập CLB khác); `admin@force.local` → `/admin` (69 users, 21 clubs, 9 events, 116 regs, 44 check-ins, Mailer xanh Resend API) |
| **Live PDF & Email** | API + Resend thật (`24/12`) | **Passed** | Tải PDF thể lệ từ Supabase (`940 bytes`, `%PDF-`); gửi vé thật tới Gmail kèm CID `ticket-qr.png` (530B) + PDF vé (`12,362B`) |

### 2.1. Chi tiết 11 Unit Test Suites (`156/156 Passed`)

| Tệp kiểm thử | Số test | Kết quả |
| --- | ---: | --- |
| `tests/unit/owner-access.test.ts` | 36 | Passed |
| `tests/unit/registration.test.ts` | 28 | Passed |
| `tests/unit/btc-access.test.ts` | 20 | Passed |
| `tests/unit/three-actor.test.ts` | 19 | Passed |
| `tests/unit/competition-and-policy.test.ts` | 11 | Passed |
| `tests/unit/db-setup.test.ts` | 10 | Passed |
| `tests/unit/expansion.test.ts` | 9 | Passed |
| `tests/unit/materials-and-tickets.test.ts` | 9 | Passed |
| `tests/unit/ems-upgrade.test.ts` | 7 | Passed |
| `tests/unit/ticket-email-delivery.test.ts` | 6 | Passed |
| `tests/unit/create-limiter.test.ts` | 1 | Passed |
| **Tổng cộng** | **156** | **156/156 Passed (100%)** |

## 3. Lịch sử Integration & E2E trên Docker `_test` (mốc tiền nhiệm `outdatev1`)

Trên nhánh lõi tiền nhiệm `outdatev1` (`c8be2ce` / `af25131` / `1543f59`), toàn bộ `US-01…11` đã được chạy trên PostgreSQL `16.16-alpine` (`force_test:55433`):
- **Integration Tests:** `8/8` suites, **`86/86` passed** (gồm cạnh tranh 12 request đăng ký, 10 request check-in đồng thời `FOR UPDATE`, rollback audit/receipt, CSV `REPEATABLE READ READ ONLY`).
- **Playwright E2E:** `7/7`–`8/8` suites, **`60/60`–`62/62` passed** (gồm offline/503 giữ ngữ cảnh, bàn phím, reflow `360px`/`640px`, XSS/CSV formula neutralization).
- **Automated UAT (`outdatev1`):** `4/4` test groups passed (ánh xạ 15 kịch bản).
- **CI GitHub Actions:** Đã khôi phục `.github/workflows/ci.yml` trên `main` (`2026-12-25`) khớp đúng các script hiện hành để tự động chạy lại `lint`, `typecheck`, `unit`, `integration`, `build`, `check-doc-links.py` và `e2e` trên mỗi push/PR.

## 4. Khoảng trống kiểm thử còn mở (trung thực)

- Chưa chạy lại bộ DB Integration & Playwright E2E đầy đủ trên **`main`** cho 14 route mở rộng EMS (`009`…`015`) do môi trường Docker cục bộ đang tắt trong phiên này (đã xác minh unit tests `156/156` + kiểm chứng live Cloud Vercel/Supabase).
- Chưa thực hiện **Human UAT có ký nhận** với client thật **VSC** (`OQ-01` mở).
- Chưa chạy load test/SLA thực tế cho quy mô hàng nghìn người đồng thời (`OQ-09` mở).
