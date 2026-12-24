import { submitEventReviewRequest } from "../../../../../../src/application/platform";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    return submitEventReviewRequest(platformStore, btcStore, btcToken(request), eventCode);
  });
}
