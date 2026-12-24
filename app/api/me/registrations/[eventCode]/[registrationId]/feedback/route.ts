import { submitUserFeedback } from "../../../../../../../src/application/platform";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ eventCode: string; registrationId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode, registrationId } = await context.params;
    return submitUserFeedback(
      platformStore,
      btcStore,
      userToken(request),
      btcToken(request),
      eventCode,
      registrationId,
      await readJson(request),
    );
  });
}
