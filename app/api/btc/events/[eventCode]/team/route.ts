import { getBtcTeam, mutateBtcEventTeam } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    return getBtcTeam(btcStore, btcToken(request), (await context.params).eventCode);
  });
}
export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return mutateBtcEventTeam(btcStore, btcToken(request), (await context.params).eventCode, await readJson(request));
  });
}
