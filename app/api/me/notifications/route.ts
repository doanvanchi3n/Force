import { requireAuthenticatedUser } from "../../../../src/application/platform";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const items = await emsStore.listNotifications(user.id);
    return { notifications: items, unreadCount: items.filter((n) => !n.readAt).length };
  });
}

export async function PATCH(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const body = (await readJson(request).catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === "string" && /^[1-9]\d{0,18}$/.test(x)) : undefined;
    await emsStore.markNotificationsRead(user.id, ids);
    return { marked: true };
  });
}
