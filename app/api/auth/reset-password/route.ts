import { randomUUID } from "node:crypto";
import { resetPasswordWithOtp } from "../../../../src/application/platform";
import { AppError } from "../../../../src/domain/registration";
import { btcLimiter } from "../../../../src/infrastructure/create-limiter";
import {
  btcToken,
  checkOwnerRequest,
  errorResponse,
  noStore,
  readJson,
  setBtcCookie,
  setUserCookie,
  userToken,
} from "../../../../src/infrastructure/http";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    const retryAfter = btcLimiter.take();
    if (retryAfter) {
      throw new AppError("RATE_LIMITED", 429, "Bạn thao tác quá nhiều lần. Hãy chờ rồi thử lại.", undefined, retryAfter);
    }
    const { userToken: newUserToken, btcToken: newBtcToken, profile } = await resetPasswordWithOtp(
      platformStore,
      await readJson(request),
      userToken(request),
      btcToken(request),
    );
    const response = Response.json({ data: { authenticated: true, profile }, requestId }, { headers: noStore });
    setUserCookie(response, newUserToken, secure);
    if (newBtcToken) {
      setBtcCookie(response, newBtcToken, secure);
    } else {
      setBtcCookie(response, "", secure);
    }
    console.info(JSON.stringify({ requestId, action: "password_reset", role: profile.role, result: "success" }));
    return response;
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
