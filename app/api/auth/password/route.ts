import { changeCurrentUserPassword } from "../../../../src/application/platform";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return changeCurrentUserPassword(
      platformStore,
      btcStore,
      userToken(request),
      btcToken(request),
      await readJson(request),
    );
  });
}
