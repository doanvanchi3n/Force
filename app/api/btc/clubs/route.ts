import { createBtcClub, listBtcClubs } from "../../../../src/application/btc-access";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    return listBtcClubs(btcStore, btcToken(request));
  });
}
export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return createBtcClub(btcStore, btcToken(request), await readJson(request));
  }, 201);
}
