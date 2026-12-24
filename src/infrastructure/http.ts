import { randomUUID } from "node:crypto";
import { AppError } from "../domain/registration";

export const noStore = { "Cache-Control": "no-store, private", "X-Content-Type-Options": "nosniff" };

export function errorResponse(error: unknown, requestId: string) {
  const safe =
    error instanceof AppError
      ? error
      : new AppError("TEMPORARY_FAILURE", 503, "Tạm thời không thể xử lý. Hãy thử lại; nếu đã gửi, hãy đối soát cùng lượt gửi.");
  // Chỉ mã an toàn/requestId; không log input, lỗi driver hoặc PII.
  console.error(JSON.stringify({ requestId, code: safe.code }));
  return Response.json(
    {
      code: safe.code,
      message: safe.message,
      ...(safe.fieldErrors ? { fieldErrors: safe.fieldErrors } : {}),
      requestId,
    },
    {
      status: safe.status,
      headers: { ...noStore, ...(safe.retryAfter ? { "Retry-After": String(safe.retryAfter) } : {}) },
    },
  );
}

export async function handle<T>(operation: (requestId: string) => Promise<T>, status = 200) {
  const requestId = randomUUID();
  try {
    return Response.json({ data: await operation(requestId), requestId }, { status, headers: noStore });
  } catch (error) {
    return errorResponse(error, requestId);
  }
}

function isLoopbackHost(hostname: string) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(hostname);
}

function isPrivateLanHost(hostname: string) {
  return (
    isLoopbackHost(hostname) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(hostname)
  );
}

function allowedProductionOrigins(expected: URL): Set<string> {
  const origins = new Set<string>();
  if (expected.protocol === "https:") origins.add(expected.origin);
  for (const raw of (process.env.APP_ORIGINS ?? "").split(",")) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      const u = new URL(trimmed);
      if (u.protocol === "https:") origins.add(u.origin);
    } catch {
      /* ignore invalid entry */
    }
  }
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    const cleaned = host?.trim();
    if (cleaned && /^[a-z0-9.-]+$/i.test(cleaned)) origins.add(`https://${cleaned}`);
  }
  return origins;
}

export function checkOwnerRequest(request: Request, mutation = false) {
  const expected = new URL(process.env.APP_ORIGIN ?? "http://127.0.0.1:3000");
  const loopback = isLoopbackHost(expected.hostname);
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const allowLan = process.env.ALLOW_LAN_ORIGIN === "true";

  // Môi trường dev loopback: cho phép truy cập qua cả localhost và 127.0.0.1 (hoặc cổng khác) nhưng vẫn bắt buộc same-origin chặt.
  if (expected.protocol === "http:" && loopback && host && request.headers.get("sec-fetch-site") !== "cross-site") {
    try {
      const hostUrl = new URL(`http://${host}`);
      if (isLoopbackHost(hostUrl.hostname)) {
        if (mutation) {
          if (!origin) throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
          const originUrl = new URL(origin);
          if (originUrl.protocol !== "http:" || originUrl.host !== host) {
            throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
          }
        } else if (origin !== null) {
          const originUrl = new URL(origin);
          if (originUrl.protocol !== "http:" || originUrl.host !== host) {
            throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
          }
        }
        return false;
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
    }
  }

  // Khi mở chế độ quét QR qua mạng LAN (ALLOW_LAN_ORIGIN=true), vẫn bắt buộc same-origin (origin.host === host) để chống CSRF.
  if (allowLan && host && request.headers.get("sec-fetch-site") !== "cross-site") {
    try {
      const hostUrl = new URL(`http://${host}`);
      if (isPrivateLanHost(hostUrl.hostname)) {
        if (mutation && (!origin || new URL(origin).host !== host)) {
          throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
        }
        if (origin !== null && new URL(origin).host !== host) {
          throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
        }
        return origin?.startsWith("https://") ?? false;
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
    }
  }

  // Production / Vercel HTTPS: hỗ trợ APP_ORIGIN, APP_ORIGINS và domain preview/production của Vercel, luôn bắt buộc same-origin chặt.
  if (host && request.headers.get("sec-fetch-site") !== "cross-site") {
    const trustedOrigins = allowedProductionOrigins(expected);
    const requestOrigin = `https://${host}`;
    if (trustedOrigins.has(requestOrigin)) {
      if (mutation && origin !== requestOrigin) {
        throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
      }
      if (origin !== null && origin !== requestOrigin) {
        throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
      }
      return true;
    }
  }

  if (
    !(expected.protocol === "https:" || (expected.protocol === "http:" && loopback)) ||
    host !== expected.host ||
    (mutation && origin !== expected.origin) ||
    (origin !== null && origin !== expected.origin) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    throw new AppError("FORBIDDEN", 403, "Yêu cầu không hợp lệ.");
  }
  return expected.protocol === "https:";
}

export async function readJson(request: Request, maxBytes = 8_192) {
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw new AppError("VALIDATION", 422, "Yêu cầu cần dữ liệu JSON.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("VALIDATION", 422, "Thiếu thông tin.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new AppError("VALIDATION", 422, "Thông tin quá dài.");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } catch {
    throw new AppError("VALIDATION", 422, "Thông tin không hợp lệ.");
  }
}

type SessionCookie = "force_owner" | "force_btc" | "force_user";
export function sessionToken(request: Request, name: SessionCookie) {
  const values = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${name}=`));
  return values.length === 1 ? values[0].slice(name.length + 1) : null;
}

export function setSessionCookie(
  response: Response,
  name: SessionCookie,
  token: string,
  secure: boolean,
  maxAge = 28_800,
) {
  response.headers.append(
    "Set-Cookie",
    `${name}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? maxAge : 0}${secure ? "; Secure" : ""}`,
  );
}

export const ownerToken = (request: Request) => sessionToken(request, "force_owner");
export const setOwnerCookie = (response: Response, token: string, secure: boolean) =>
  setSessionCookie(response, "force_owner", token, secure);
export const btcToken = (request: Request) => sessionToken(request, "force_btc") ?? sessionToken(request, "force_user");
export const anyStaffToken = btcToken;
export const setBtcCookie = (response: Response, token: string, secure: boolean) =>
  setSessionCookie(response, "force_btc", token, secure);
export const userToken = (request: Request) => sessionToken(request, "force_user");
export const setUserCookie = (response: Response, token: string, secure: boolean) =>
  setSessionCookie(response, "force_user", token, secure, 604_800);
