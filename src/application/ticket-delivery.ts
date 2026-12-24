import type { Mailer } from "../infrastructure/mailer";
import { buildTicketEmail, isTicketValidStatus } from "./tickets";

export type TicketDeliveryDb = {
  query(text: string, params?: unknown[]): Promise<unknown>;
};

export type DeliverTicketInput = {
  db: TicketDeliveryDb;
  mailer: Mailer;
  event: {
    publicCode: string;
    name: string;
    organizerName?: string;
    clubName?: string | null;
    startsAt: string;
    endsAt: string;
    timezone?: string;
    location: string;
    address?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
  };
  registration: {
    registrationId: string;
    displayCode: string;
    status: string;
    teamName?: string | null;
  };
  attendeeEmail: string;
  attendeeName: string;
};

export type DeliverTicketResult =
  | { sent: true; status: "sent"; messageId?: string }
  | { sent: false; status: "failed" | "skipped"; error: string };

/**
 * Gửi vé điện tử kèm QR PNG (inline CID) và PDF đính kèm, rồi ghi nhận trạng thái gửi vào DB.
 * Không bao giờ gửi vé cho đăng ký chưa hợp lệ và không ném exception làm mất bản ghi đăng ký.
 */
export async function deliverAndTrackTicketEmail(input: DeliverTicketInput): Promise<DeliverTicketResult> {
  const { db, mailer, event, registration, attendeeEmail, attendeeName } = input;
  if (!isTicketValidStatus(registration.status)) {
    return { sent: false, status: "skipped", error: "Đăng ký chưa được xác nhận hợp lệ để cấp vé." };
  }
  const to = attendeeEmail.trim().toLowerCase();
  if (!to) {
    return { sent: false, status: "skipped", error: "Thiếu địa chỉ email người nhận." };
  }

  const mail = buildTicketEmail({
    eventCode: event.publicCode,
    eventName: event.name,
    organizerName: event.clubName || event.organizerName || "Ban tổ chức Force",
    attendeeName: attendeeName || "bạn",
    teamName: registration.teamName ?? null,
    displayCode: registration.displayCode,
    status: registration.status === "checked" ? "checked" : "registered",
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    timezone: event.timezone,
    location: event.location,
    address: event.address,
    contactName: event.contactName,
    contactEmail: event.contactEmail,
    contactPhone: event.contactPhone,
  });

  try {
    const res = await mailer.send({
      to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      attachments: mail.attachments,
    });
    const messageId = (res?.messageId ?? "").slice(0, 120);
    await db
      .query(
        `UPDATE registrations SET
           ticket_email_status = 'sent',
           ticket_email_sent_at = now(),
           ticket_email_error = '',
           ticket_email_attempts = ticket_email_attempts + 1,
           ticket_email_provider_id = $2
         WHERE id = $1`,
        [registration.registrationId, messageId],
      )
      .catch(() => undefined);
    return { sent: true, status: "sent", ...(messageId ? { messageId } : {}) };
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : "Lỗi dịch vụ gửi email";
    const safeMsg = rawMsg.replace(/re_[A-Za-z0-9_]+/g, "[REDACTED]").slice(0, 500);
    await db
      .query(
        `UPDATE registrations SET
           ticket_email_status = 'failed',
           ticket_email_error = $2,
           ticket_email_attempts = ticket_email_attempts + 1
         WHERE id = $1`,
        [registration.registrationId, safeMsg],
      )
      .catch(() => undefined);
    return { sent: false, status: "failed", error: safeMsg };
  }
}
