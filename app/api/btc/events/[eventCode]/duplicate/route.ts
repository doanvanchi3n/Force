import { duplicateBtcEvent } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return duplicateBtcEvent(btcStore, btcToken(request), (await context.params).eventCode);
  }, 201);
}
