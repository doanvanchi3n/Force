import { authorizeBtc } from "../../../../../../../../src/application/btc-access";
import type { SubmissionStatus } from "../../../../../../../../src/contracts/registration";
import { VALID_SUBMISSION_STATUSES } from "../../../../../../../../src/domain/competition";
import { AppError } from "../../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../../src/infrastructure/btc-access";
import { competitionStore } from "../../../../../../../../src/infrastructure/competition";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ eventCode: string; submissionId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode, submissionId } = await context.params;
    const { event } = await authorizeBtc(btcStore, btcToken(request), eventCode, "read");
    if (!event.permissions.includes("edit_event") && !event.permissions.includes("judge")) {
      throw new AppError("FORBIDDEN", 403, "Bạn không có quyền cập nhật trạng thái bài dự thi.");
    }
    const body = (await readJson(request, 4_096)) as Record<string, unknown>;
    const status = String(body.status ?? "");
    if (!VALID_SUBMISSION_STATUSES.includes(status as SubmissionStatus)) {
      throw new AppError("VALIDATION", 422, "Trạng thái bài dự thi không hợp lệ.");
    }
    const submission = await competitionStore.updateSubmissionStatus(eventCode, submissionId, status as SubmissionStatus);
    return { submission };
  });
}
