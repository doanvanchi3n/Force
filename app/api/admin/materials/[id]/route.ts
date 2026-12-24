import { requireBtcCapability } from "../../../../../src/application/btc-access";
import { AppError } from "../../../../../src/domain/registration";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";
import { materialsStore } from "../../../../../src/infrastructure/materials";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const admin = await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được kiểm duyệt tài liệu.");
    const body = (await readJson(request)) as Record<string, unknown> | null;
    const hidden = Boolean(body?.hidden);
    const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 300) : null;
    const { id } = await context.params;
    const result = await materialsStore.adminSetHidden(admin.principalId, admin.email, id, hidden, note);
    if (!result) throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài liệu.");
    return result;
  });
}
