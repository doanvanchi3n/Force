---
title: Force — Báo cáo Thực thi Kiểm thử (Test Execution Report)
status: active
created: 2026-12-18
namespace: force-core-2026-11-27
---

# Test Execution Report — Dự án Force

## 1. Test Environment & Build Information

- **Repository / Commit:** `doanvanchi3n/Force`, nhánh `main`, commit `c8be2ce`
- **Ngày kiểm thử:** `2026-12-18`
- **Hệ điều hành:** Windows
- **Runtime thực tế:** Node.js `v24.21.0` (manifest yêu cầu `24.23.0`), npm `11.19.0` (manifest pin `10.8.2`)
- **Framework & Tooling:** Next.js `16.4.6` (webpack build), React `19.3.1`, TypeScript `5.9.3`, Vitest `4.0.14`, Playwright `1.65.1`, ESLint `10.16.0`
- **Cơ sở dữ liệu & Mail thử:** PostgreSQL `16.16-alpine` & Mailpit `v1.21` (cấu hình trong `compose.yaml`) — **Chưa chạy được trong phiên này do Docker daemon chưa khởi động.**

## 2. Test Scope

Kiểm tra toàn diện sản phẩm Core Dev (US-01 đến US-11) trên dữ liệu hư cấu:
1. Static Analysis (`npm run lint`, `npm run typecheck`)
2. Production Build (`npm run build`)
3. Unit Tests (`npm test` — `tests/unit/*.test.ts`)
4. Integration Tests (`npm run test:integration` — `tests/integration/*.test.ts`)
5. E2E Tests (`npm run test:e2e` — `tests/e2e/*.spec.ts`)
6. Security, Regression & Responsive Checks (trong phạm vi các suite có sẵn)

## 3. Kết quả Thực thi Thực tế (Ngày 2026-12-18)

| Hạng mục | Lệnh thực thi | Kết quả | Chi tiết |
| --- | --- | --- | --- |
| **Install** | `npm ci` | **Passed** | Cài đặt 390 packages từ `package-lock.json` |
| **Lint** | `npm run lint` | **Passed** | 0 lỗi ESLint trên `app`, `src`, `tests`, `scripts/*.mjs` |
| **Typecheck** | `npm run typecheck` | **Passed** | `tsc --noEmit` — 0 lỗi kiểu dữ liệu |
| **Unit Tests** | `npm test` | **Passed** | **7/7 tệp, 120/120 test cases đạt** (3.43s) |
| **Production Build** | `npm run build` | **Passed** | Build thành công toàn bộ 28 routes (static & dynamic) |
| **Integration Tests** | `npm run test:integration` | **Blocked** | Chưa chạy được vì Docker Engine chưa chạy (`force_test` port `55433` không khả dụng) |
| **E2E Tests** | `npm run test:e2e` | **Blocked** | Chưa chạy được vì phụ thuộc PostgreSQL `force_test` |

### Chi tiết Unit Tests (`120/120 Passed`)
- `tests/unit/btc-access.test.ts`: **28/28 passed** (71ms) — OTP, guard, quyền BTC, tạo sự kiện, check-in, undo check-in
- `tests/unit/owner-access.test.ts`: **36/36 passed** (21ms) — mã riêng, session, lookup, hủy đăng ký
- `tests/unit/registration.test.ts`: **28/28 passed** (27ms) — chuẩn hóa tên/email, validation biên, rule đăng ký
- `tests/unit/db-setup.test.ts`: **10/10 passed** (46ms) — guard an toàn DB `_test`
- `tests/unit/export.test.ts`: **9/9 passed** (22ms) — vô hiệu công thức CSV, RFC 4180, snapshot bất biến
- `tests/unit/summary.test.ts`: **8/8 passed** (6ms) — công thức BR-12, tỷ lệ phần trăm, mẫu số 0
- `tests/unit/create-limiter.test.ts`: **1/1 passed** (3ms) — fixed-window rate limiter

## 4. Phạm vi các Suite Integration, API, E2E, Regression, Responsive & Security trong Repo

Các tệp kiểm thử đã được viết đầy đủ trong repository nhưng đang ở trạng thái **Pending Execution (Blocked by Docker/DB)** ở phiên kiểm tra 2026-12-18:
- **Integration & API (`tests/integration/` — 8 tệp):** `registration.test.ts`, `owner-access.test.ts`, `cancel.test.ts`, `btc-access.test.ts`, `btc-registrations.test.ts`, `btc-check-in.test.ts`, `btc-summary.test.ts`, `btc-export.test.ts`.
- **E2E, Responsive & Regression (`tests/e2e/` — 7 tệp):** `registration.spec.ts`, `owner-access.spec.ts`, `cancel.spec.ts`, `btc-access.spec.ts`, `btc-registrations.spec.ts`, `btc-check-in.spec.ts`, `btc-export.spec.ts`.
- **Security Controls đã xác minh ở mức code & unit:** CSRF `Origin/Host`, HttpOnly cookie, OTP hash + rate limit, `FOR UPDATE` chống race condition, CSV formula neutralization (`neutralizeFormulaCell`), ẩn PII trong log.

## 5. Final QA Assessment

- **Chất lượng tầng Domain, Contracts, TypeScript & Build:** **Đạt (Verified)** — 120/120 unit tests, lint, typecheck và production build đều pass hoàn toàn trên `main` (`c8be2ce`).
- **Chất lượng End-to-End & Tương tác PostgreSQL trên bản hợp nhất:** **Chưa hoàn tất xác minh (Blocked by Environment)** — cần khởi động Docker (`docker compose up -d --wait db-test`) và chạy tuần tự `npm run db:test:setup`, `npm run test:integration`, `npm run test:e2e` trước khi kết luận đạt toàn bộ QA.

