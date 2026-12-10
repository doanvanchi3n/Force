import { getBtcRegistrationDetail } from "../../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventCode: string; displayCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    const { eventCode, displayCode } = await context.params;
    return getBtcRegistrationDetail(btcStore, btcToken(request), eventCode, displayCode);
  });
}
