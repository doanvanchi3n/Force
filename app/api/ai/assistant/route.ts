import { askCampusAssistant } from "../../../../src/application/ai";
import type { AiAssistantRequest } from "../../../../src/contracts/ai";
import { AppError } from "../../../../src/domain/registration";
import { aiChatLimiter } from "../../../../src/infrastructure/create-limiter";
import { checkOwnerRequest, handle, readJson } from "../../../../src/infrastructure/http";
import { store } from "../../../../src/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const retryAfter = aiChatLimiter.take();
    if (retryAfter) {
      throw new AppError("RATE_LIMITED", 429, "Bạn đang hỏi Trợ lý AI quá nhanh, vui lòng thử lại sau ít giây.", undefined, retryAfter);
    }
    const body = (await readJson(request, 12_288)) as Partial<AiAssistantRequest>;
    return askCampusAssistant(store, {
      question: typeof body?.question === "string" ? body.question : "",
      eventCode: typeof body?.eventCode === "string" ? body.eventCode : undefined,
      history: Array.isArray(body?.history) ? body.history : undefined,
    });
  });
}
