---
title: Force — Checklist triển khai
status: active
namespace: force-core-2026-11-27
updated: 2026-12-04
tags: [force, tasks]
---

# Checklist theo story

US-01/02 đã hiện thực, kiểm chứng và qua review kỹ thuật core dev theo D-07; chờ người dùng xem bản bàn giao/merge, checkbox story giữ trống đến khi hoàn tất quy trình này. US-03/04 đã được chọn core dev theo D-08, đang kiểm chứng và chờ review; US-05 đã có trên nhánh riêng (04/12), chờ review chéo và merge; US-06 trở đi còn backlog đề xuất; chưa có sprint/deadline nhóm cam kết. AC/BR không chép lại: đọc [[docs/01-product/acceptance-criteria|Acceptance criteria]], [[docs/01-product/evidence-and-traceability|Traceability]], [[docs/05-execution/decision-log|OQ]] và surface tương ứng.

## Trước khởi công

- [x] **T-00 — Khóa lát cắt US-01/02:** core dev dữ liệu giả, BR/AD và giới hạn OQ theo quyết định trực tiếp D-05/07; chưa pilot.
- [x] **T-01 — Bootstrap US-01/02:** manifest/lockfile/Compose và lệnh setup/kiểm tra thật trong README; hai migration Event rồi Registration/audit/receipt. Auth BTC chờ US-06; không tạo schema story sau.
- [x] **T-02 — Khóa phần dùng chung trước chia lane (04/12/2026):** owner tích hợp đề nghị qa5011 (chờ xác nhận nhận việc); đã chốt DTO/lỗi/quyền dùng chung và file boundaries. Chi tiết tại [CORE-T02-locked-contracts-and-lanes.md](CORE-T02-locked-contracts-and-lanes.md). Pass còn chờ: owner tích hợp xác nhận nhận việc; US-01…04 merge vào main; người dùng xác nhận main mới là base; migration 005 được reserve cho story đầu tiên cần schema BTC. Pass đã đạt: contracts `src/contracts/*.ts` đã khóa; state machine và BR-10 đã ghi; migration 001–004 đã dùng, tiếp theo ≥005; boundary bảng lane I/U/D/Q đã ghi; quy tắc không tự đổi contract song song đã thành văn bản; fixture/DB test riêng đã có guard; US-06 scope rõ cần OQ-02/07 trước spec.

## E-01 — Đăng ký và theo dõi

- [ ] **US-01 — Xem sự kiện.** Dependency: không. Surface S01; BR-01; AD-1/6/8. OQ-02 trước bootstrap, OQ-04 trước nhận thật. Phạm vi: Event query/DTO, AppShell/EventPanel/CTA. Pass: AC-01.1…3, gồm đóng nhận server và360px/zoom200%; không catalogue/tạo event.
- [ ] **US-02 — Một đăng ký hợp lệ.** Dependency: US-01. S02; BR-01/02/03/10/11/14; AD-1/2/3/5/6/8. OQ-03/04/05. Phạm vi: Registration/create/receipt/audit/migration tối thiểu và form. Pass: AC-02.1…5, kiểm tra DB cạnh tranh/replay/timeout, không lộ hồ sơ cũ; DX-01/02/04/08 được xử lý cho scope.
- [ ] **US-03 — Kết quả và quyền riêng.** Dependency: US-02. S03; BR-04/05/11/14; AD-2/5/6. OQ-06. Đã triển khai dev theo D-08 và qua kiểm chứng độc lập/review kỹ thuật: receipt/status/mốc thật, handoff mã riêng qua reload, xác nhận đã lưu ngoài tab rồi mở phiên8 giờ. Chờ nhóm tiếp nhận/merge, chưa nghiệm thu client. Pass: AC-03.1…3, persist qua reload khi là core; không email/QR thật, không gọi mã tuần tự là secret.
- [ ] **US-04 — Tìm lại riêng.** Dependency: US-03. S04→03; BR-05/11/14; AD-4/5/6. OQ-06. Đã triển khai dev theo D-08 và qua kiểm chứng độc lập/review kỹ thuật: OwnerAccess exchange/session/query/logout và UI S04→S03; mất mã chưa cấp lại. Chờ nhóm tiếp nhận/merge, chưa nghiệm thu client. Pass: AC-04.1…3, sai quyền/dò tìm không lộ người; DX-03/04 không được kế thừa.
- [ ] **US-05 — Hủy đăng ký.** Dependency: US-04. S03/dialog; BR-05/06/10/11; AD-2/3/5. OQ-05. Phạm vi: owner cancel/audit/version và dialog. Đã triển khai core dev (TV04, 04/12/2026) trên nhánh `feat/us-05-cancel-dev`; migration 004; spec tại `_bmad-output/implementation-artifacts/spec-us-05-huy-dang-ky-core-dev.md`. Chờ review chéo, merge và owner tích hợp xác nhận theo CORE-T02. Pass: AC-05.1…3, đóng/Escape không mutation, race với check-in, không đôn chỗ/đăng ký lại; DX-02.

## E-02 — Đối chiếu tại cửa

- [ ] **US-06 — Quyền BTC.** Dependency: US-02. Bề mặt login/phiên chưa dựng; BR-09/14; AD-4/6/8. OQ-02/07. Phạm vi: auth adapter/membership/guards và UX quyền. Pass: AC-06.1…3 qua API trực tiếp, phiên hết hạn/sai event; toolbar không là auth.
- [ ] **US-07 — Tìm và lọc.** Dependency: US-06. S05/06; BR-09/11/14; AD-1/4/6. Phạm vi: list/search/filter và selected detail từ cùng Registration. Pass: AC-07.1…3, phân biệt empty/no match, giữ filter, chọn không check-in; DX-01/02/08 liên quan.
- [ ] **US-08 — Check-in một lần.** Dependency: US-07. S06; BR-07/09/10/11; AD-1/2/3/4/6. OQ-07/09 trước cửa thật. Phạm vi: CheckIn/version/receipt/audit và xác nhận. Pass: AC-08.1…4, hai request và hủy cạnh tranh chỉ một thắng, timeout đối soát; không camera/offline từ DX-06/08.
- [ ] **US-09 — Hoàn tác có dấu vết.** Dependency: US-08. S06/dialog; BR-08/09/10/11; AD-2/3/4. OQ-07. Phạm vi: UndoCheckIn/reason/audit, quyền riêng. Pass: AC-09.1…3, lý do 1–300, rollback khi audit lỗi, giữ lịch sử; DX-07/08.

## E-03 — Tổng hợp và báo cáo

- [ ] **US-10 — Đối chiếu số liệu.** Dependency: US-08, không cần09. S07; BR-09/10/12; AD-1/4/7. Phạm vi: summary snapshot/read, StatCard/ReportTable. Pass: AC-10.1…3, fixture 2/1/1→4/33%,0 mẫu số có nhãn; không waitlist/no-show từ DX-05.
- [ ] **US-11 — Đúng tệp đã preview.** Dependency: US-10. S07; BR-09/11/13/14; AD-4/6/7/8. OQ-08/10 trước dữ liệu thật. Phạm vi: PrepareExport/snapshot/serializer, preview/download. Pass: AC-11.1…3, UTF-8/bốn cột/gồm đã hủy/cùng snapshot/CSV an toàn/quyền export; DX-05/08.

## Lane có thể tách sau T-02

Đây là phân vùng **đề xuất** khi một story có nhiều người làm, không cho phép chạy mọi story cùng lúc. Chọn người nhận thực tế rồi mới bắt đầu; mỗi story vẫn cần owner tích hợp để nghiệm thu xuyên tầng.

**Trạng thái phân công (04/12/2026):** Owner tích hợp đề nghị **qa5011**, chờ xác nhận nhận việc. Các lane U/D/Q chưa có người nhận chính thức. Không bắt đầu lane trừ khi owner I đã xác nhận và T-02 Pass hoàn toàn. Chi tiết contract/file/migration đã khóa tại [CORE-T02-locked-contracts-and-lanes.md](CORE-T02-locked-contracts-and-lanes.md).

| Lane | Owner đề nghị | Phạm vi file dự kiến, không chồng lane khác | Tiêu chí pass trước tích hợp |
| --- | --- | --- | --- |
| I — Tích hợp/chung | qa5011 (đề nghị) | `app/**`, `src/contracts/**`, manifest/lockfile/config runtime; `db/migrations/`; cập nhật task/tài liệu chung | Chốt contract, ghép UI/use case, lệnh thật; là người duy nhất sửa dependency/routes/contracts chung và ghi số migration |
| U — UI | (chưa giao) | `src/ui/**`, `tests/ui/**` | Component/state theo contract/fixture đã khóa; keyboard/mobile/AC UI; không tự thêm backend/đổi DTO |
| D — Miền/dữ liệu | (chưa giao) | `src/domain/**`, `src/application/**`, `src/infrastructure/**`, migration đã được I giao số, `tests/domain/**`, `tests/integration/**` | Rule/state/quyền/transaction/receipt/audit đạt kiểm tra thật; không tự đổi contract chung; không tự chọn số migration |
| Q — Kiểm chứng luồng | (chưa giao) | `tests/api/**`, `tests/e2e/**` | Ca quyền/lỗi/đồng thời/luồng AC dựa contract đã khóa; fixture/harness chung chỉ đề nghị I thay |

`app/`, `src/`, `tests/unit/`, `tests/integration/` và `tests/e2e/` đã tồn tại cho US-01/02; `tests/ui/`, `tests/api/`, `tests/domain/` ở bảng chỉ là vị trí dự kiến khi thực sự cần. Lane U/D/Q không sửa `app/`, contracts, manifest hoặc cùng fixture chung. Thay shared contract phải dừng phần phụ thuộc, owner I ghi quyết định/cập nhật trước tiếp tục. Task checklist và decision log chỉ owner I cập nhật trong đợt, tránh xung đột trạng thái.

## Sau mỗi lát cắt

- [ ] Từng AC có evidence, lệnh thực tế và phần chưa đạt; kiểm [[docs/04-engineering-rules/security-and-dod|DoD]].
- [ ] Đồng bộ contract/UX/task/decision thay đổi; link check/diff check pass; không tạo thêm bộ spec/vault toàn dự án.
- [ ] Review/merge theo quy trình thật rồi mới đánh dấu Done; GitHub Board không tự được cập nhật từ tệp này.
