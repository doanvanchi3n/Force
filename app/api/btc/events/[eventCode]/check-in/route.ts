import { checkInBtcRegistrationWithAuth } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { authorizeBtcRequest } from "../../../../../../src/infrastructure/btc-guard";
import { handle, readJson } from "../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    const auth = await authorizeBtcRequest(request, (await context.params).eventCode, "check_in", true);
    const result = await checkInBtcRegistrationWithAuth(btcStore, auth, await readJson(request), requestId);
    // Chỉ mã/ID kỹ thuật, không PII, requestKey, secret hay cookie token.
    console.info(JSON.stringify({
      requestId,
      action: "check_in",
      result: "success",
      eventCode: auth.event.eventCode,
      principalId: auth.principal.principalId,
      registrationId: result.registrationId,
    }));
    return result;
  });
}
