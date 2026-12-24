import { requestUnifiedOtp } from "../../../../src/application/platform";
import { AppError } from "../../../../src/domain/registration";
import { btcLimiter } from "../../../../src/infrastructure/create-limiter";
import { checkOwnerRequest, handle, readJson } from "../../../../src/infrastructure/http";
import { mailer } from "../../../../src/infrastructure/mailer";
import { platformStore } from "../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const retryAfter = btcLimiter.take();
    if (retryAfter) {
      throw new AppError("RATE_LIMITED", 429, "Bạn yêu cầu mã quá nhiều lần. Hãy chờ một phút rồi thử lại.", undefined, retryAfter);
    }
    return requestUnifiedOtp(platformStore, mailer, await readJson(request));
  });
}
