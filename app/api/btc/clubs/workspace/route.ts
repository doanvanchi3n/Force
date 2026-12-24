import { requireBtcPrincipal } from "../../../../../src/application/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle } from "../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    const principal = await requireBtcPrincipal(btcStore, btcToken(request));
    const clubs = await emsStore.listManagedClubs(principal.principalId, principal.role);
    return { clubs };
  });
}
