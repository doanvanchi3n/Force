import { getAdminPortalDashboard } from "../../../../src/application/platform";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    return getAdminPortalDashboard(platformStore, btcStore, btcToken(request));
  });
}
