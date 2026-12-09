import { updateBtcUser } from "../../../../../src/application/btc-access";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return updateBtcUser(btcStore, btcToken(request), (await context.params).id, await readJson(request));
  });
}
