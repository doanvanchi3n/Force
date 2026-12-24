import { sendAdminTestEmail } from "../../../../src/application/platform";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../src/infrastructure/http";
import { mailer } from "../../../../src/infrastructure/mailer";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return sendAdminTestEmail(btcStore, mailer, btcToken(request), await readJson(request));
  });
}
