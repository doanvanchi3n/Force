import { authorizeBtc } from "../../../../../../../src/application/btc-access";
import { parseEvaluationInput } from "../../../../../../../src/domain/competition";
import { AppError } from "../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { competitionStore } from "../../../../../../../src/infrastructure/competition";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const { principal, event } = await authorizeBtc(btcStore, btcToken(request), eventCode, "read");
    if (!event.permissions.includes("judge") && !event.permissions.includes("edit_event")) {
      throw new AppError("FORBIDDEN", 403, "Tài khoản này chưa được cấp quyền Giám khảo / chấm điểm cho sự kiện.");
    }
    const config = await competitionStore.getEventConfig(eventCode);
    const input = parseEvaluationInput(await readJson(request, 16_384), config);
    const evaluation = await competitionStore.upsertJudgeEvaluation(eventCode, principal.principalId, input);
    return { evaluation };
  });
}
