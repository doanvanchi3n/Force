import { randomUUID } from "node:crypto";
import { requestBtcLoginCode } from "../../../../src/application/btc-access";
import { btcStore } from "../../../../src/infrastructure/btc-access";
import { btcLimiter } from "../../../../src/infrastructure/create-limiter";
import { checkOwnerRequest, errorResponse, noStore, readJson } from "../../../../src/infrastructure/http";
import { mailer } from "../../../../src/infrastructure/mailer";
import { AppError } from "../../../../src/domain/registration";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const requestId = randomUUID();
  try {
    checkOwnerRequest(request, true);
    const retryAfter = btcLimiter.take();
    if (retryAfter) throw new AppError("RATE_LIMITED", 429, "Bạn đã thử quá nhiều lần. Hãy chờ rồi thử lại.", undefined, retryAfter);
    const data = await requestBtcLoginCode(btcStore, mailer, await readJson(request));
    // Không log email hoặc mã.
    console.info(JSON.stringify({ requestId, action: "btc_login_code", result: "accepted" }));
    return Response.json({ data, requestId }, { headers: noStore });
  } catch (error) { return errorResponse(error, requestId); }
}
