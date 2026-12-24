import { toggleFavorite } from "../../../../src/application/ems";
import { requireAuthenticatedUser } from "../../../../src/application/platform";
import { AppError } from "../../../../src/domain/registration";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { emsStore } from "../../../../src/infrastructure/ems";
import { btcToken, checkOwnerRequest, handle, readJson, userToken } from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const events = await emsStore.listFavoriteEvents(user.id);
    return { events, eventCodes: events.map((e) => e.publicCode) };
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const user = await requireAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    const body = (await readJson(request)) as { eventCode?: unknown };
    const eventCode = typeof body?.eventCode === "string" ? body.eventCode.trim() : "";
    if (!eventCode || !/^[a-z0-9-]{1,80}$/.test(eventCode)) {
      throw new AppError("VALIDATION", 422, "Mã sự kiện không hợp lệ.");
    }
    return toggleFavorite(emsStore, user.id, eventCode);
  });
}
