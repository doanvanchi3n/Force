import { getBtcDashboard } from "../../../../src/application/btc-access";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    return getBtcDashboard(btcStore, btcToken(request));
  });
}
