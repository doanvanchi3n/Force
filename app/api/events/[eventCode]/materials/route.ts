import { authorizeBtc } from "../../../../../src/application/btc-access";
import { sessionHash } from "../../../../../src/application/owner-access";
import { getAuthenticatedUser } from "../../../../../src/application/platform";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { btcToken, handle, ownerToken, userToken } from "../../../../../src/infrastructure/http";
import { materialsStore, toMaterialDto } from "../../../../../src/infrastructure/materials";
import { platformStore } from "../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    const { eventCode } = await context.params;
    const authUser = await getAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request)).catch(() => null);
    const isManager = await authorizeBtc(btcStore, btcToken(request), eventCode, "read")
      .then(() => true)
      .catch(() => false);
    const registrationStatus = await materialsStore.findViewerRegistrationStatus(eventCode, {
      userId: authUser?.id ?? null,
      email: authUser?.email ?? null,
      ownerTokenHash: sessionHash(ownerToken(request)),
    });
    const rows = await materialsStore.listForEvent(eventCode, isManager);
    const viewer = { isManager, registrationStatus };
    const nowMs = Date.now();
    return {
      materials: rows.map((row) => toMaterialDto(row, viewer, nowMs)),
      viewerStatus: registrationStatus,
      isManager,
    };
  });
}
