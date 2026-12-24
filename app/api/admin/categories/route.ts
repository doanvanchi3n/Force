import { requireBtcCapability } from "../../../../src/application/btc-access";
import { adminCreateCategory } from "../../../../src/application/ems";
import { AppError } from "../../../../src/domain/registration";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được quản lý danh mục.");
    return { categories: await emsStore.listCategories(true) };
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được thêm danh mục.");
    return adminCreateCategory(emsStore, await readJson(request));
  }, 201);
}

export async function PATCH(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    await requireBtcCapability(btcStore, btcToken(request), "approve_events", "Chỉ Quản trị viên được cập nhật danh mục.");
    const body = (await readJson(request)) as { id?: unknown; active?: unknown; name?: unknown; icon?: unknown };
    const id = String(body?.id ?? "");
    if (!/^[1-9]\d{0,18}$/.test(id)) throw new AppError("VALIDATION", 422, "Mã danh mục không hợp lệ.");
    const ok = await emsStore.updateCategory(id, {
      ...(typeof body.active === "boolean" ? { active: body.active } : {}),
      ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim().slice(0, 40) } : {}),
      ...(typeof body.icon === "string" && body.icon.trim() ? { icon: body.icon.trim().slice(0, 8) } : {}),
    });
    if (!ok) throw new AppError("NOT_FOUND", 404, "Không tìm thấy danh mục.");
    return { updated: true };
  });
}
