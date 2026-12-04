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
export function checkOwnerRequest(request: Request, mutation = false) {
  const expected = new URL(process.env.APP_ORIGIN ?? "http://127.0.0.1:3000");
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(expected.hostname);
  const origin = request.headers.get("origin");
  if (!(expected.protocol === "https:" || (expected.protocol === "http:" && loopback))
    || request.headers.get("host") !== expected.host || (mutation && origin !== expected.origin)
    || (origin !== null && origin !== expected.origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
  }
  return expected.protocol === "https:";
}
export async function readJson(request: Request) {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") throw new AppError("VALIDATION", 422, "Yêu cầu cần dữ liệu JSON.");
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("VALIDATION", 422, "Thiếu thông tin.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 8_192) { await reader.cancel(); throw new AppError("VALIDATION", 422, "Thông tin quá dài."); }
    chunks.push(value);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; }
  catch { throw new AppError("VALIDATION", 422, "Thông tin không hợp lệ."); }
}
type SessionCookie = "force_owner" | "force_btc";
export function sessionToken(request: Request, name: SessionCookie) {
  const values = (request.headers.get("cookie") ?? "").split(";").map((part) => part.trim()).filter((part) => part.startsWith(`${name}=`));
  return values.length === 1 ? values[0].slice(name.length + 1) : null;
}
export function setSessionCookie(response: Response, name: SessionCookie, token: string, secure: boolean) {
  response.headers.set("Set-Cookie", `${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? 28_800 : 0}${secure ? "; Secure" : ""}`);
}
export const ownerToken = (request: Request) => sessionToken(request, "force_owner");
export const setOwnerCookie = (response: Response, token: string, secure: boolean) => setSessionCookie(response, "force_owner", token, secure);
export const btcToken = (request: Request) => sessionToken(request, "force_btc");
export const setBtcCookie = (response: Response, token: string, secure: boolean) => setSessionCookie(response, "force_btc", token, secure);
