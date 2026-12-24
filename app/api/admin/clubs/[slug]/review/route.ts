import { adminReviewClub } from "../../../../../../src/application/platform";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { slug } = await context.params;
    return adminReviewClub(platformStore, btcStore, mailer, btcToken(request), slug, await readJson(request));
  });
}
