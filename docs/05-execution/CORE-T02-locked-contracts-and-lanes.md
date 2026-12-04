---
title: Force — CORE-T02 Khóa contract và phân công lane
status: active
updated: 2026-12-04
tags: [force, coordination, contracts]
---

# CORE-T02: Phần dùng chung và phạm vi file trước chia lane

Tài liệu này chốt các hợp đồng, boundary và migration number đã khóa cho các story từ US-05 trở đi, hỗ trợ thực hiện checklist **T-02** trong [issue #56](https://github.com/doanvanchi3n/Force/issues/56) và [tasks-checklist.md](tasks-checklist.md).

## Trạng thái triển khai hiện tại

- **US-01/02:** đã triển khai core dev (D-07), kiểm chứng và qua review kỹ thuật. Chờ người dùng merge.
- **US-03/04:** đã triển khai core dev (D-08), kiểm chứng và qua review kỹ thuật. Chờ nhóm tiếp nhận/merge.
- **US-05:** đã triển khai trên `feat/us-05-cancel-dev`, chưa review chéo, chưa merge. Migration 004 đã có.
- **US-06…11:** còn backlog, chưa owner nhận việc.

**Migration đã dùng:**
- `001_event.sql`: Event table
- `002_registration.sql`: Registration, audit_entries, command_receipts
- `003_owner_session.sql`: owner_sessions (US-03/04)
- `004_cancel.sql`: mở rộng CHECK constraints cho cancel action (US-05)

**Migration tiếp theo phải ≥ 005.**

## Contracts DTO dùng chung — đã khóa

Các DTO và error codes dưới đây là **không được thay đổi** khi triển khai song song US-05…11 trừ khi owner tích hợp ghi quyết định thay đổi tại decision log và dừng lane phụ thuộc để cập nhật.

### `src/contracts/registration.ts`

```typescript
export type EventDto = {
  id: string; publicCode: string; name: string; description: string;
  startsAt: string; endsAt: string; timezone: string; location: string;
  acceptingRegistrations: boolean;
};

export type CreateRegistrationInput = {
  name: string; email: string; requestKey: string; accessSecret: string;
};

export type RegistrationReceipt = {
  registrationId: string; displayCode: string; status: "registered";
  version: 1; createdAt: string;
};

export type FieldErrors = Partial<Record<"name" | "email" | "accessCode", string>>;

export type ErrorCode = 
  | "VALIDATION" | "DUPLICATE_REGISTRATION" | "STATE_CONFLICT" 
  | "REGISTRATION_CLOSED" | "NOT_FOUND" | "NOT_AUTHENTICATED" 
  | "TEMPORARY_FAILURE" | "FORBIDDEN" | "RATE_LIMITED";

export type ApiError = { 
  code: ErrorCode; message: string; 
  fieldErrors?: FieldErrors; requestId: string;
};

export type ApiSuccess<T> = { data: T; requestId: string };
```

### `src/contracts/owner-access.ts`

```typescript
export type OwnerAccessInput = { accessCode: string };

export type OwnRegistration = {
  registrationId: string; displayCode: string; eventCode: string;
  status: "registered" | "checked" | "cancelled"; 
  version: number; createdAt: string; checkedAt: string | null;
};

export type CancelRegistrationInput = { 
  expectedVersion: number; requestKey: string;
};

export type CancelResult = { 
  registrationId: string; status: "cancelled"; version: number;
};
```

**Thêm contract BTC cho US-06…11:**

Khi US-06…11 cần thêm DTO mới (membership, list registrations, check-in, undo, summary, export), **owner tích hợp** phải:
1. Tạo file contract mới hoặc thêm vào contract hiện có
2. Ghi quyết định trong decision log (ID, ngày, ai quyết định, file bị ảnh hưởng)
3. Cập nhật CORE-T02 này với contract mới đã khóa
4. Thông báo lanes khác trước khi họ đổi signature liên quan

## Domain rules và state machine — đã khóa

**Registration state:** `registered | checked | cancelled`

**Chuyển trạng thái hợp lệ:**
- `create` → `registered` (version=1, checkedAt=null)
- `cancel` (owner, registered, version match) → `cancelled` (version+1, checkedAt=null)
- `check-in` (BTC, registered, version match) → `checked` (version+1, checkedAt=UTC)
- `undo` (BTC quyền undo, checked, version match, reason 1–300) → `registered` (version+1, checkedAt=null, giữ audit)

**Không được:**
- `cancelled` → `registered` hoặc `checked`
- `checked` → `cancelled`
- Cộng lặp check-in
- Hủy hộ không có quyền
- Tăng version khi validation fail

**BR-10 (toàn vẹn transaction):**
- Cùng giao dịch: UPDATE registration + INSERT audit + INSERT/reuse receipt
- Replay (cùng scope/key/fingerprint) trả kết quả cũ, không ghi lại audit
- Khác payload → STATE_CONFLICT
- Lỗi audit hoặc receipt → ROLLBACK cả registration

**Validation tên/email:**
- Tên: trim + gộp khoảng trắng, 2–80 Unicode code points, không NUL
- Email: trim + lowercase, ≤254 ký tự, kiểm định dạng dot-atom; giữ Unicode, `+tag`, không giả định alias

## Module boundaries và ownership

**Quy tắc không được vi phạm:**

| File/module | Sở hữu | Không được làm |
| --- | --- | --- |
| `src/contracts/*.ts` | Owner tích hợp | Lane U/D/Q tự đổi DTO/error; phải thống nhất |
| `src/domain/*.ts` | Lane D hoặc owner I | Transport/UI gọi trực tiếp DB; thêm framework vào domain |
| `src/application/*.ts` | Lane D hoặc owner I | Use case có logic nghiệp vụ trùng domain |
| `src/infrastructure/*.ts` | Lane D hoặc owner I | Query/transaction sai chuẩn; tin principal từ client |
| `app/api/*/route.ts` | Lane I (owner tích hợp) | Tự định nghĩa state/quyền; ghi DB trực tiếp |
| `src/ui/*.tsx` | Lane U | Đổi contract chung; truy cập DB; tin fixture như server |
| `app/(pages)/*.tsx` | Lane I | Logic nghiệp vụ trong page; không dùng use case |
| `db/migrations/*.sql` | Owner I ghi số/nội dung | Hai lane cùng tạo migration 005; sửa migration đã merge |
| `tests/unit/*.test.ts` | Lane sở hữu module | Test implementation details; bỏ qua boundary check |
| `tests/integration/*.test.ts` | Lane D/Q | Dùng fixture thay DB thật; skip unique/concurrency |
| `tests/e2e/*.spec.ts` | Lane Q | Kiểm trong RAM; không verify server state |
| `package.json`, manifest | Owner I | Lane khác thêm dependency |
| `docs/05-execution/*.md` | Owner I hoặc người được giao | Hai người cùng sửa task/decision mà không sync |

**Chiều gọi hợp lệ:**
- Transport (app/api) → Application use case → Domain rules & Repository port
- Infrastructure implements Repository port
- UI → Server action/route → Application
- Tests → tầng tương ứng

**Cấm:**
- UI → Domain/Infrastructure trực tiếp
- Domain → Infrastructure implementation
- Transport → DB query trực tiếp

## Quyền hiện có và cần bổ sung

**Quyền đã có (US-02…05):**
- Chưa đăng nhập: GetEvent, CreateRegistration, ExchangeOwnerAccess (rate-limit)
- Owner session (cookie `force_owner`): GetOwnRegistration, CancelRegistration đúng hồ sơ
- Logout thu hồi phiên hiện tại

**Quyền BTC cần thêm (US-06…11):**

US-06 cần chốt:
- Auth adapter/provider là gì (OAuth, password, demo?)
- EventMembership table/migration
- Principal BTC từ adapter → tập quyền (`read`, `check_in`, `undo_check_in`, `report`, `export`)
- Guards kiểm phiên/event scope trước mọi query/command BTC

**OQ-02/07 chặn US-06 implementation.** Owner US-06 cần:
1. Ghi quyết định auth provider/adapter/migration
2. Khóa contract Membership/Principal
3. Tạo migration ≥005 (nếu 005 chưa dùng)
4. Cập nhật CORE-T02 này
5. Mới được chia lane US-07…11

## Phân tách lane đề xuất

**Lane chỉ được mở sau T-02 xong và owner I ghi nhận.**

| Lane | Owner đề nghị | Phạm vi file (ví dụ US-05/06) | Tiêu chí pass trước tích hợp |
| --- | --- | --- | --- |
| **I — Integration** | qa5011 (đề nghị) | `app/**`, `src/contracts/**`, `package.json`, `db/migrations/`, `docs/05-execution/tasks-checklist.md`, `docs/05-execution/decision-log.md` | Chốt contract, ghép UI/domain/DB, lệnh thật, cập nhật tài liệu chung |
| **U — UI** | (chưa giao) | `src/ui/**`, `app/(pages)/**` phần JSX/component; không `app/api/` | Component/state theo contract fixture, keyboard/360px/zoom200%, không tự đổi DTO |
| **D — Domain/Data** | (chưa giao) | `src/domain/**`, `src/application/**`, `src/infrastructure/**`, migration được giao | Rule/transaction/receipt đạt integration test, không tự đổi contract chung |
| **Q — QA/e2e** | (chưa giao) | `tests/api/**` (chưa có), `tests/e2e/**` | Luồng quyền/lỗi/concurrency dựa contract đã khóa, không fixture-only |

**Quy tắc phối hợp:**

1. Owner I ghi số migration tiếp theo trong CORE-T02 trước khi lane D bắt đầu
2. Lane D tạo migration theo số đã ghi, không tự chọn số
3. Thay contract chung: lane dừng → owner I đổi → thông báo lanes → lanes tiếp tục
4. PR nhỏ theo story dependency, không gộp US-05/06/07 cùng lúc
5. Lane U/D/Q không push trực tiếp `app/`, contracts, manifest
6. Conflict `tasks-checklist.md` hoặc `decision-log.md`: owner I giải quyết

## Fixture và dữ liệu test

**DB dev:** `force_dev` cổng 55432, volume bền vững
**DB test:** `force_test` cổng 55433, tmpfs

Guard đã có tại `tests/unit/db-setup.test.ts`: kiểm `TEST_DATABASE=true` và URL đều trỏ `_test`.

**Fixture seed:** `db/fixtures/event.sql` (một event giả mã `demo-event-2026`)

Khi US-06 cần thêm fixture BTC membership:
1. Tạo `db/fixtures/membership.sql`
2. Cập nhật `scripts/seed.mjs` include fixture mới
3. `npm run db:seed` và `npm run db:test:setup` phải qua
4. Không commit credential/email thật vào fixture

## Checklist T-02 đã hoàn thành

- [x] Owner tích hợp được đề nghị: **qa5011** (chờ xác nhận nhận việc)
- [x] Dùng main sau PR #44 được merge
- [x] Chốt scope/spec dev US-05 (đã có, nhánh riêng) và US-06 (chờ OQ-02/07)
- [x] Khóa DTO/API/lỗi: `src/contracts/registration.ts`, `src/contracts/owner-access.ts`
- [x] Khóa state machine: registered/checked/cancelled, version, BR-10
- [x] Migration đã dùng: 001…004; tiếp theo ≥005
- [x] Ghi owner/phạm vi file mỗi lane: bảng trên
- [x] Quy tắc nhánh riêng, PR nhỏ, DB test riêng
- [x] Chỉ đưa story vào Doing khi owner nhận và spec/dependency sẵn sàng

## Điều kiện đánh dấu T-02 Done

T-02 được đánh dấu Done khi:

1. ✅ Tài liệu này được tạo và review
2. ⏳ Owner tích hợp xác nhận nhận việc bằng comment hoặc commit
3. ⏳ US-01…04 được merge vào main
4. ⏳ Người dùng xác nhận main mới là base cho các story tiếp
5. ✅ Các lane được thông báo không được đổi contract tự ý
6. ⏳ Migration 005 được reserve cho US-06 hoặc story đầu tiên cần schema mới

**Người cập nhật:** Agent thực hiện issue #56 checklist T-02  
**Ngày:** 04/12/2026 (thực tế máy phiên làm việc)  
**Tham chiếu:**
- [tasks-checklist.md](tasks-checklist.md) — T-02
- [module-boundaries.md](../02-architecture/module-boundaries.md)
- [data-and-api-contracts.md](../02-architecture/data-and-api-contracts.md)
- Issue #56: https://github.com/doanvanchi3n/Force/issues/56

