import { requireBtcCapability } from "../../../../src/application/btc-access";
import { adminBroadcastNotification } from "../../../../src/application/ems";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const admin = await requireBtcCapability(btcStore, btcToken(request), "approve_clubs", "Chỉ Quản trị viên được gửi thông báo toàn hệ thống.");
    return adminBroadcastNotification(emsStore, admin.principalId, admin.email, await readJson(request));
  });
}
