import { requireAuthenticatedUser } from "../../../../../../../src/application/platform";
import { getEvent } from "../../../../../../../src/application/registrations";
import { buildTicketEmail } from "../../../../../../../src/application/tickets";
import { AppError } from "../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../../../../src/infrastructure/platform";
import { store } from "../../../../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventCode: string; registrationId: string }> },
) {
  return handle(async (requestId) => {
    checkOwnerRequest(request, true);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const body = (await readJson(request)) as Record<string, unknown> | null;
    const expectedVersion = typeof body?.expectedVersion === "number" ? body.expectedVersion : Number(body?.expectedVersion ?? 0);
    const requestKey = typeof body?.requestKey === "string" && body.requestKey.trim().length >= 6 ? body.requestKey.trim() : `u-cancel-${requestId}`;
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
      throw new AppError("VALIDATION", 422, "Thiếu phiên bản hồ sơ để hủy đăng ký.");
    }
    const { eventCode, registrationId } = await context.params;
    const res = await platformStore.cancelRegistrationByUser(
      user.id,
      user.email,
      eventCode,
      registrationId,
      expectedVersion,
      requestKey,
      requestId,
    );

    if (res.promotedEmail && res.promotedDisplayCode && process.env.MAIL_TRANSPORT !== "file") {
      void getEvent(store, eventCode)
        .then((ev) => {
          const mail = buildTicketEmail({
            eventCode: ev.publicCode,
            eventName: ev.name,
            organizerName: ev.clubName || ev.organizerName || "Ban tổ chức Force",
            attendeeName: res.promotedName || "Bạn",
            displayCode: res.promotedDisplayCode!,
            status: "registered",
            startsAt: ev.startsAt,
            endsAt: ev.endsAt,
            timezone: ev.timezone,
            location: ev.location,
          });
          return mailer.send({ to: res.promotedEmail!, subject: mail.subject, text: mail.text, html: mail.html });
        })
        .catch(() => undefined);
    }

    return {
      registrationId: res.registrationId,
      status: res.status,
      version: res.version,
      promotedRegistrationId: res.promotedRegistrationId ?? null,
    };
  });
}
