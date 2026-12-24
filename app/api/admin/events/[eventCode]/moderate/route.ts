import { requireBtcCapability } from "../../../../../../src/application/btc-access";
import { AppError } from "../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const admin = await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được kiểm duyệt sự kiện.");
    const { eventCode } = await context.params;
    const body = (await readJson(request)) as { action?: unknown; value?: unknown; reason?: unknown };
    if (body.action === "featured") {
      const res = await emsStore.setEventFeatured(eventCode, Boolean(body.value));
      if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      await emsStore.logAudit({
        actorId: admin.principalId,
        actorEmail: admin.email,
        action: "event.featured",
        targetType: "event",
        targetId: eventCode,
        summary: `${body.value ? "Gắn" : "Gỡ"} nổi bật sự kiện “${res.name}”.`,
      });
      return { updated: true, featured: Boolean(body.value) };
    }
    if (body.action === "hidden") {
      const res = await emsStore.setEventHidden(eventCode, Boolean(body.value));
      if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
      const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 200) : "";
      await emsStore.logAudit({
        actorId: admin.principalId,
        actorEmail: admin.email,
        action: "event.moderate_visibility",
        targetType: "event",
        targetId: eventCode,
        summary: `${body.value ? "Ẩn vi phạm" : "Hiện lại"} sự kiện “${res.name}”${reason ? `: ${reason}` : ""}.`,
      });
      return { updated: true, hidden: Boolean(body.value) };
    }
    throw new AppError("VALIDATION", 422, "Hành động kiểm duyệt không hợp lệ.");
  });
}
