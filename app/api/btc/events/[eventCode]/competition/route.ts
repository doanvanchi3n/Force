import { authorizeBtc } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { competitionStore } from "../../../../../../src/infrastructure/competition";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    const { eventCode } = await context.params;
    const { principal, event } = await authorizeBtc(btcStore, btcToken(request), eventCode, "read");
    const url = new URL(request.url);
    const roundId = url.searchParams.get("round");
    const canEdit = event.permissions.includes("edit_event");
    const canJudge = event.permissions.includes("judge") || canEdit;
    return competitionStore.getBtcWorkspace(eventCode, principal.principalId, { canEdit, canJudge }, roundId);
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    const body = (await readJson(request, 32_768)) as Record<string, unknown>;
    const config = await competitionStore.updateConfigOrPublish(eventCode, {
      ...(body.config !== undefined ? { config: body.config } : {}),
      ...(typeof body.resultsPublished === "boolean" ? { resultsPublished: body.resultsPublished } : {}),
      ...(typeof body.policyTitle === "string" ? { policyTitle: body.policyTitle } : {}),
      ...(typeof body.policyContent === "string" ? { policyContent: body.policyContent } : {}),
    });
    return { config };
  });
}
