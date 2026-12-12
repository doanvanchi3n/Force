import { prepareExportWithAuth } from "../../../../../../src/application/export";
import { AppError } from "../../../../../../src/domain/registration";
import { authorizeBtcRequest } from "../../../../../../src/infrastructure/btc-guard";
import { exportLimiter, exportStore } from "../../../../../../src/infrastructure/export";
import { handle, readJson } from "../../../../../../src/infrastructure/http";

export const dynamic = "force-dynamic";

async function validateOptionalEmptyBody(request: Request) {
  const contentLength = request.headers.get("content-length");
  const contentType = request.headers.get("content-type");
  if (!contentType && (!contentLength || contentLength === "0")) {
    const raw = await request.text();
    if (raw.trim() === "") return;
    throw new AppError("VALIDATION", 422, "Yêu cầu cần dữ liệu JSON.");
  }
  const parsed = await readJson(request);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new AppError("VALIDATION", 422, "Dữ liệu yêu cầu không hợp lệ.");
  }
}

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    const auth = await authorizeBtcRequest(request, (await context.params).eventCode, "export", true);
    const retryAfter = exportLimiter.take();
    if (retryAfter !== null) {
      throw new AppError("RATE_LIMITED", 429, "Bạn đang tạo bản xem trước quá nhanh. Hãy thử lại sau ít giây.", undefined, retryAfter);
    }
    await validateOptionalEmptyBody(request);
    const snapshot = await prepareExportWithAuth(exportStore, auth);
    // Log kỹ thuật an toàn theo AD-7 / BR-14: không tên, email, nội dung CSV, secret hay cookie token.
    console.info(JSON.stringify({
      requestId,
      action: "prepare_export",
      result: "ok",
      eventCode: auth.event.eventCode,
      principalId: auth.principal.principalId,
      rowCount: snapshot.rowCount,
      snapshotAt: snapshot.snapshotAt,
    }));
    return snapshot;
  });
}
