import { randomUUID } from "node:crypto";
import { exchangeOwnerAccess, logoutOwner } from "../../../../../src/application/owner-access";
import { ownerStore } from "../../../../../src/infrastructure/owner-access";
import { checkOwnerRequest, errorResponse, noStore, ownerToken, readJson, setOwnerCookie } from "../../../../../src/infrastructure/http";
import { ownerLimiter } from "../../../../../src/infrastructure/create-limiter";
import { AppError } from "../../../../../src/domain/registration";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ eventCode: string }> };
export async function POST(request: Request, context: Context) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    const retryAfter = ownerLimiter.take();
    if (retryAfter) throw new AppError("RATE_LIMITED", 429, "Đã đạt giới hạn thử của bản dev. Hãy chờ rồi thử lại mã đang giữ.", undefined, retryAfter);
    const token = await exchangeOwnerAccess(ownerStore, (await context.params).eventCode, await readJson(request), ownerToken(request));
    const response = Response.json({ data: { authenticated: true }, requestId }, { headers: noStore });
    setOwnerCookie(response, token, secure);
    console.info(JSON.stringify({ requestId, action: "exchange_owner_access", result: "success" }));
    return response;
  } catch (error) { return errorResponse(error, requestId); }
}
export async function DELETE(request: Request, context: Context) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    await logoutOwner(ownerStore, (await context.params).eventCode, ownerToken(request));
    const response = Response.json({ data: { authenticated: false }, requestId }, { headers: noStore });
    setOwnerCookie(response, "", secure);
    console.info(JSON.stringify({ requestId, action: "logout_owner", result: "success" }));
    return response;
  } catch (error) { return errorResponse(error, requestId); }
}
