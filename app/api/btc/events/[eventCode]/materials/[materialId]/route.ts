import { authorizeBtc } from "../../../../../../../src/application/btc-access";
import { MAX_MATERIAL_FILE_BYTES, parseMaterialMeta, validateUploadedFile } from "../../../../../../../src/domain/materials";
import { AppError } from "../../../../../../../src/domain/registration";
import { btcStore } from "../../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, handle, readJson } from "../../../../../../../src/infrastructure/http";
import { materialsStore, removeMaterialFile, toMaterialDto, writeMaterialFile } from "../../../../../../../src/infrastructure/materials";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ eventCode: string; materialId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode, materialId } = await context.params;
    await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    const contentType = request.headers.get("content-type") ?? "";

    if (contentType.startsWith("multipart/form-data")) {
      const form = await request.formData();
      const fileEntry = form.get("file");
      let newFile: { storageKey: string; fileName: string; mimeType: string; fileSize: number; fileData?: Uint8Array } | undefined;
      if (fileEntry instanceof File && fileEntry.size > 0) {
        if (fileEntry.size > MAX_MATERIAL_FILE_BYTES) {
          throw new AppError("VALIDATION", 422, "File vượt quá giới hạn dung lượng 10 MB.", { file: "Tối đa 10 MB." });
        }
        const bytes = new Uint8Array(await fileEntry.arrayBuffer());
        const validated = validateUploadedFile(fileEntry.name, fileEntry.type || "", bytes.byteLength, bytes.subarray(0, 16));
        const storageKey = await writeMaterialFile(validated.ext, bytes);
        newFile = {
          storageKey,
          fileName: validated.safeName,
          mimeType: validated.canonicalMime,
          fileSize: bytes.byteLength,
          fileData: bytes,
        };
      }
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
      try {
        const res = await materialsStore.update(eventCode, materialId, meta, newFile);
        if (!res) {
          if (newFile) await removeMaterialFile(newFile.storageKey);
          throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài liệu này.");
        }
        if (res.oldStorageKey) await removeMaterialFile(res.oldStorageKey);
        return toMaterialDto(res.updated, { isManager: true, registrationStatus: null });
      } catch (err) {
        if (newFile) await removeMaterialFile(newFile.storageKey);
        throw err;
      }
    }

    const body = (await readJson(request, 16_384)) as Record<string, unknown>;
    const existing = await materialsStore.getById(eventCode, materialId);
    if (!existing) throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài liệu này.");
    const nextSourceType = body.sourceType === "file" || body.sourceType === "link" ? body.sourceType : existing.sourceType;
    const meta = parseMaterialMeta(
      {
        title: body.title ?? existing.title,
        description: body.description ?? existing.description,
        category: body.category ?? existing.category,
        sourceType: nextSourceType,
        externalUrl: body.externalUrl ?? existing.externalUrl ?? undefined,
        accessLevel: body.accessLevel ?? existing.accessLevel,
        releaseTiming: body.releaseTiming ?? existing.releaseTiming,
        published: body.published !== undefined ? body.published : existing.published,
      },
      { requireSource: nextSourceType === "link" },
    );
    const res = await materialsStore.update(eventCode, materialId, meta);
    if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài liệu này.");
    if (res.oldStorageKey) await removeMaterialFile(res.oldStorageKey);
    return toMaterialDto(res.updated, { isManager: true, registrationStatus: null });
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ eventCode: string; materialId: string }> },
) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    const { eventCode, materialId } = await context.params;
    await authorizeBtc(btcStore, btcToken(request), eventCode, "edit_event");
    const res = await materialsStore.delete(eventCode, materialId);
    if (!res.deleted) throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài liệu này.");
    await removeMaterialFile(res.storageKey);
    return { deleted: true as const };
  });
}
