import { describe, expect, it, vi } from "vitest";
import { deliverAndTrackTicketEmail } from "../../src/application/ticket-delivery";
import { buildTicketEmail, isTicketValidStatus } from "../../src/application/tickets";
import { encodeTicketQrPayload } from "../../src/domain/qr";
import { renderQrPng, renderTicketPdf } from "../../src/domain/ticket-artifacts";

const SAMPLE_EVENT = {
  publicCode: "force-dev",
  name: "Workshop: Tự tin thuyết trình",
  organizerName: "Câu lạc bộ Kỹ năng VKU",
  clubName: "Câu lạc bộ Kỹ năng VKU",
  startsAt: "2027-01-15T02:00:00Z",
  endsAt: "2027-01-15T04:30:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  location: "Phòng C2.01 · Cơ sở chính",
  address: "470 Trần Đại Nghĩa, Đà Nẵng",
  contactName: "Trần Lan Anh",
  contactEmail: "clb.kynang@force.local",
  contactPhone: "0900000002",
};

describe("QR PNG and ticket PDF artifacts", () => {
  it("renders a valid PNG buffer for a non-PII ticket payload", () => {
    const payload = encodeTicketQrPayload("force-dev", "FORCE-042");
    expect(payload).toBe("FORCE|force-dev|FORCE-042");
    expect(payload).not.toContain("@");

    const png = renderQrPng(payload, 6, 4);
    expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(png.toString("ascii", 12, 16)).toBe("IHDR");
    expect(png.byteLength).toBeGreaterThan(200);
  });

  it("renders a valid PDF ticket containing ticket code and vector QR rectangles", () => {
    const pdf = renderTicketPdf({
      eventCode: "force-dev",
      eventName: SAMPLE_EVENT.name,
      organizerName: SAMPLE_EVENT.organizerName,
      attendeeName: "Nguyễn Gia Bảo",
      teamName: "VKU-Nova",
      displayCode: "FORCE-042",
      statusLabel: "Hop le - San sang check-in",
      whenText: "15/01/2027 · 09:00–11:30",
      location: SAMPLE_EVENT.location,
      address: SAMPLE_EVENT.address,
      contactLine: "Trần Lan Anh · clb.kynang@force.local",
    });
    const ascii = pdf.toString("latin1");
    expect(ascii.startsWith("%PDF-1.4\n")).toBe(true);
    expect(ascii).toContain("FORCE-042");
    expect(ascii).toContain("FORCE|force-dev|FORCE-042");
    expect(ascii).toContain("re f");
    expect(ascii.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});

describe("ticket email composition", () => {
  it("includes inline CID QR image, event details, instructions, contact info, and PDF attachment", () => {
    const mail = buildTicketEmail({
      eventCode: SAMPLE_EVENT.publicCode,
      eventName: SAMPLE_EVENT.name,
      organizerName: SAMPLE_EVENT.organizerName,
      attendeeName: "Đoàn Văn Chiến",
      teamName: "VKU-Nova",
      displayCode: "FORCE-123",
      status: "registered",
      startsAt: SAMPLE_EVENT.startsAt,
      endsAt: SAMPLE_EVENT.endsAt,
      timezone: SAMPLE_EVENT.timezone,
      location: SAMPLE_EVENT.location,
      address: SAMPLE_EVENT.address,
      contactName: SAMPLE_EVENT.contactName,
      contactEmail: SAMPLE_EVENT.contactEmail,
      contactPhone: SAMPLE_EVENT.contactPhone,
    });

    expect(mail.subject).toContain("FORCE-123");
    expect(mail.html).toContain('src="cid:ticket-qr"');
    expect(mail.html).toContain("FORCE-123");
    expect(mail.html).toContain("Đoàn Văn Chiến");
    expect(mail.html).toContain("VKU-Nova");
    expect(mail.html).toContain("Phòng C2.01");
    expect(mail.html).toContain("clb.kynang@force.local");
    expect(mail.html).toContain("chỉ check-in được một lần");

    expect(mail.attachments).toHaveLength(2);
    const qrAtt = mail.attachments.find((a) => a.contentId === "ticket-qr");
    const pdfAtt = mail.attachments.find((a) => a.contentType === "application/pdf");
    expect(qrAtt?.contentType).toBe("image/png");
    expect(pdfAtt?.filename).toBe("Ve-su-kien-FORCE-123.pdf");
    expect(Buffer.from(qrAtt!.contentBase64, "base64").subarray(0, 4)).toEqual(Buffer.from([137, 80, 78, 71]));
    expect(Buffer.from(pdfAtt!.contentBase64, "base64").subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});

describe("deliverAndTrackTicketEmail", () => {
  it("skips sending ticket emails for pending, waitlisted, rejected, or cancelled registrations", async () => {
    const send = vi.fn();
    const query = vi.fn();
    for (const status of ["pending_approval", "waitlisted", "rejected", "cancelled"]) {
      expect(isTicketValidStatus(status)).toBe(false);
      const res = await deliverAndTrackTicketEmail({
        db: { query },
        mailer: { send },
        event: SAMPLE_EVENT,
        registration: { registrationId: "9", displayCode: "FORCE-009", status },
        attendeeEmail: "user@example.test",
        attendeeName: "Test User",
      });
      expect(res.sent).toBe(false);
      expect(res.status).toBe("skipped");
    }
    expect(send).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it("records sent status and provider messageId on success", async () => {
    const send = vi.fn().mockResolvedValue({ messageId: "re_msg_abc123" });
    const query = vi.fn().mockResolvedValue({ rowCount: 1 });
    const res = await deliverAndTrackTicketEmail({
      db: { query },
      mailer: { send },
      event: SAMPLE_EVENT,
      registration: { registrationId: "12", displayCode: "FORCE-012", status: "registered" },
      attendeeEmail: "student@example.test",
      attendeeName: "Sinh viên Test",
    });
    expect(res).toEqual({ sent: true, status: "sent", messageId: "re_msg_abc123" });
    expect(send).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toContain("ticket_email_status = 'sent'");
    expect(query.mock.calls[0][1]).toEqual(["12", "re_msg_abc123"]);
  });

  it("records failed status and redacts secrets without throwing when delivery fails", async () => {
    const send = vi.fn().mockRejectedValue(new Error("Resend HTTP 401: invalid key re_secret_token_999"));
    const query = vi.fn().mockResolvedValue({ rowCount: 1 });
    const res = await deliverAndTrackTicketEmail({
      db: { query },
      mailer: { send },
      event: SAMPLE_EVENT,
      registration: { registrationId: "13", displayCode: "FORCE-013", status: "registered" },
      attendeeEmail: "student@example.test",
      attendeeName: "Sinh viên Test",
    });
    expect(res.sent).toBe(false);
    expect(res.status).toBe("failed");
    if (!res.sent) {
      expect(res.error).not.toContain("re_secret_token_999");
      expect(res.error).toContain("[REDACTED]");
    }
    expect(query.mock.calls[0][0]).toContain("ticket_email_status = 'failed'");
  });
});
