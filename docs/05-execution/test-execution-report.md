---
title: Force — Báo cáo Thực thi Kiểm thử (Test Execution Report)
status: active
created: 2026-12-18
updated: 2026-12-18
namespace: force-core-2026-11-27
---

# Test Execution Report — Dự án Force

## 1. Test Environment & Build Information

- **Repository / Commit:** `doanvanchi3n/Force`, nền `main` (`c8be2ce`), nhánh bàn giao `docs/final-delivery-handoff`
- **Ngày kiểm thử:** `2026-12-18`
- **Hệ điều hành:** Windows
- **Runtime thực tế:** Node.js `v24.21.0` (manifest yêu cầu `24.23.0`), npm `11.19.0` (manifest pin `10.8.2`)
- **Framework & Tooling:** Next.js `16.4.6` (webpack build), React `19.3.1`, TypeScript `5.9.3`, Vitest `4.0.14`, Playwright `1.65.1`, ESLint `10.16.0`
- **Cơ sở dữ liệu & Mail thử:** PostgreSQL `16.16-alpine` (`force_dev` cổng `55432`, `force_test` cổng `55433`) & Mailpit `v1.21` (cổng `1025`/`8025`) chạy qua Docker Compose.

## 2. Test Scope

Kiểm tra toàn diện sản phẩm Core Dev (US-01 đến US-11) trên dữ liệu hư cấu:
1. Static Analysis (`npm run lint`, `npm run typecheck`)
2. Production Build (`npm run build`)
3. Unit Tests (`npm test` — 7 suites)
4. Integration & API Tests (`npm run test:integration` — 8 suites trên PostgreSQL `force_test`)
5. E2E, Regression, Responsive & Security Tests (`npm run test:e2e` — 7 suites trên Chromium production server)

## 3. Kết quả Thực thi Thực tế (Ngày 2026-12-18)

| Hạng mục | Lệnh thực thi | Kết quả | Chi tiết |
| --- | --- | --- | --- |
| **Install** | `npm ci` | **Passed** | Cài đặt 390 packages từ `package-lock.json` |
| **Lint** | `npm run lint` | **Passed** | 0 lỗi ESLint trên `app`, `src`, `tests`, `scripts/*.mjs` |
| **Typecheck** | `npm run typecheck` | **Passed** | `tsc --noEmit` — 0 lỗi kiểu dữ liệu |
| **Unit Tests** | `npm test` | **Passed** | **7/7 files, 120/120 test cases đạt** (3.43s) |
| **Production Build** | `npm run build` | **Passed** | Build thành công toàn bộ 28 routes (static & dynamic) |
| **Integration Tests** | `npm run test:integration` | **Passed** | **8/8 files, 86/86 test cases đạt** (15.85s) sau khi sửa 2 chỗ đồng bộ fixture/migration 007 trong `tests/integration/btc-check-in.test.ts` |
| **E2E Tests (Core Suite)** | `npm run test:e2e` | **Passed** | **7/7 files, 60/60 test cases đạt (1.1m)** (`tests/e2e/`) |
| **Automated UAT (Isolated Server)** | `npm run test:uat` | **Passed (3x)** | **4/4 suites, 15/15 UAT scenarios đạt** trong **3 lần chạy độc lập** (`12.2s`, `9.7s`, `10.5s`) trên `tests/uat/uat-acceptance.spec.ts` với `playwright.uat.config.ts` |

### 3.1. Chi tiết Unit Tests (`120/120 Passed`)
- `tests/unit/btc-access.test.ts`: **28/28 passed**
- `tests/unit/owner-access.test.ts`: **36/36 passed**
- `tests/unit/registration.test.ts`: **28/28 passed**
- `tests/unit/db-setup.test.ts`: **10/10 passed**
- `tests/unit/export.test.ts`: **9/9 passed**
- `tests/unit/summary.test.ts`: **8/8 passed**
- `tests/unit/create-limiter.test.ts`: **1/1 passed**

### 3.2. Chi tiết Integration & API Tests (`86/86 Passed`)
- `tests/integration/registration.test.ts` (US-01/02)
- `tests/integration/owner-access.test.ts` (US-03/04)
- `tests/integration/cancel.test.ts` (US-05)
- `tests/integration/btc-access.test.ts` (US-06)
- `tests/integration/btc-registrations.test.ts` (US-07)
- `tests/integration/btc-check-in.test.ts` (US-08/09 — đã sửa `beforeEach` reset `force-other` và dùng `toMatchObject` cho bảng `audit_entries` sau migration `007`)
- `tests/integration/btc-summary.test.ts` (US-10 — **3/3 passed**)
- `tests/integration/btc-export.test.ts` (US-11 — **3/3 passed**)

### 3.3. Chi tiết E2E & Automated UAT (`60/60` E2E + `15/15` UAT Passed)
- `npm run test:e2e` (`7/7` files, `60/60` passed): `btc-access.spec.ts` (9), `btc-check-in.spec.ts` (8), `btc-export.spec.ts` (4), `btc-registrations.spec.ts` (4), `cancel.spec.ts` (5), `owner-access.spec.ts` (18), `registration.spec.ts` (12).
- `npm run test:uat` (`tests/uat/uat-acceptance.spec.ts` chạy với `playwright.uat.config.ts` khởi chạy server độc lập để cách ly `btcLimiter` 30 req/phút mà vẫn kiểm thử luồng OTP thật ở cả `UAT-EO-01` và `UAT-CO-01`): chạy kiểm chứng **3 lần độc lập**, cả 3 lần đạt `4/4` suites / `15/15` scenarios.
- *Cách ly test:* `tests/e2e/btc-registrations.spec.ts` dùng `openBtcSession` ghi trực tiếp bảng `btc_sessions` (giống pattern `btc-check-in.spec.ts`) để không tiêu tốn hạn ngạch `btcLimiter` (30 OTP/phút toàn tiến trình) đang được kiểm tra trong `btc-access.spec.ts`, giữ nguyên 100% rate limiter và test bảo mật của ứng dụng.

## 4. Final QA Assessment

- **Kết luận QA Kỹ thuật:** **Đạt (Verified)** trên toàn bộ 4 tầng kiểm thử tự động (`120` Unit, `86` Integration/API, `60` E2E, `lint`, `typecheck`, `build`) với dữ liệu giả trên môi trường Docker cục bộ ngày `2026-12-18`.
- **Hạng mục còn Pending:** Nghiệm thu người dùng cuối (**UAT** — 15 kịch bản tại [uat-results.md](uat-results.md)) và đóng các câu hỏi mở `OQ-01…10` trước khi triển khai pilot dữ liệu thật.
