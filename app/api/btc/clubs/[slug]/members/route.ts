import { requireBtcPrincipal } from "../../../../../../src/application/btc-access";
import { inviteClubMember, removeClubMemberByRole } from "../../../../../../src/application/ems";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../src/infrastructure/mailer";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const principal = await requireBtcPrincipal(btcStore, btcToken(request));
    const { slug } = await context.params;
    return inviteClubMember(
      emsStore,
      mailer,
      principal.principalId,
      principal.email,
      principal.role,
      slug,
      await readJson(request),
    );
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const principal = await requireBtcPrincipal(btcStore, btcToken(request));
    const { slug } = await context.params;
    const body = (await readJson(request)) as { principalId?: unknown };
    return removeClubMemberByRole(
      emsStore,
      principal.principalId,
      principal.email,
      principal.role,
      slug,
      String(body?.principalId ?? ""),
    );
  });
}
