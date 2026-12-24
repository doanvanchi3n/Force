import type { BtcRegistrationStatus } from "../contracts/btc-access";
import { encodeTicketQrPayload } from "../domain/qr";
import { renderQrPng, renderTicketPdf } from "../domain/ticket-artifacts";
import type { MailAttachment } from "../infrastructure/mailer";
import { buildStyledMail } from "./platform";

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function formatEventWindow(startsAt: string, endsAt: string, timezone = "Asia/Ho_Chi_Minh") {
  const s = new Date(startsAt);
  const e = new Date(endsAt);
  if (Number.isNaN(s.getTime())) return startsAt;
  const dateFmt = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: timezone,
  });
  const timeFmt = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  });
  const sameDay = dateFmt.format(s) === dateFmt.format(e);
  return `${dateFmt.format(s)} · ${timeFmt.format(s)}–${sameDay ? timeFmt.format(e) : `${timeFmt.format(e)} ${dateFmt.format(e)}`}`;
}

export function isTicketValidStatus(status: BtcRegistrationStatus | string): boolean {
  return status === "registered" || status === "checked";
}

export type TicketEmailParams = {
  eventCode: string;
  eventName: string;
  organizerName: string;
  attendeeName: string;
  teamName?: string | null;
  displayCode: string;
  status: "registered" | "checked";
  startsAt: string;
  endsAt: string;
  timezone?: string;
  location: string;
  address?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  appUrl?: string;
};

export function buildTicketEmail(params: TicketEmailParams): {
  subject: string;
  html: string;
  text: string;
  attachments: MailAttachment[];
} {
  const organizer = params.organizerName || "Ban tổ chức Force";
  const whenText = formatEventWindow(params.startsAt, params.endsAt, params.timezone);
  const statusLabel = params.status === "checked" ? "Đã check-in tham dự" : "Hợp lệ — Sẵn sàng check-in";
  const baseUrl = (params.appUrl || process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
  const meUrl = `${baseUrl}/me`;
  const eventUrl = `${baseUrl}/events/${encodeURIComponent(params.eventCode)}`;
  const qrPayload = encodeTicketQrPayload(params.eventCode, params.displayCode);

  const contactParts = [params.contactName, params.contactEmail, params.contactPhone]
    .map((x) => x?.trim() ?? "")
    .filter(Boolean);
  const contactLine = contactParts.join(" · ");

  // Sinh ảnh PNG QR (inline CID tương thích Gmail/Outlook) & tệp PDF vé điện tử (vector QR)
  const qrPng = renderQrPng(qrPayload, 7, 4);
  const ticketPdf = renderTicketPdf({
    eventCode: params.eventCode,
    eventName: params.eventName,
    organizerName: organizer,
    attendeeName: params.attendeeName,
    teamName: params.teamName,
    displayCode: params.displayCode,
    statusLabel: params.status === "checked" ? "Da check-in" : "Hop le - San sang check-in",
    whenText,
    location: params.location,
    address: params.address,
    contactLine,
  });

  const attachments: MailAttachment[] = [
    {
      filename: "ticket-qr.png",
      contentBase64: qrPng.toString("base64"),
      contentType: "image/png",
      contentId: "ticket-qr",
    },
    {
      filename: `Ve-su-kien-${params.displayCode.replace(/[^a-zA-Z0-9_-]/g, "")}.pdf`,
      contentBase64: ticketPdf.toString("base64"),
      contentType: "application/pdf",
    },
  ];

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Vé điện tử: ${escapeHtml(params.eventName)}</title>
</head>
<body style="margin:0;padding:0;background:#F4F2EC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17151F">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F4F2EC;padding:24px 12px">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background:#FFFFFF;border:1px solid #E6E2DA;border-radius:18px;overflow:hidden">
          <tr>
            <td style="background:#2A25D0;padding:24px 28px;border-bottom:4px solid #FF6B35">
              <p style="margin:0 0 6px;font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:#FFD54F">FORCE · XÁC NHẬN ĐĂNG KÝ THÀNH CÔNG</p>
              <h1 style="margin:0;font-size:22px;line-height:1.3;color:#FFFFFF">${escapeHtml(params.eventName)}</h1>
              <p style="margin:6px 0 0;font-size:13px;color:#E0DFFF">Đơn vị tổ chức: ${escapeHtml(organizer)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px">
              <p style="margin:0 0 14px;font-size:15px;line-height:1.5">Chào <strong>${escapeHtml(params.attendeeName)}</strong>, đăng ký của bạn đã được xác nhận hợp lệ. Dưới đây là <strong>vé điện tử và mã QR cá nhân</strong> dùng để check-in tại sự kiện.</p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#FAF9F6;border:1.5px solid #E6E2DA;border-radius:14px;margin:14px 0">
                <tr>
                  <td align="center" style="padding:20px 18px 10px">
                    <p style="margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#6B6875">MÃ VÉ ĐIỆN TỬ DUY NHẤT</p>
                    <div style="display:inline-block;background:#ECEBFF;color:#2A25D0;border-radius:10px;padding:8px 18px;font-size:24px;font-weight:800;letter-spacing:3px">${escapeHtml(params.displayCode)}</div>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:8px 18px 16px">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background:#FFFFFF;border:1px solid #DFDBD0;border-radius:12px;padding:10px">
                      <tr>
                        <td align="center">
                          <img src="cid:ticket-qr" width="196" height="196" alt="Mã QR vé ${escapeHtml(params.displayCode)}" style="display:block;width:196px;height:196px;border:0" />
                        </td>
                      </tr>
                    </table>
                    <p style="margin:8px 0 0;font-size:12px;color:#6B6875">Đưa mã QR này cho Ban tổ chức quét tại bàn check-in</p>
                  </td>
                </tr>
                <tr>
                  <td style="border-top:1px dashed #D8D3C8;padding:16px 20px">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size:14px;line-height:1.55">
                      <tr>
                        <td width="130" style="padding:3px 0;color:#6B6875;vertical-align:top">Người tham gia</td>
                        <td style="padding:3px 0;font-weight:700;color:#17151F">${escapeHtml(params.attendeeName)}</td>
                      </tr>
                      ${params.teamName ? `<tr><td style="padding:3px 0;color:#6B6875;vertical-align:top">Đội thi</td><td style="padding:3px 0;font-weight:700;color:#17151F">${escapeHtml(params.teamName)}</td></tr>` : ""}
                      <tr>
                        <td style="padding:3px 0;color:#6B6875;vertical-align:top">Thời gian</td>
                        <td style="padding:3px 0;font-weight:700;color:#17151F">${escapeHtml(whenText)}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;color:#6B6875;vertical-align:top">Địa điểm</td>
                        <td style="padding:3px 0;font-weight:700;color:#17151F">${escapeHtml(params.location)}${params.address ? `<br /><span style="font-weight:400;color:#524F5E;font-size:13px">${escapeHtml(params.address)}</span>` : ""}</td>
                      </tr>
                      <tr>
                        <td style="padding:3px 0;color:#6B6875;vertical-align:top">Trạng thái vé</td>
                        <td style="padding:3px 0;font-weight:700;color:#0F7A54">${escapeHtml(statusLabel)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#F3F4FF;border:1px solid #CFD2FA;border-radius:12px;margin:16px 0">
                <tr>
                  <td style="padding:14px 18px">
                    <p style="margin:0 0 8px;font-size:13px;font-weight:800;color:#2A25D0;text-transform:uppercase;letter-spacing:0.05em">Hướng dẫn sử dụng vé &amp; check-in</p>
                    <ol style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#2E2C39">
                      <li>Có mặt trước giờ bắt đầu 15 phút và mở email này hoặc tệp PDF đính kèm.</li>
                      <li>Xuất trình mã QR (hoặc đọc mã vé <strong>${escapeHtml(params.displayCode)}</strong>) để Ban tổ chức xác thực.</li>
                      <li>Mỗi vé có mã định danh duy nhất và <strong>chỉ check-in được một lần</strong>. Vui lòng không chia sẻ ảnh mã QR cho người khác.</li>
                    </ol>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 8px">
                <tr>
                  <td style="border-radius:999px;background:#2A25D0">
                    <a href="${escapeHtml(meUrl)}" style="display:inline-block;padding:11px 22px;font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none">Mở Vé &amp; Tài liệu của tôi</a>
                  </td>
                  <td width="10"></td>
                  <td style="border-radius:999px;border:1px solid #D6D1C6;background:#FFFFFF">
                    <a href="${escapeHtml(eventUrl)}" style="display:inline-block;padding:10px 18px;font-size:14px;font-weight:700;color:#17151F;text-decoration:none">Xem trang sự kiện</a>
                  </td>
                </tr>
              </table>

              ${contactLine ? `<p style="margin:16px 0 0;font-size:13px;color:#524F5E"><strong>Liên hệ Ban tổ chức:</strong> ${escapeHtml(contactLine)}</p>` : ""}
              <p style="margin:10px 0 0;font-size:12px;color:#7B7886">Tệp <strong>PDF vé điện tử</strong> đã được đính kèm cùng email này để bạn lưu ngoại tuyến hoặc in khi cần.</p>
            </td>
          </tr>
          <tr>
            <td style="background:#17151F;padding:14px 28px;color:#B8B5C2;font-size:12px">
              © 2026 Force · Nền tảng quản lý sự kiện câu lạc bộ sinh viên. Email được gửi tự động sau khi đăng ký hợp lệ.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `XÁC NHẬN ĐĂNG KÝ THÀNH CÔNG — ${params.eventName}`,
    `Đơn vị tổ chức: ${organizer}`,
    `Người tham gia: ${params.attendeeName}`,
    ...(params.teamName ? [`Đội thi: ${params.teamName}`] : []),
    `Mã vé duy nhất: ${params.displayCode}`,
    `Mã nội dung QR: ${qrPayload}`,
    `Thời gian: ${whenText}`,
    `Địa điểm: ${params.location}${params.address ? ` (${params.address})` : ""}`,
    `Trạng thái vé: ${statusLabel}`,
    "",
    "Hướng dẫn check-in:",
    "1. Mang theo email này hoặc tệp PDF vé đính kèm.",
    `2. Xuất trình mã QR hoặc đọc mã vé ${params.displayCode} tại bàn đón tiếp.`,
    "3. Mỗi vé chỉ sử dụng check-in một lần duy nhất.",
    ...(contactLine ? [`Liên hệ Ban tổ chức: ${contactLine}`] : []),
    `Xem vé & tài liệu tại: ${meUrl}`,
  ].join("\n");

  return {
    subject: `[${organizer}] Vé điện tử: ${params.eventName} (${params.displayCode})`,
    html,
    text,
    attachments,
  };
}

export function buildPendingReceiptEmail(params: {
  eventName: string;
  organizerName: string;
  attendeeName: string;
  displayCode: string;
  status: "pending_approval" | "waitlisted";
  waitlistPosition?: number | null;
  location: string;
  startsAt: string;
  endsAt: string;
  timezone?: string;
}) {
  const organizer = params.organizerName || "Ban tổ chức Force";
  const whenText = formatEventWindow(params.startsAt, params.endsAt, params.timezone);
  const statusText =
    params.status === "pending_approval"
      ? "Đang chờ Ban tổ chức phê duyệt"
      : `Đang ở hàng chờ${params.waitlistPosition ? ` (#${params.waitlistPosition})` : ""}`;

  const html = `
    <p style="margin:0 0 12px"><strong>${escapeHtml(organizer)}</strong> đã tiếp nhận hồ sơ đăng ký sự kiện <strong>${escapeHtml(params.eventName)}</strong>.</p>
    <div style="border:1.5px solid #F5CE75;border-radius:14px;padding:16px;background:#FFF8E6;margin:12px 0">
      <p style="margin:0 0 6px;font-size:14px"><strong>Mã hồ sơ:</strong> ${escapeHtml(params.displayCode)}</p>
      <p style="margin:0 0 6px;font-size:14px"><strong>Trạng thái:</strong> ${escapeHtml(statusText)}</p>
      <p style="margin:0 0 6px;font-size:14px"><strong>Thời gian:</strong> ${escapeHtml(whenText)}</p>
      <p style="margin:0;font-size:14px"><strong>Địa điểm:</strong> ${escapeHtml(params.location)}</p>
    </div>
    <p style="margin:0;font-size:14px;color:#6B6875">Vé điện tử và mã QR hợp lệ sẽ được cấp và gửi qua email ngay sau khi Ban tổ chức phê duyệt hoặc khi có chỗ trống từ hàng chờ.</p>
  `;

  const text = `Đơn vị tổ chức: ${organizer}\nSự kiện: ${params.eventName}\nMã hồ sơ: ${params.displayCode}\nTrạng thái: ${statusText}\nVé điện tử & QR sẽ được cấp sau khi được phê duyệt hoặc có chỗ trống.`;
  const styled = buildStyledMail(`Đã tiếp nhận đăng ký: ${params.eventName}`, `Chào ${params.attendeeName},`, html, text);
  return {
    subject: `[${organizer}] Đã tiếp nhận đăng ký ${params.eventName} (${params.displayCode})`,
    ...styled,
  };
}

export function buildEventUpdatedEmail(params: {
  eventCode: string;
  eventName: string;
  organizerName: string;
  displayCode: string;
  startsAt: string;
  endsAt: string;
  timezone?: string;
  location: string;
  appUrl?: string;
}) {
  const organizer = params.organizerName || "Ban tổ chức Force";
  const whenText = formatEventWindow(params.startsAt, params.endsAt, params.timezone);
  const baseUrl = (params.appUrl || process.env.NEXT_PUBLIC_APP_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
  const meUrl = `${baseUrl}/me`;
  const html = `
    <p style="margin:0 0 12px"><strong>${escapeHtml(organizer)}</strong> vừa cập nhật lịch hoặc địa điểm sự kiện <strong>${escapeHtml(params.eventName)}</strong>. Thông tin trên vé <strong>${escapeHtml(params.displayCode)}</strong> của bạn đã được đồng bộ tự động:</p>
    <div style="border:1.5px solid #C7C9F6;border-radius:14px;padding:16px;background:#EEF0FF;margin:12px 0">
      <p style="margin:0 0 6px;font-size:14px"><strong>Thời gian mới:</strong> ${escapeHtml(whenText)}</p>
      <p style="margin:0;font-size:14px"><strong>Địa điểm mới:</strong> ${escapeHtml(params.location)}</p>
    </div>
    <p style="margin:0;font-size:14px;color:#4C4957">Xem vé cập nhật tại <a href="${escapeHtml(meUrl)}" style="color:#2A25D0;font-weight:700">Sự kiện của tôi</a>.</p>
  `;
  const text = `Sự kiện ${params.eventName} (${params.displayCode}) đã cập nhật.\nThời gian mới: ${whenText}\nĐịa điểm mới: ${params.location}\nXem vé tại: ${meUrl}`;
  const styled = buildStyledMail(`Cập nhật thông tin sự kiện: ${params.eventName}`, "Chào bạn,", html, text);
  return {
    subject: `[${organizer}] Cập nhật thời gian/địa điểm: ${params.eventName}`,
    ...styled,
  };
}

const RESEND_COOLDOWN_MS = 60_000;
const resendTimestamps = new Map<string, number>();

export function checkResendTicketCooldown(key: string, nowMs = Date.now(), cooldownMs = RESEND_COOLDOWN_MS): number {
  const last = resendTimestamps.get(key);
  if (last && nowMs - last < cooldownMs) {
    return Math.max(1, Math.ceil((cooldownMs - (nowMs - last)) / 1000));
  }
  resendTimestamps.set(key, nowMs);
  return 0;
}

export function clearResendTicketCooldown(key: string) {
  resendTimestamps.delete(key);
}
