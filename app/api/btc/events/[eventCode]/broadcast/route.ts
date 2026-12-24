import { broadcastEventAnnouncement } from "../../../../../../src/application/platform";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
import { mailer } from "../../../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    return broadcastEventAnnouncement(platformStore, btcStore, mailer, btcToken(request), eventCode, await readJson(request, 16_384));
  });
}
