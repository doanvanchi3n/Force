import { summarizeEventWithAi } from "../../../../../src/application/ai";
import { AppError } from "../../../../../src/domain/registration";
import { aiSummaryLimiter } from "../../../../../src/infrastructure/create-limiter";
import { handle } from "../../../../../src/infrastructure/http";
import { store } from "../../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ eventCode: string }> },
) {
  return handle(async () => {
    const retryAfter = aiSummaryLimiter.take();
    if (retryAfter) {
      throw new AppError("RATE_LIMITED", 429, "Bạn đang gọi tóm tắt AI quá nhanh, vui lòng thử lại sau giây lát.", undefined, retryAfter);
    }
    const { eventCode } = await context.params;
    const url = new URL(request.url);
    const forceRefresh = url.searchParams.get("refresh") === "1";
    return summarizeEventWithAi(store, eventCode, { forceRefresh });
  });
}
