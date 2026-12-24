import { authorizeBtc } from "../../../../../../src/application/btc-access";
import { MAX_MATERIAL_FILE_BYTES, parseMaterialMeta, validateUploadedFile } from "../../../../../../src/domain/materials";
import { AppError } from "../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../src/infrastructure/http";
import { materialsStore, removeMaterialFile, toMaterialDto, writeMaterialFile } from "../../../../../../src/infrastructure/materials";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    const { eventCode } = await context.params;
    await authorizeBtc(btcStore, btcToken(request), eventCode, "read");
    const rows = await materialsStore.listForEvent(eventCode, true);
    return {
      materials: rows.map((row) => toMaterialDto(row, { isManager: true, registrationStatus: null })),
    };
  });
}

export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode } = await context.params;
    const { principal } = await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.startsWith("multipart/form-data")) {
      const form = await request.formData();
      const fileEntry = form.get("file");
      if (!(fileEntry instanceof File)) {
        throw new AppError("VALIDATION", 422, "Vui lòng chọn file tài liệu để tải lên.", { file: "Chưa chọn file." });
      }
      if (fileEntry.size > MAX_MATERIAL_FILE_BYTES) {
        throw new AppError("VALIDATION", 422, "File vượt quá giới hạn dung lượng 10 MB.", { file: "Tối đa 10 MB." });
      }
      const bytes = new Uint8Array(await fileEntry.arrayBuffer());
      const validated = validateUploadedFile(fileEntry.name, fileEntry.type || "", bytes.byteLength, bytes.subarray(0, 16));
      const meta = parseMaterialMeta(
        {
          title: String(form.get("title") ?? ""),
          description: String(form.get("description") ?? ""),
          category: String(form.get("category") ?? "slide"),
          sourceType: "file",
          accessLevel: String(form.get("accessLevel") ?? "public"),
          releaseTiming: String(form.get("releaseTiming") ?? "before"),
          published: form.get("published") !== "false",
        },
        { requireSource: false },
      );

      const storageKey = await writeMaterialFile(validated.ext, bytes);
      try {
        const created = await materialsStore.create(eventCode, principal.principalId, meta, {
          storageKey,
          fileName: validated.safeName,
          mimeType: validated.canonicalMime,
          fileSize: bytes.byteLength,
          fileData: bytes,
        });
        return toMaterialDto(created, { isManager: true, registrationStatus: null });
      } catch (err) {
        await removeMaterialFile(storageKey);
        throw err;
      }
    }

    const body = await readJson(request, 16_384);
    const meta = parseMaterialMeta({ ...(body as Record<string, unknown>), sourceType: "link" }, { requireSource: true });
    const created = await materialsStore.create(eventCode, principal.principalId, meta);
    return toMaterialDto(created, { isManager: true, registrationStatus: null });
  }, 201);
}
