import { authorizeBtc, getBtcWorkspace, updateBtcEvent } from "../../../../../src/application/btc-access";
import { removeDraftEvent } from "../../../../../src/application/ems";
import { getEvent } from "../../../../../src/application/registrations";
import { buildEventUpdatedEmail } from "../../../../../src/application/tickets";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";
import { mailer } from "../../../../../src/infrastructure/mailer";
import { pool, store } from "../../../../../src/infrastructure/postgres";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    return getBtcWorkspace(btcStore, btcToken(request), (await context.params).eventCode);
  });
}
export async function PATCH(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const before = await getEvent(store, eventCode).catch(() => null);
    const updated = await updateBtcEvent(btcStore, btcToken(request), eventCode, await readJson(request, 65_536));

    if (before && process.env.MAIL_TRANSPORT !== "file") {
      void (async () => {
        const after = await getEvent(store, eventCode).catch(() => null);
        if (!after) return;
        const scheduleChanged =
          before.startsAt !== after.startsAt ||
          before.endsAt !== after.endsAt ||
          before.location.trim() !== after.location.trim();
        if (!scheduleChanged) return;

        const { rows: regs } = await pool.query(
          `SELECT r.user_id, r.normalized_email, r.display_code
           FROM registrations r JOIN events e ON e.id = r.event_id
           WHERE e.public_code = $1 AND r.status IN ('registered', 'checked') LIMIT 200`,
          [eventCode],
        );
        const organizerName = after.clubName || after.organizerName || "Ban tổ chức Force";
        for (const reg of regs) {
          if (reg.user_id) {
            await pool.query(
              "INSERT INTO notifications(user_id, kind, title, message, link) VALUES ($1, 'event', $2, $3, '/me')",
              [
                reg.user_id,
                `Cập nhật lịch/địa điểm: ${after.name}`,
                `Thông tin vé ${reg.display_code} đã được cập nhật. Địa điểm: ${after.location}.`,
              ],
            ).catch(() => undefined);
          }
          const mail = buildEventUpdatedEmail({
            eventCode: after.publicCode,
            eventName: after.name,
            organizerName,
            displayCode: String(reg.display_code),
            startsAt: after.startsAt,
            endsAt: after.endsAt,
            timezone: after.timezone,
            location: after.location,
          });
          await mailer.send({ to: String(reg.normalized_email), subject: mail.subject, text: mail.text, html: mail.html }).catch(() => undefined);
        }
      })().catch(() => undefined);
    }

    return updated;
  });
}
export async function DELETE(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const { principal } = await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    return removeDraftEvent(emsStore, principal.principalId, principal.email, eventCode);
  });
}
