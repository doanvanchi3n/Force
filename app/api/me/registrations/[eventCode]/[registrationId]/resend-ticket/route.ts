import { requireAuthenticatedUser } from "../../../../../../../src/application/platform";
import { deliverAndTrackTicketEmail } from "../../../../../../../src/application/ticket-delivery";
import { checkResendTicketCooldown, clearResendTicketCooldown, isTicketValidStatus } from "../../../../../../../src/application/tickets";
import { AppError } from "../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, userToken } from "../../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../../../../src/infrastructure/platform";
import { pool } from "../../../../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventCode: string; registrationId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const { eventCode, registrationId } = await context.params;

    const regs = await platformStore.listMyRegistrations(user.id, user.email);
    const found = regs.find((r) => r.eventCode === eventCode && r.registrationId === registrationId);
    if (!found) throw new AppError("NOT_FOUND", 404, "Không tìm thấy vé đăng ký thuộc tài khoản của bạn.");
    if (!isTicketValidStatus(found.status)) {
      throw new AppError("STATE_CONFLICT", 409, "Vé này chưa được cấp hợp lệ hoặc đã bị hủy nên không thể gửi lại.");
    }

    const cooldownKey = `user:${user.id}:${registrationId}`;
    const waitSec = checkResendTicketCooldown(cooldownKey);
    if (waitSec > 0) {
      throw new AppError("RATE_LIMITED", 429, `Vui lòng chờ ${waitSec} giây trước khi gửi lại vé.`, undefined, waitSec);
    }

    const delivery = await deliverAndTrackTicketEmail({
      db: pool,
      mailer,
      event: {
        publicCode: found.eventCode,
        name: found.eventName,
        organizerName: found.organizerName,
        clubName: found.clubName,
        startsAt: found.startsAt,
        endsAt: found.endsAt,
        timezone: found.timezone,
        location: found.location,
        address: found.address,
        contactName: found.contactName,
        contactEmail: found.contactEmail,
        contactPhone: found.contactPhone,
      },
      registration: {
        registrationId: found.registrationId,
        displayCode: found.displayCode,
        status: found.status,
        teamName: found.teamName,
      },
      attendeeEmail: user.email,
      attendeeName: found.attendeeName || user.displayName,
    });

    if (!delivery.sent) {
      clearResendTicketCooldown(cooldownKey);
      throw new AppError(
        "TEMPORARY_FAILURE",
        503,
        "Chưa gửi được email vé lúc này. Hãy thử lại sau ít phút hoặc xem mã QR trực tiếp tại đây.",
      );
    }

    return { sent: true as const, to: user.email, messageId: delivery.messageId ?? null };
  });
}
