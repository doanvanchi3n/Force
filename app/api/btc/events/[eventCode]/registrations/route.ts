import { listBtcRegistrations } from "../../../../../../src/application/btc-access";
import { parseBtcRegistrationQuery } from "../../../../../../src/domain/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    return listBtcRegistrations(btcStore, btcToken(request), (await context.params).eventCode, parseBtcRegistrationQuery(new URL(request.url).searchParams));
  });
}
