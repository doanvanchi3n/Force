import { randomUUID } from "node:crypto";
import { exchangeBtcAccess, logoutBtc } from "../../../../src/application/btc-access";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcLimiter } from "../../../../src/infrastructure/create-limiter";
import { btcToken, checkOwnerRequest, errorResponse, noStore, readJson, setBtcCookie } from "../../../../src/infrastructure/http";
import { AppError } from "../../../../src/domain/registration";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    const retryAfter = btcLimiter.take();
    if (retryAfter) throw new AppError("RATE_LIMITED", 429, "Đã đạt giới hạn thử đăng nhập của bản dev. Hãy chờ rồi thử lại.", undefined, retryAfter);
    const token = await exchangeBtcAccess(btcStore, await readJson(request), btcToken(request));
    const response = Response.json({ data: { authenticated: true }, requestId }, { headers: noStore });
    setBtcCookie(response, token, secure);
    console.info(JSON.stringify({ requestId, action: "btc_login", result: "success" }));
    return response;
  } catch (error) { return errorResponse(error, requestId); }
}
export async function DELETE(request: Request) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    await logoutBtc(btcStore, btcToken(request));
    const response = Response.json({ data: { authenticated: false }, requestId }, { headers: noStore });
    setBtcCookie(response, "", secure);
    console.info(JSON.stringify({ requestId, action: "btc_logout", result: "success" }));
    return response;
  } catch (error) { return errorResponse(error, requestId); }
}
