---
title: Force — Hệ thống thiết kế
status: active
approval: direction-selected-details-pending
updated: 2026-12-01
tags: [force, ux]
---

# Hệ thống thiết kế

Người dùng chọn **Campus Friendly + Bento Grid, Blue/Orange/White** ngày 18/11, cùng Markdown và HTML bấm thử. Token/kích thước/chi tiết dưới đây kế thừa V1, vẫn chờ xem xét; không là nhận diện chính thức VSC. [[docs/03-ui-ux/screen-specs|Screen specs]] sở hữu hành vi và sai khác prototype. Đây là nguồn hình thức đang dùng thay `DESIGN.md` cũ; không chọn lại style từ thư viện.

Ngày 22–23/12/2026, D-16/D-17/D-18 mở rộng hoàn chỉnh ngôn ngữ poster và dashboard sáng của `/mock` sang sản phẩm chính: nền kem `#F3F1EC`, xanh `#3B36F4`, cam `#FF6B35`, vàng `#FFC83D`, chữ Anton cho tiêu đề và Be Vietnam Pro cho nội dung; trang khám phá `/`, trang CLB `/clubs`, thẻ vé răng cưa, mã QR SVG thực và dashboard BTC sidebar sáng với 7 tab hoạt động đầy đủ. Không nhập store RAM hay OTP giả của `/mock`.

## Token

| Token màu | Giá trị | Cách dùng |
| --- | --- | --- |
| primary / primary-hover / on-primary | `#245CE7` / `#1743B5` / `#FFFFFF` | CTA xanh, hover đậm, chữ trắng; link có dấu hiệu tương tác |
| ink / muted | `#182B3A` / `#546474` | Chữ chính/phụ, chữ phụ vẫn đọc được |
| surface / background / border | `#FFFFFF` / `#F5F8FF` / `#D7DFE7` | Mặt/nền/đường chia; border nhạt chỉ trang trí |
| control-border / focus | `#7C8B9B` / `#1743B5` | Viền input/focus trên nền sáng |
| accent / accent-strong / on-accent | `#FFF0E2` / `#F97316` / `#182B3A` | Bento ấm/hình học; không chữ trắng trên cam đậm |
| info-soft | `#EDF2FF` | Hướng dẫn, chữ primary-hover |
| success / success-soft | `#176446` / `#E9F5EE` | Đã tham dự/kết quả ghi thành công, luôn có chữ |
| warning / warning-soft | `#805600` / `#FFF3D5` | Cần xử lý/mất mạng |
| danger / danger-soft | `#B42335` / `#FDECEF` | Lỗi/hủy có xác nhận, có nhãn cụ thể |

Đã đăng ký dùng ink/background, không màu success để tránh nhầm đã tham dự. Cam không mang nghĩa tham dự; success green là màu ngữ nghĩa, không màu brand. Focus nền ink: DemoToolbar dùng accent-strong, sidebar dùng accent.

| Nhóm | Giá trị V1 |
| --- | --- |
| Font | `"Segoe UI", Arial, sans-serif`; font hệ thống, không tải font ngoài |
| body | 16px, weight400, line-height1.6 |
| label | 14px, weight600, line-height1.4 |
| title | 32px, weight700, line-height1.2 |
| display | 48px, weight700, line-height1.1; khung nhỏ chuyển title |
| data | 16px, weight600, line-height1.6, `tabular-nums` |
| spacing.1…8 | 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64px |
| rounded.sm/md/lg/full | 6 / 12 / 20 / 9999px |
| gutter-mobile/desktop | 20 / 32px |
| content-max / sidebar-width | 1200 / 224px |
| breakpoint-stack/sidebar | 720 / 960px |
| control-min | 44px cho nút/input; mục tiêu dự án |

Giữ dấu tiếng Việt, viết hoa theo câu, wrap mã/email dài; không cắt trạng thái/nhãn cần quyết định hoặc thu nhỏ body để nhét nội dung. Không thay tiêu đề cột bằng icon mơ hồ.

## Layout và độ nổi

- S01: bento desktop hai cột, trái rộng có hình chữ/hình học và giới thiệu, phải lịch/địa điểm/CTA/agenda; không sticky che nội dung. S02–S04 một cột hẹp, giữ tên sự kiện.
- BTC S05–S07: trên 960px sidebar224, header sự kiện và StatCard bento phía trên bảng; dưới ngưỡng chuyển điều hướng lên đầu có nhãn. S06 hai phần tìm/chọn khi đủ chỗ, dưới 720 xếp dọc tìm trước/xác nhận sau.
- Dưới720: bento một cột theo thứ tự tác vụ, ParticipantList xếp dọc có nhãn, toolbar wrap, nút trong viewport. Nội dung tối đa1200, gutter20/32. Không tràn ở360px/zoom200%.
- Mặt trắng, nền sáng, đường chia và khoảng trống tạo phân cấp; không cần bóng để nhận biết hàng bấm. Dialog có backdrop làm dịu nền. Không glass/gradient, hover đổi kích thước, motion trang trí, dark mode mặc định hoặc logo VSC giả.

## 15 component dùng chung

| Component | Giải phẫu/hình thức | Quy tắc cần giữ |
| --- | --- | --- |
| AppShell | Header/breadcrumb/main, sidebar BTC | Điều hướng hiện tại có nhãn và dấu nhấn; đổi route focus h1 |
| EventPanel | Tên/lịch/địa điểm/nội dung, poster chữ/hình học, bento trắng/cam, radius lg | Đọc theo tác vụ; panel không là link mơ hồ; không bịa “sắp hết chỗ” |
| Button | Động từ; primary xanh, secondary viền, destructive danger; radius sm, cao44 | Native button cho action/link cho điều hướng; default/hover/focus/disabled; lý do chặn gần nút |
| FormField | Label/input/helper/error; surface, control-border, radius sm, cao44 | Liên kết label/helper/error, giữ giá trị, không dùng placeholder thay label |
| ErrorSummary | Tiêu đề và link trường lỗi, danger-soft/danger, radius md | Sau submit lỗi; focus summary, không che/xóa form |
| StatusBadge | Nhãn ba trạng thái bằng chữ, radius full, label14 | registered trung tính, checked success, cancelled danger; badge không đổi state |
| Notice | Tiêu đề ngắn + cách xử lý; info/warning/danger/success theo token, radius md | Lỗi mạng/quyền/trùng khác nội dung; không chỉ icon/toast; live region thích hợp |
| FilterBar | Search + lọc trạng thái, gap12, surface, wrap | Giữ truy vấn/ngữ cảnh; số kết quả gần bộ lọc; có bỏ lọc |
| ParticipantList | Desktop cột tên/email/mã/trạng thái/action; mobile xếp dọc; border, radius md | Chọn khác check-in; người chọn rõ danh tính; empty không hàng giả |
| StatCard | Số data + tên chỉ số, surface hoặc accent, radius md; bento trên bảng | Hiện 0 có nhãn; số từ dữ liệu, không cộng click |
| ConfirmationDialog | Tiêu đề/hậu quả/lý do khi undo/hai action; surface, radius lg, padding24 | Một dialog, focus an toàn/trường lý do, trap focus/Escape/trả focus |
| StatusTimeline | Các mốc có nhãn, ink, gap16 | Chỉ mốc thật, phân biệt đăng ký/tham dự; không tự thêm email/chứng nhận |
| EmptyState | Giải thích + hành động phục hồi, muted, padding32 | Phân biệt không dữ liệu/không khớp lọc; sai mã dùng lỗi form |
| ReportTable | Header rõ; số tabular, border; tỷ lệ có nhãn/mẫu số, preview CSV | Nêu số bản ghi/phạm vi gồm đã hủy; preview/tệp cùng dữ liệu |
| DemoToolbar | Ink/trắng, gap12; nhãn BẢN THỬ, dữ liệu giả | Chỉ fixture: vai trò/mạng/quyền/rỗng/reset/hướng dẫn; không là auth/xóa dữ liệu sản phẩm |

## Chất lượng thị giác và tiếp cận

Mục tiêu chữ thường ≥4,5:1; chữ lớn/dấu hiệu điều khiển ≥3:1. Kiểm tra khi render: ink/muted trên surface/background; trắng trên primary/hover; ink trên accent/strong; semantic trên nền soft; control-border/focus trên nền sáng; accent/strong trên ink. Đây là mục tiêu, chưa chứng nhận tuân thủ toàn bộ.

Heading/landmark/label và header bảng đúng vai trò; focus nhìn thấy; thao tác không phụ thuộc hover/swipe/drag; live region không đọc lại bảng. Lỗi có `aria-invalid`/`aria-describedby`; dialog có tên/mô tả, nền không tương tác, Escape/trả focus. Thử bàn phím, wrap mã/email,360px,zoom200%, reduced motion theo từng surface. Không tạo loading giả cho fixture nạp ngay; core mạng thật cần state tại screen specs.

Tham khảo trực quan: [[docs/03-ui-ux/prototypes/index.html|Bản tương tác]], [[docs/03-ui-ux/prototypes/components.html|S08]], [[docs/03-ui-ux/prototypes/key-event.html|S01 tĩnh]], [[docs/03-ui-ux/prototypes/key-attendees.html|S05 tĩnh]], [[docs/03-ui-ux/prototypes/key-check-in.html|S06 tĩnh]]. Các HTML chưa khớp toàn bộ core; DX-01…08 ở screen specs vẫn còn mở.
