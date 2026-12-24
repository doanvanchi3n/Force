import { requireBtcCapability } from "../../../../../src/application/btc-access";
import { AppError } from "../../../../../src/domain/registration";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const admin = await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được xử lý báo cáo.");
    const { id } = await context.params;
    if (!/^[1-9]\d{0,18}$/.test(id)) throw new AppError("VALIDATION", 422, "Mã báo cáo không hợp lệ.");
    const body = (await readJson(request)) as { status?: unknown; note?: unknown; hideEvent?: unknown };
    const status = body.status === "dismissed" ? "dismissed" : "resolved";
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 300) : null;
    const hideEvent = Boolean(body.hideEvent);
    const res = await emsStore.resolveEventReport(id, admin.principalId, status, note, hideEvent);
    if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy báo cáo.");
    await emsStore.logAudit({
      actorId: admin.principalId,
      actorEmail: admin.email,
      action: "report.resolve",
      targetType: "event",
      targetId: res.eventCode,
      summary: `Xử lý báo cáo #${id} (${status})${hideEvent ? " và ẩn sự kiện" : ""} — “${res.eventName}”.`,
    });
    return { resolved: true };
  });
}
