import { getMyEventsDashboard } from "../../../../src/application/platform";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, userToken } from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    return getMyEventsDashboard(platformStore, btcStore, userToken(request), btcToken(request));
  });
}
