import { requireBtcCapability } from "../../../../../src/application/btc-access";
import { AppError } from "../../../../../src/domain/registration";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const admin = await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được kiểm duyệt đánh giá.");
    const { id } = await context.params;
    if (!/^[1-9]\d{0,18}$/.test(id)) throw new AppError("VALIDATION", 422, "Mã đánh giá không hợp lệ.");
    const body = (await readJson(request)) as { hidden?: unknown };
    const hidden = Boolean(body.hidden);
    const ok = await emsStore.setFeedbackHidden(id, hidden);
    if (!ok) throw new AppError("NOT_FOUND", 404, "Không tìm thấy đánh giá.");
    await emsStore.logAudit({
      actorId: admin.principalId,
      actorEmail: admin.email,
      action: "feedback.moderate",
      targetType: "feedback",
      targetId: id,
      summary: `${hidden ? "Ẩn" : "Hiện lại"} đánh giá #${id}.`,
    });
    return { updated: true, hidden };
  });
}
