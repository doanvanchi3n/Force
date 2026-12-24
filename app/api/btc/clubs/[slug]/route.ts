import { requireBtcPrincipal } from "../../../../../src/application/btc-access";
import { updateClubByRole } from "../../../../../src/application/ems";
import { AppError } from "../../../../../src/domain/registration";
import { btcStore } from "../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    const principal = await requireBtcPrincipal(btcStore, btcToken(request));
    const { slug } = await context.params;
    const club = await emsStore.getManagedClub(principal.principalId, principal.role, slug);
    if (!club) throw new AppError("FORBIDDEN", 403, "Bạn không có quyền truy cập câu lạc bộ này.");
    return { club };
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const principal = await requireBtcPrincipal(btcStore, btcToken(request));
    const { slug } = await context.params;
    return updateClubByRole(emsStore, principal.principalId, principal.email, principal.role, slug, await readJson(request));
  });
}
