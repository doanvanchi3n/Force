import { authorizeBtc } from "../../../../../../../src/application/btc-access";
import { parseResultInput } from "../../../../../../../src/domain/competition";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { competitionStore } from "../../../../../../../src/infrastructure/competition";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const { principal } = await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    const body = (await readJson(request, 16_384)) as Record<string, unknown>;
    if (body.action === "aggregate_from_judges") {
      const roundId = typeof body.roundId === "string" && body.roundId.trim() ? body.roundId.trim() : "main";
      const updatedCount = await competitionStore.aggregateResultsFromJudges(eventCode, principal.principalId, roundId);
      return { updatedCount };
    }
    const config = await competitionStore.getEventConfig(eventCode);
    const input = parseResultInput(body, config);
    const result = await competitionStore.upsertResult(eventCode, principal.principalId, input);
    return { result };
  });
}
