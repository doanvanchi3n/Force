import { randomUUID } from "node:crypto";
import { registerWithPassword } from "../../../../src/application/platform";
import { AppError } from "../../../../src/domain/registration";
import { btcLimiter } from "../../../../src/infrastructure/create-limiter";
import {
  checkOwnerRequest,
  errorResponse,
  noStore,
  readJson,
  setBtcCookie,
  setUserCookie,
  userToken,
} from "../../../../src/infrastructure/http";
import { mailer } from "../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    const secure = checkOwnerRequest(request, true);
    const retryAfter = btcLimiter.take();
    if (retryAfter) {
      throw new AppError("RATE_LIMITED", 429, "Bạn thao tác quá nhiều lần. Hãy chờ một phút rồi thử lại.", undefined, retryAfter);
    }
    const { userToken: newUserToken, profile } = await registerWithPassword(
      platformStore,
      mailer,
      await readJson(request),
      userToken(request),
    );
    const response = Response.json({ data: { authenticated: true, profile }, requestId }, { status: 201, headers: noStore });
    setUserCookie(response, newUserToken, secure);
    // Đảm bảo tài khoản sinh viên mới không giữ lại cookie BTC cũ nếu có trên cùng trình duyệt.
    setBtcCookie(response, "", secure);
    console.info(JSON.stringify({ requestId, action: "password_register", role: profile.role, result: "success" }));
    return response;
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
