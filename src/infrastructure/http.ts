import { randomUUID } from "node:crypto";
import { AppError } from "../domain/registration";
export const noStore = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };
export function errorResponse(error: unknown, requestId: string) {
  const safe = error instanceof AppError ? error : new AppError("TEMPORARY_FAILURE", 503, "Tạm thời không thể xử lý. Hãy thử lại; nếu đã gửi, hãy đối soát cùng lượt gửi.");
  // Chỉ mã an toàn/requestId; không log input, lỗi driver hoặc PII.
  console.error(JSON.stringify({ requestId, code: safe.code }));
  return Response.json({ code: safe.code, message: safe.message, ...(safe.fieldErrors ? { fieldErrors: safe.fieldErrors } : {}), requestId }, { status: safe.status, headers: { ...noStore, ...(safe.retryAfter ? { "Retry-After": String(safe.retryAfter) } : {}) } });
}
export async function handle<T>(operation: (requestId: string) => Promise<T>, status = 200) {
  const requestId = randomUUID();
  try { return Response.json({ data: await operation(requestId), requestId }, { status, headers: noStore }); }
  catch (error) { return errorResponse(error, requestId); }
}
