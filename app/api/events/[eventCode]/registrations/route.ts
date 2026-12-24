import { getAuthenticatedUser } from "../../../../../src/application/platform";
import { createRegistration, getEvent } from "../../../../../src/application/registrations";
import { deliverAndTrackTicketEmail } from "../../../../../src/application/ticket-delivery";
import { buildPendingReceiptEmail } from "../../../../../src/application/tickets";
import { AppError } from "../../../../../src/domain/registration";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { createLimiter } from "../../../../../src/infrastructure/create-limiter";
import { btcToken, checkOwnerRequest, handle, userToken } from "../../../../../src/infrastructure/http";
import { mailer } from "../../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../../src/infrastructure/platform";
import { pool, store } from "../../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    const origin = request.headers.get("origin");
    if (origin || request.headers.get("sec-fetch-site") === "cross-site") {
      checkOwnerRequest(request, Boolean(origin));
    }
    const retryAfter = createLimiter.take();
    if (retryAfter) {
      throw new AppError(
        "RATE_LIMITED",
        429,
        "Hệ thống bản thử đang nhận nhiều lượt. Hãy chờ một phút rồi thử lại cùng lượt gửi.",
        undefined,
        retryAfter,
      );
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      throw new AppError("VALIDATION", 422, "Yêu cầu cần dữ liệu JSON.");
    }
    const reader = request.body?.getReader();
    if (!reader) throw new AppError("VALIDATION", 422, "Thiếu thông tin đăng ký.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8_192) {
        await reader.cancel();
        throw new AppError("VALIDATION", 422, "Thông tin đăng ký quá dài.");
      }
      chunks.push(value);
    }
    let input: unknown;
    try {
      input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new AppError("VALIDATION", 422, "Thông tin đăng ký không hợp lệ.");
    }
    const { eventCode } = await context.params;
    const authUser = await getAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request)).catch(() => null);
    const result = await createRegistration(store, eventCode, input, requestId, authUser?.id ?? null);
    console.info(JSON.stringify({ requestId, action: "create_registration", result: "success", registrationId: result.registrationId }));

    // Gửi vé điện tử thật (QR inline PNG + PDF đính kèm) sau khi commit DB.
    // Tuyệt đối không chặn hoặc rollback đăng ký khi dịch vụ mail lỗi; bỏ qua khi MAIL_TRANSPORT=file để không làm nhiễu E2E OTP.
    const emailTo =
      input && typeof input === "object" && typeof (input as Record<string, unknown>).email === "string"
        ? ((input as Record<string, unknown>).email as string).trim().toLowerCase()
        : "";
    const name =
      input && typeof input === "object" && typeof (input as Record<string, unknown>).name === "string"
        ? ((input as Record<string, unknown>).name as string).trim()
        : "bạn";

    let ticketEmailStatus: "sent" | "failed" | "skipped" | undefined;
    if (emailTo && process.env.MAIL_TRANSPORT !== "file") {
      try {
        const ev = await getEvent(store, eventCode);
        if (result.status === "registered") {
          const delivery = await deliverAndTrackTicketEmail({
            db: pool,
            mailer,
            event: ev,
            registration: {
              registrationId: result.registrationId,
              displayCode: result.displayCode,
              status: result.status,
              teamName: result.teamName,
            },
            attendeeEmail: emailTo,
            attendeeName: name,
          });
          ticketEmailStatus = delivery.status;
        } else {
          // Chưa duyệt / hàng chờ: chỉ gửi email tiếp nhận hồ sơ, KHÔNG gửi mã QR hay vé điện tử.
          const pendingMail = buildPendingReceiptEmail({
            eventName: ev.name,
            organizerName: ev.clubName || ev.organizerName || "Ban tổ chức Force",
            attendeeName: name,
            displayCode: result.displayCode,
            status: result.status,
            waitlistPosition: result.waitlistPosition,
            location: ev.location,
            startsAt: ev.startsAt,
            endsAt: ev.endsAt,
            timezone: ev.timezone,
          });
          void mailer.send({ to: emailTo, subject: pendingMail.subject, text: pendingMail.text, html: pendingMail.html }).catch(() => undefined);
          ticketEmailStatus = "skipped";
        }
      } catch {
        ticketEmailStatus = result.status === "registered" ? "failed" : "skipped";
      }
    }

    return ticketEmailStatus ? { ...result, ticketEmailStatus } : result;
  }, 201);
}
