import { checkInBtcRegistration } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    checkOwnerRequest(request, true);
    return checkInBtcRegistration(
      btcStore,
      btcToken(request),
      (await context.params).eventCode,
      await readJson(request),
      requestId,
    );
  });
}
