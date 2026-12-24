import { reportEvent } from "../../../../../src/application/ems";
import { requireAuthenticatedUser } from "../../../../../src/application/platform";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const { eventCode } = await context.params;
    return reportEvent(emsStore, user, eventCode, await readJson(request));
  }, 201);
}
