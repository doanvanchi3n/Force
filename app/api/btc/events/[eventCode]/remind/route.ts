import { authorizeBtc } from "../../../../../../src/application/btc-access";
import { sendEventReminder } from "../../../../../../src/application/ems";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle } from "../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../src/infrastructure/mailer";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const { principal } = await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    return sendEventReminder(emsStore, mailer, principal.principalId, principal.email, eventCode);
  });
}
