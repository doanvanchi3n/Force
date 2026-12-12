import { undoCheckInBtcRegistrationWithAuth } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { authorizeBtcRequest } from "../../../../../../src/infrastructure/btc-guard";
import { handle, readJson } from "../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    const auth = await authorizeBtcRequest(request, (await context.params).eventCode, "undo_check_in", true);
    const result = await undoCheckInBtcRegistrationWithAuth(btcStore, auth, await readJson(request), requestId);
    console.info(JSON.stringify({
      requestId,
      action: "undo_check_in",
      result: "success",
      eventCode: auth.event.eventCode,
      principalId: auth.principal.principalId,
      registrationId: result.registrationId,
    }));
    return result;
  });
}
