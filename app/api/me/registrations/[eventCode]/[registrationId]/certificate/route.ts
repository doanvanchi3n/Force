import { issueCertificate } from "../../../../../../../src/application/ems";
import { requireAuthenticatedUser } from "../../../../../../../src/application/platform";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, userToken } from "../../../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ eventCode: string; registrationId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const { eventCode, registrationId } = await context.params;
    return issueCertificate(emsStore, user, eventCode, registrationId);
  });
}
