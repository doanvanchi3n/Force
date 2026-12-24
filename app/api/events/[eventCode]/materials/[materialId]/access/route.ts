import { randomUUID } from "node:crypto";
import { authorizeBtc } from "../../../../../../../src/application/btc-access";
import { sessionHash } from "../../../../../../../src/application/owner-access";
import { getAuthenticatedUser } from "../../../../../../../src/application/platform";
import { evaluateMaterialAccess } from "../../../../../../../src/domain/materials";
import { AppError } from "../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { btcToken, errorResponse, noStore, ownerToken, userToken } from "../../../../../../../src/infrastructure/http";
import { materialsStore, readMaterialFile } from "../../../../../../../src/infrastructure/materials";
import { platformStore } from "../../../../../../../src/infrastructure/platform";

export const dynamic = "force-dynamic";

function contentDisposition(mode: "preview" | "download", fileName: string) {
  const asciiFallback = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  const encoded = encodeURIComponent(fileName);
  const disp = mode === "preview" ? "inline" : "attachment";
  return `${disp}; filename="${asciiFallback || "tai-lieu"}"; filename*=UTF-8''${encoded}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ eventCode: string; materialId: string }> },
) {
  const requestId = randomUUID();
  try {
    const { eventCode, materialId } = await context.params;
    const url = new URL(request.url);
    const mode: "preview" | "download" = url.searchParams.get("mode") === "preview" ? "preview" : "download";

    const row = await materialsStore.getById(eventCode, materialId);
    if (!row) throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài liệu này.");

    const authUser = await getAuthenticatedUser(platformStore, btcStore, userToken(request), btcToken(request)).catch(() => null);
    const isManager = await authorizeBtc(btcStore, btcToken(request), eventCode, "read")
      .then(() => true)
      .catch(() => false);
    const registrationStatus = await materialsStore.findViewerRegistrationStatus(eventCode, {
      userId: authUser?.id ?? null,
      email: authUser?.email ?? null,
      ownerTokenHash: sessionHash(ownerToken(request)),
    });

    const access = evaluateMaterialAccess(row, { startsAt: row.startsAt, endsAt: row.endsAt }, { isManager, registrationStatus });
    if (!access.allowed) {
      throw new AppError("FORBIDDEN", 403, access.reason ?? "Bạn chưa đủ điều kiện truy cập tài liệu này.");
    }

    if (row.sourceType === "link") {
      if (!row.externalUrl) throw new AppError("NOT_FOUND", 404, "Liên kết tài liệu không còn khả dụng.");
      if (!isManager) void materialsStore.incrementDownload(row.id).catch(() => undefined);
      if (url.searchParams.get("redirect") === "1") {
        return Response.redirect(row.externalUrl, 302);
      }
      return Response.json({ data: { redirectUrl: row.externalUrl }, requestId }, { status: 200, headers: noStore });
    }

    if (!row.storageKey || !row.fileName) {
      throw new AppError("NOT_FOUND", 404, "Tệp tài liệu không còn tồn tại trên máy chủ.");
    }
    const bytes = (await materialsStore.readFileData(row.id)) ?? (await readMaterialFile(row.storageKey));
    if (!isManager) void materialsStore.incrementDownload(row.id).catch(() => undefined);

    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        ...noStore,
        "Content-Type": row.mimeType || "application/octet-stream",
        "Content-Length": String(bytes.byteLength),
        "Content-Disposition": contentDisposition(mode, row.fileName),
      },
    });
  } catch (error) {
    return errorResponse(error, requestId);
  }
}
