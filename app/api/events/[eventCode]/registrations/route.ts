import { createRegistration } from "../../../../../src/application/registrations";
import { store } from "../../../../../src/infrastructure/postgres";
import { handle } from "../../../../../src/infrastructure/http";
import { AppError } from "../../../../../src/domain/registration";
import { createLimiter } from "../../../../../src/infrastructure/create-limiter";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    const origin = request.headers.get("origin");
    // Origin cấu hình cố định; không tin hostname nội bộ Next hoặc X-Forwarded-* từ client.
    const expected = new URL(process.env.APP_ORIGIN ?? "http://127.0.0.1:3000");
    if (!["http:", "https:"].includes(expected.protocol) || (origin && (origin !== expected.origin || request.headers.get("host") !== expected.host)) || request.headers.get("sec-fetch-site") === "cross-site") throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
    const retryAfter = createLimiter.take();
    if (retryAfter) throw new AppError("RATE_LIMITED", 429, "Hệ thống bản thử đang nhận nhiều lượt. Hãy chờ một phút rồi thử lại cùng lượt gửi.", undefined, retryAfter);
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AppError("VALIDATION", 422, "Yêu cầu cần dữ liệu JSON.");
    // Giới hạn stream thực tế, không chỉ tin Content-Length do client khai báo.
    const reader = request.body?.getReader();
    if (!reader) throw new AppError("VALIDATION", 422, "Thiếu thông tin đăng ký.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8_192) { await reader.cancel(); throw new AppError("VALIDATION", 422, "Thông tin đăng ký quá dài."); }
      chunks.push(value);
    }
    let input: unknown;
    try { input = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
    catch { throw new AppError("VALIDATION", 422, "Thông tin đăng ký không hợp lệ."); }
    const result = await createRegistration(store, (await context.params).eventCode, input, requestId);
    console.info(JSON.stringify({ requestId, action: "create_registration", result: "success", registrationId: result.registrationId }));
    return result;
  }, 201);
}
