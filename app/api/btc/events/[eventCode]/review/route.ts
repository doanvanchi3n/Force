import { reviewBtcRegistration } from "../../../../../../src/application/btc-access";
import { getEvent } from "../../../../../../src/application/registrations";
import { deliverAndTrackTicketEmail } from "../../../../../../src/application/ticket-delivery";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../src/infrastructure/mailer";
import { pool, store } from "../../../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const result = await reviewBtcRegistration(
      btcStore,
      btcToken(request),
      eventCode,
      await readJson(request),
      requestId,
    );

    if (result.status === "registered" && process.env.MAIL_TRANSPORT !== "file") {
      try {
        const [{ rows: [reg] }, ev] = await Promise.all([
          pool.query("SELECT user_id, name, normalized_email, display_code, team_name FROM registrations WHERE id = $1", [result.registrationId]),
          getEvent(store, eventCode),
        ]);
        if (reg) {
          if (reg.user_id) {
            await pool
              .query(
                "INSERT INTO notifications(user_id, kind, title, message, link) VALUES ($1, 'success', $2, $3, '/me')",
                [
                  reg.user_id,
                  `Đăng ký được duyệt: ${ev.name}`,
                  `Vé điện tử ${reg.display_code} đã sẵn sàng. Mở mục Vé của tôi để xem mã QR check-in.`,
                ],
              )
              .catch(() => undefined);
          }
          await deliverAndTrackTicketEmail({
            db: pool,
            mailer,
            event: ev,
            registration: {
              registrationId: result.registrationId,
              displayCode: String(reg.display_code),
              status: "registered",
              teamName: reg.team_name ? String(reg.team_name) : null,
            },
            attendeeEmail: String(reg.normalized_email),
            attendeeName: String(reg.name),
          });
        }
      } catch {
        /* không rollback kết quả duyệt nếu dịch vụ email tạm lỗi */
      }
    }

    return result;
  });
}
