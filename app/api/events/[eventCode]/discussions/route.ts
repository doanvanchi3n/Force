import { authorizeBtc } from "../../../../../src/application/btc-access";
import { answerQuestion, askQuestion } from "../../../../../src/application/ems";
import { requireAuthenticatedUser } from "../../../../../src/application/platform";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../../src/infrastructure/http";
import { platformStore } from "../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    const { eventCode } = await context.params;
    return { discussions: await emsStore.listEventDiscussions(eventCode) };
  });
}

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const { eventCode } = await context.params;
    return askQuestion(emsStore, user, eventCode, await readJson(request));
  }, 201);
}

export async function PATCH(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const { principal } = await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    return answerQuestion(emsStore, principal.principalId, eventCode, await readJson(request));
  });
}
