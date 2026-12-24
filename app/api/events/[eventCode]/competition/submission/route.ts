import { sessionHash } from "../../../../../../src/application/owner-access";
import { getAuthenticatedUser } from "../../../../../../src/application/platform";
import { parseSubmissionInput } from "../../../../../../src/domain/competition";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { competitionStore } from "../../../../../../src/infrastructure/competition";
import { btcToken, checkOwnerRequest, handle, ownerToken, readJson, userToken } from "../../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const authUser = await getAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request)).catch(() => null);
    const config = await competitionStore.getEventConfig(eventCode);
    const input = parseSubmissionInput(await readJson(request, 16_384), config);
    const submission = await competitionStore.upsertParticipantSubmission(
      eventCode,
      {
        userId: authUser?.id ?? null,
        email: authUser?.email ?? null,
        ownerTokenHash: sessionHash(ownerToken(request)),
      },
      input,
    );
    return { submission };
  }, 201);
}
