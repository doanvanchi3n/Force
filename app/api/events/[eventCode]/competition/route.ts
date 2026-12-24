import { sessionHash } from "../../../../../src/application/owner-access";
import { getAuthenticatedUser } from "../../../../../src/application/platform";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { competitionStore } from "../../../../../src/infrastructure/competition";
import { btcToken, handle, ownerToken, userToken } from "../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    const { eventCode } = await context.params;
    const authUser = await getAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request)).catch(() => null);
    const data = await competitionStore.getPublicOverview(eventCode, {
      userId: authUser?.id ?? null,
      email: authUser?.email ?? null,
      ownerTokenHash: sessionHash(ownerToken(request)),
    });
    return { competition: data };
  });
}
