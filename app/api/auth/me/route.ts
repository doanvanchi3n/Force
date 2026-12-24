import { randomUUID } from "node:crypto";
import { logoutBtc } from "../../../../src/application/btc-access";
import { sessionHash } from "../../../../src/application/owner-access";
import { getAuthenticatedUser, updateCurrentUserProfile } from "../../../../src/application/platform";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import {
  btcToken,
  checkOwnerRequest,
  errorResponse,
  handle,
  noStore,
  readJson,
  setBtcCookie,
  setUserCookie,
  userToken,
} from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request);
    const profile = await getAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request));
    return { authenticated: Boolean(profile), profile };
  });
}

export async function PATCH(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const profile = await updateCurrentUserProfile(
      platformStore,
      btcStore,
      userToken(request),
      btcToken(request),
      await readJson(request),
    );
    return { profile };
  });
}

export async function DELETE(request: Request) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    const uHash = sessionHash(userToken(request));
    if (uHash) await platformStore.revokeUserSession(uHash);
    await logoutBtc(btcStore, btcToken(request));
    const response = Response.json({ data: { authenticated: false }, requestId }, { headers: noStore });
    setUserCookie(response, "", secure);
    setBtcCookie(response, "", secure);
    return response;
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
