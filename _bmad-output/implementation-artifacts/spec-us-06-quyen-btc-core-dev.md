---
title: "US-06 — Vào đúng không gian BTC được phân công (core dev)"
status: implemented-dev
owner: TV04 (kimngan1805)
issue: "doanvanchi3n/Force#50"
branch: feat/us-06-btc-access-dev
---

# Spec US-06 — Quyền BTC core dev

Bản làm việc BMAD. Nguồn chuẩn vẫn là `docs/`; phần được chọn đã hợp nhất vào
AC, Data/API, Screen specs và Decision log (D-09).

## Intent

- Người dùng (TV04) chọn hướng 1 ngày 04/12/2026: **mã truy cập BTC cấp sẵn +
  phiên server + membership theo sự kiện**, dữ liệu hư cấu, chỉ dùng cho core dev.
- Không tự xây hệ thống mật khẩu: không có đăng ký tài khoản, đặt/đổi/quên mật
  khẩu. Mã BTC là secret 256 bit do người vận hành dev cấp bằng script, giống
  cơ chế owner D-08. OQ-02 (auth BTC thật) và OQ-07 (vai trò cụ thể) vẫn mở;
  pilot phải thay adapter, không kế thừa mã dev.
- Đây là lớp quyền cho US-07…11: mọi route BTC dùng chung một guard server.
- Chốt luồng cùng TV04 (D-10): đăng nhập → danh sách sự kiện → bấm vào xem Tổng quan → sau này Danh sách/Check-in/Báo cáo. Hai vai trò: **quản trị BTC** (1–2 tài khoản) thấy mọi sự kiện với đủ quyền; **thành viên BTC** chỉ sự kiện được gán, giữ AC-06.3.

## Phạm vi

| Có | Không |
| --- | --- |
| Bảng principal BTC, membership theo event, phiên BTC 8 giờ | Provider/SSO, mật khẩu, cấp lại mã, quản trị membership qua UI |
| Script cấp mã dev in mã một lần | Danh sách người tham dự (US-07), check-in/undo (US-08/09), báo cáo/xuất (US-10/11) |
| API đăng nhập/đăng xuất, danh sách event được phân công, workspace event | Toolbar đổi vai trò |
| Guard `authorizeBtc(request, eventCode, permission)` | Phân quyền chi tiết theo OQ-07 |
| Màn `/btc/login`, `/btc`, `/btc/events/{eventCode}` | Pilot dữ liệu thật |

## Dữ liệu (migration `005_btc_access.sql`)

- `btc_principals`: id identity, display_name 2–80, role admin/member (mặc định member), access_secret_hash (SHA-256
  hex, unique), created_at, disabled_at.
- `event_memberships`: PK (principal_id, event_id), permissions `text[]` không rỗng,
  bắt buộc có `read`, chỉ gồm read/check_in/undo_check_in/report/export.
- `btc_sessions`: token_hash PK, principal_id, created_at, expires_at mặc định +8h,
  revoked_at.
- App role `force_app`: chỉ SELECT principal/membership; với phiên chỉ INSERT
  (token_hash, principal_id), UPDATE (revoked_at). Principal/membership chỉ tạo qua
  script admin `npm run db:btc:grant`.
- Số migration 005 để chừa 004 cho US-05 (nhánh `feat/us-05-cancel-dev`).

## API

| Route | Quyền | Kết quả |
| --- | --- | --- |
| `POST /api/btc/session` `{ accessCode }` | Origin+Host, giới hạn 30/phút | 200 `{ authenticated: true }` + cookie `force_btc`; 422 sai định dạng; 401 sai mã/principal bị khóa; 429 |
| `DELETE /api/btc/session` | Origin+Host | Thu hồi phiên hiện tại, xóa cookie; 200 `{ authenticated: false }` |
| `GET /api/btc/events` | Phiên hợp lệ | `{ principal: { displayName }, events: [...] }` chỉ event có membership |
| `GET /api/btc/events/{eventCode}` | Phiên + `read` | `{ principal, event }` gồm quyền được cấp |
| `GET /api/btc/events/{eventCode}/summary` | Phiên + `report` | `{ total, registered, checked, cancelled }` |

- Không cookie/cookie sai/phiên hết hạn/thu hồi/principal bị khóa → 401
  `NOT_AUTHENTICATED` trước mọi truy vấn dữ liệu sự kiện.
- Event không tồn tại và event không được phân công trả **cùng** 403 `FORBIDDEN`,
  không lộ event có tồn tại hay không; thiếu quyền cụ thể cũng 403.
- Cookie `force_btc`: token 256 bit, HttpOnly, SameSite=Strict, Path=/, Max-Age
  28800, Secure trên HTTPS. DB chỉ giữ SHA-256; token/mã không vào JSON/URL/log.
- Đăng nhập mới thu hồi phiên BTC trước đó trên trình duyệt trong cùng transaction.

## UX (lấp khoảng trống ghi tại screen-specs)

- `/btc/login`: một ô mã (password, autocomplete off), lỗi trường + summary có focus,
  trạng thái đang xác minh, chờ khi 429; thành công sang `/btc`.
- Khu BTC tách khỏi header/footer người tham dự; AppShell sidebar 224px (design system) gồm Sự kiện,
  tab Tổng quan/Danh sách/Check-in/Báo cáo của sự kiện đang mở (tab chưa có hiện mờ kèm mã story),
  thẻ tài khoản kèm vai trò và Đăng xuất. Đăng nhập toàn màn hai cột.
- Luồng: đã có phiên mở `/btc/login` → vào thẳng `/btc`; 401 → tự về `/btc/login?reason=expired`;
  đăng xuất → `/btc/login?reason=logged_out`.
- `/btc`: loading “Đang xác minh phiên…”; 401 → bỏ dữ liệu, notice + nút đăng nhập;
  rỗng → “chưa được phân công sự kiện”; lưới thẻ sự kiện + quyền.
- `/btc/events/{eventCode}` (Tổng quan): 401 như trên; 403 → “không có quyền với sự kiện này”,
  không hiện dữ liệu; thành công → 4 thẻ số liệu (cần `report`), bento danh sách chờ US-07,
  lịch/địa điểm, quyền của bạn.
- Khi principal đổi hoặc phiên mất, UI xóa dữ liệu đang hiện và **không** tự gửi lại
  thao tác; story mutation sau phải gắn khóa chờ với principal.

## Kiểm chứng

- Unit: parse mã, guard (401 không phiên, 403 sai event/thiếu quyền, thứ tự kiểm).
- Integration (DB `_test`): AC-06.1 chỉ trả event được phép; AC-06.2 không cookie,
  hết hạn, thu hồi, principal khóa; AC-06.3 đổi event A→B và event không tồn tại cùng
  403; Origin sai, rate limit, privilege `force_app`.
- E2E: đăng nhập → danh sách → workspace; đổi URL sang event khác bị chặn; đăng xuất
  rồi quay lại bị yêu cầu đăng nhập.
