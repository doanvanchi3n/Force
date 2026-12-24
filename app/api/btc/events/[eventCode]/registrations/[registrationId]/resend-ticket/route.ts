import { authorizeBtc } from "../../../../../../../../src/application/btc-access";
import { getEvent } from "../../../../../../../../src/application/registrations";
import { deliverAndTrackTicketEmail } from "../../../../../../../../src/application/ticket-delivery";
import { checkResendTicketCooldown, clearResendTicketCooldown, isTicketValidStatus } from "../../../../../../../../src/application/tickets";
import { AppError } from "../../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../../../src/infrastructure/mailer";
import { pool, store } from "../../../../../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventCode: string; registrationId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode, registrationId } = await context.params;
    const { event: authEvent } = await authorizeBtc(btcStore, btcToken(request), eventCode, "read");
    const allowed =
      authEvent.permissions.includes("edit_event") ||
      authEvent.permissions.includes("approve_registration") ||
      authEvent.permissions.includes("check_in");
    if (!allowed) {
      throw new AppError("FORBIDDEN", 403, "Bạn không có quyền gửi lại vé điện tử cho sự kiện này.");
    }
    if (!/^\d+$/.test(registrationId)) {
      throw new AppError("VALIDATION", 422, "Mã hồ sơ đăng ký không hợp lệ.");
    }

    const { rows: [reg] } = await pool.query(
      `SELECT r.id, r.display_code, r.name, r.normalized_email, r.status, r.team_name
       FROM registrations r JOIN events e ON e.id = r.event_id
       WHERE e.public_code = $1 AND r.id = $2`,
      [eventCode, registrationId],
    );
    if (!reg) {
      throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ đăng ký trong sự kiện này.");
    }
    if (!isTicketValidStatus(String(reg.status))) {
      throw new AppError("STATE_CONFLICT", 409, "Chỉ gửi lại vé cho hồ sơ đã xác nhận hoặc đã check-in.");
    }

    const cooldownKey = `btc:${eventCode}:${registrationId}`;
    const waitSec = checkResendTicketCooldown(cooldownKey, Date.now(), 30_000);
    if (waitSec > 0) {
      throw new AppError("RATE_LIMITED", 429, `Vui lòng chờ ${waitSec} giây trước khi gửi lại vé.`, undefined, waitSec);
    }

    const ev = await getEvent(store, eventCode);
    const delivery = await deliverAndTrackTicketEmail({
      db: pool,
      mailer,
      event: ev,
      registration: {
        registrationId: String(reg.id),
        displayCode: String(reg.display_code),
        status: String(reg.status),
        teamName: reg.team_name ? String(reg.team_name) : null,
      },
      attendeeEmail: String(reg.normalized_email),
      attendeeName: String(reg.name),
    });

    if (!delivery.sent) {
      clearResendTicketCooldown(cooldownKey);
      throw new AppError("TEMPORARY_FAILURE", 503, `Chưa gửi được email vé: ${delivery.error}`);
    }

    return { sent: true as const, to: String(reg.normalized_email), messageId: delivery.messageId ?? null };
  });
}
