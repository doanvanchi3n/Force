import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type pg from "pg";
import type {
  AdminMaterialModerationItem,
  BtcRegistrationStatus,
  EventMaterialDto,
  MaterialAccessLevel,
  MaterialCategory,
  MaterialReleaseTiming,
  MaterialSourceType,
} from "../contracts/btc-access";
import {
  canPreviewMaterial,
  evaluateMaterialAccess,
  MAX_MATERIALS_PER_EVENT,
  type ParsedMaterialMeta,
} from "../domain/materials";
import { AppError } from "../domain/registration";
import { pool } from "./postgres";

const STORAGE_ROOT = path.resolve(
  process.env.MATERIALS_STORAGE_DIR ?? path.join(process.cwd(), ".data", "materials"),
);

function resolveSafeStoragePath(storageKey: string): string {
  const safeKey = path.basename(storageKey);
  if (!safeKey || safeKey !== storageKey || safeKey.includes("..")) {
    throw new AppError("FORBIDDEN", 403, "Đường dẫn tệp không hợp lệ.");
  }
  const full = path.resolve(STORAGE_ROOT, safeKey);
  if (!full.startsWith(STORAGE_ROOT + path.sep)) {
    throw new AppError("FORBIDDEN", 403, "Đường dẫn tệp không hợp lệ.");
  }
  return full;
}

const USE_DB_ONLY_STORAGE = process.env.VERCEL === "1" || process.env.MATERIALS_STORAGE_MODE === "db";

export async function writeMaterialFile(ext: string, data: Uint8Array): Promise<string> {
  const key = `${randomUUID()}.${ext.replace(/[^a-z0-9]/gi, "").slice(0, 10) || "bin"}`;
  if (USE_DB_ONLY_STORAGE) {
    return key;
  }
  await mkdir(STORAGE_ROOT, { recursive: true });
  const target = resolveSafeStoragePath(key);
  await writeFile(target, data);
  return key;
}

export async function readMaterialFile(storageKey: string): Promise<Buffer> {
  const target = resolveSafeStoragePath(storageKey);
  try {
    return await readFile(target);
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      throw new AppError("NOT_FOUND", 404, "Tệp tài liệu không còn tồn tại trên máy chủ.");
    }
    throw err;
  }
}

export async function removeMaterialFile(storageKey: string | null | undefined): Promise<void> {
  if (!storageKey || USE_DB_ONLY_STORAGE) return;
  try {
    await unlink(resolveSafeStoragePath(storageKey));
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
      console.error("Failed to remove material file", (err as Error)?.message);
    }
  }
}

export type StoredMaterialRow = {
  id: string;
  eventId: string;
  eventCode: string;
  eventName: string;
  startsAt: string;
  endsAt: string;
  clubId: string | null;
  clubSlug: string | null;
  title: string;
  description: string;
  category: MaterialCategory;
  sourceType: MaterialSourceType;
  externalUrl: string | null;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  storageKey: string | null;
  accessLevel: MaterialAccessLevel;
  releaseTiming: MaterialReleaseTiming;
  published: boolean;
  hiddenByAdmin: boolean;
  adminNote: string | null;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
};

function mapRow(r: Record<string, unknown>): StoredMaterialRow {
  return {
    id: String(r.id),
    eventId: String(r.event_id),
    eventCode: String(r.public_code),
    eventName: String(r.event_name),
    startsAt: (r.starts_at as Date).toISOString(),
    endsAt: (r.ends_at as Date).toISOString(),
    clubId: r.club_id === null || r.club_id === undefined ? null : String(r.club_id),
    clubSlug: r.club_slug ? String(r.club_slug) : null,
    title: String(r.title),
    description: String(r.description ?? ""),
    category: r.category as MaterialCategory,
    sourceType: r.source_type as MaterialSourceType,
    externalUrl: r.external_url ? String(r.external_url) : null,
    fileName: r.file_name ? String(r.file_name) : null,
    mimeType: r.mime_type ? String(r.mime_type) : null,
    fileSize: r.file_size === null || r.file_size === undefined ? null : Number(r.file_size),
    storageKey: r.storage_key ? String(r.storage_key) : null,
    accessLevel: r.access_level as MaterialAccessLevel,
    releaseTiming: r.release_timing as MaterialReleaseTiming,
    published: Boolean(r.published),
    hiddenByAdmin: Boolean(r.hidden_by_admin),
    adminNote: r.admin_note ? String(r.admin_note) : null,
    downloadCount: Number(r.download_count ?? 0),
    createdAt: (r.created_at as Date).toISOString(),
    updatedAt: (r.updated_at as Date).toISOString(),
  };
}

export function toMaterialDto(
  row: StoredMaterialRow,
  viewer: { isManager: boolean; registrationStatus: BtcRegistrationStatus | null },
  nowMs = Date.now(),
): EventMaterialDto {
  const access = evaluateMaterialAccess(row, { startsAt: row.startsAt, endsAt: row.endsAt }, viewer, nowMs);
  return {
    id: row.id,
    eventCode: row.eventCode,
    clubSlug: row.clubSlug,
    title: row.title,
    description: row.description,
    category: row.category,
    sourceType: row.sourceType,
    externalUrl: access.allowed ? row.externalUrl : null,
    fileName: row.fileName,
    mimeType: row.mimeType,
    fileSize: row.fileSize,
    accessLevel: row.accessLevel,
    releaseTiming: row.releaseTiming,
    published: row.published,
    hiddenByAdmin: row.hiddenByAdmin,
    adminNote: viewer.isManager ? row.adminNote : null,
    downloadCount: row.downloadCount,
    accessible: access.allowed,
    lockReason: access.reason,
    canPreview: access.allowed && canPreviewMaterial(row.sourceType, row.mimeType),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const SELECT_MATERIAL_SQL = `
  SELECT m.id, m.event_id, m.club_id, m.title, m.description, m.category, m.source_type,
    m.external_url, m.file_name, m.mime_type, m.file_size, m.storage_key,
    m.access_level, m.release_timing, m.published, m.hidden_by_admin, m.admin_note,
    m.download_count, m.created_at, m.updated_at,
    e.public_code, e.name AS event_name, e.starts_at, e.ends_at, c.slug AS club_slug
  FROM event_materials m
  JOIN events e ON e.id = m.event_id
  LEFT JOIN clubs c ON c.id = m.club_id
`;

export class PostgresMaterialsStore {
  constructor(private db: pg.Pool = pool) {}

  async listForEvent(eventCode: string, includeUnpublished = false): Promise<StoredMaterialRow[]> {
    const { rows } = await this.db.query(
      `${SELECT_MATERIAL_SQL}
       WHERE e.public_code = $1 ${includeUnpublished ? "" : "AND m.published = true AND m.hidden_by_admin = false"}
       ORDER BY m.created_at DESC, m.id DESC`,
      [eventCode],
    );
    return rows.map((r) => mapRow(r as Record<string, unknown>));
  }

  async getById(eventCode: string, materialId: string): Promise<StoredMaterialRow | null> {
    if (!/^[1-9]\d{0,18}$/.test(materialId)) return null;
    const { rows: [row] } = await this.db.query(
      `${SELECT_MATERIAL_SQL} WHERE e.public_code = $1 AND m.id = $2 LIMIT 1`,
      [eventCode, materialId],
    );
    return row ? mapRow(row as Record<string, unknown>) : null;
  }

  async findViewerRegistrationStatus(
    eventCode: string,
    viewer: { userId?: string | null; email?: string | null; ownerTokenHash?: string | null },
  ): Promise<BtcRegistrationStatus | null> {
    if (viewer.userId || viewer.email) {
      const { rows } = await this.db.query(
        `SELECT r.status FROM registrations r JOIN events e ON e.id = r.event_id
         WHERE e.public_code = $1 AND (
           ($2::bigint IS NOT NULL AND r.user_id = $2::bigint)
           OR ($3::text IS NOT NULL AND r.normalized_email = $3::text)
         )
         ORDER BY CASE r.status
           WHEN 'checked' THEN 0
           WHEN 'registered' THEN 1
           WHEN 'pending_approval' THEN 2
           WHEN 'waitlisted' THEN 3
           WHEN 'rejected' THEN 4
           ELSE 5
         END ASC
         LIMIT 1`,
        [eventCode, viewer.userId ?? null, viewer.email ? viewer.email.trim().toLowerCase() : null],
      );
      if (rows[0]?.status) return rows[0].status as BtcRegistrationStatus;
    }

    if (viewer.ownerTokenHash) {
      const { rows: [row] } = await this.db.query(
        `SELECT r.status
         FROM owner_sessions s
         JOIN registrations r ON r.id = s.registration_id
         JOIN events e ON e.id = r.event_id
         WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > clock_timestamp() AND e.public_code = $2
         LIMIT 1`,
        [viewer.ownerTokenHash, eventCode],
      );
      if (row?.status) return row.status as BtcRegistrationStatus;
    }

    return null;
  }

  async readFileData(materialId: string): Promise<Buffer | null> {
    if (!/^[1-9]\d{0,18}$/.test(materialId)) return null;
    const { rows: [row] } = await this.db.query(
      "SELECT file_data FROM event_materials WHERE id = $1 LIMIT 1",
      [materialId],
    );
    return row?.file_data ? Buffer.from(row.file_data as Buffer) : null;
  }

  async create(
    eventCode: string,
    uploadedBy: string,
    meta: ParsedMaterialMeta,
    file?: { storageKey: string; fileName: string; mimeType: string; fileSize: number; fileData?: Uint8Array },
  ): Promise<StoredMaterialRow> {
    const { rows: [ev] } = await this.db.query(
      `SELECT e.id, e.club_id, (SELECT count(*)::int FROM event_materials m WHERE m.event_id = e.id) AS cnt
       FROM events e WHERE e.public_code = $1`,
      [eventCode],
    );
    if (!ev) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
    if (Number(ev.cnt) >= MAX_MATERIALS_PER_EVENT) {
      throw new AppError("VALIDATION", 422, `Mỗi sự kiện chỉ lưu tối đa ${MAX_MATERIALS_PER_EVENT} tài liệu.`);
    }
    const { rows: [inserted] } = await this.db.query(
      `INSERT INTO event_materials(
         event_id, club_id, title, description, category, source_type,
         external_url, file_name, mime_type, file_size, storage_key, file_data,
         access_level, release_timing, published, uploaded_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
       RETURNING id`,
      [
        ev.id,
        ev.club_id,
        meta.title,
        meta.description,
        meta.category,
        meta.sourceType,
        meta.sourceType === "link" ? meta.externalUrl : null,
        file?.fileName ?? null,
        file?.mimeType ?? null,
        file?.fileSize ?? null,
        file?.storageKey ?? null,
        file?.fileData ? Buffer.from(file.fileData) : null,
        meta.accessLevel,
        meta.releaseTiming,
        meta.published,
        uploadedBy,
      ],
    );
    const created = await this.getById(eventCode, String(inserted.id));
    if (!created) throw new AppError("TEMPORARY_FAILURE", 503, "Không đọc lại được tài liệu vừa tạo.");
    return created;
  }

  async update(
    eventCode: string,
    materialId: string,
    patch: Partial<ParsedMaterialMeta>,
    newFile?: { storageKey: string; fileName: string; mimeType: string; fileSize: number; fileData?: Uint8Array },
  ): Promise<{ updated: StoredMaterialRow; oldStorageKey: string | null } | null> {
    const existing = await this.getById(eventCode, materialId);
    if (!existing) return null;

    const nextSourceType = newFile ? "file" : patch.sourceType ?? existing.sourceType;
    const nextExternalUrl =
      nextSourceType === "link" ? (patch.externalUrl ?? existing.externalUrl) : null;
    const nextFileName =
      nextSourceType === "file" ? (newFile?.fileName ?? existing.fileName) : null;
    const nextMimeType =
      nextSourceType === "file" ? (newFile?.mimeType ?? existing.mimeType) : null;
    const nextFileSize =
      nextSourceType === "file" ? (newFile?.fileSize ?? existing.fileSize) : null;
    const nextStorageKey =
      nextSourceType === "file" ? (newFile?.storageKey ?? existing.storageKey) : null;

    if (nextSourceType === "link" && !nextExternalUrl) {
      throw new AppError("VALIDATION", 422, "Vui lòng nhập đường dẫn tài liệu hợp lệ.");
    }
    if (nextSourceType === "file" && !nextStorageKey) {
      throw new AppError("VALIDATION", 422, "Vui lòng chọn file tải lên.");
    }

    await this.db.query(
      `UPDATE event_materials SET
         title = $2, description = $3, category = $4, source_type = $5,
         external_url = $6, file_name = $7, mime_type = $8, file_size = $9, storage_key = $10,
         file_data = CASE WHEN $14::boolean THEN $15::bytea ELSE CASE WHEN $5 = 'link' THEN NULL ELSE file_data END END,
         access_level = $11, release_timing = $12, published = $13, updated_at = clock_timestamp()
       WHERE id = $1`,
      [
        existing.id,
        patch.title ?? existing.title,
        patch.description ?? existing.description,
        patch.category ?? existing.category,
        nextSourceType,
        nextExternalUrl,
        nextFileName,
        nextMimeType,
        nextFileSize,
        nextStorageKey,
        patch.accessLevel ?? existing.accessLevel,
        patch.releaseTiming ?? existing.releaseTiming,
        patch.published !== undefined ? patch.published : existing.published,
        Boolean(newFile?.fileData),
        newFile?.fileData ? Buffer.from(newFile.fileData) : null,
      ],
    );

    const updated = await this.getById(eventCode, existing.id);
    if (!updated) return null;
    const oldStorageKey =
      existing.storageKey && existing.storageKey !== nextStorageKey ? existing.storageKey : null;
    return { updated, oldStorageKey };
  }

  async delete(eventCode: string, materialId: string): Promise<{ deleted: boolean; storageKey: string | null }> {
    const existing = await this.getById(eventCode, materialId);
    if (!existing) return { deleted: false, storageKey: null };
    await this.db.query("DELETE FROM event_materials WHERE id = $1", [existing.id]);
    return { deleted: true, storageKey: existing.storageKey };
  }

  async incrementDownload(materialId: string): Promise<void> {
    await this.db.query("UPDATE event_materials SET download_count = download_count + 1 WHERE id = $1", [materialId]);
  }

  async adminList(): Promise<AdminMaterialModerationItem[]> {
    const { rows } = await this.db.query(`
      SELECT m.id, m.title, m.category, m.source_type, m.file_name, m.access_level, m.release_timing,
        m.published, m.download_count, m.hidden_by_admin, m.admin_note, m.created_at,
        e.public_code AS event_code, e.name AS event_name, c.name AS club_name
      FROM event_materials m
      JOIN events e ON e.id = m.event_id
      LEFT JOIN clubs c ON c.id = m.club_id
      ORDER BY m.hidden_by_admin DESC, m.created_at DESC LIMIT 80
    `);
    return rows.map((r) => ({
      id: String(r.id),
      eventCode: String(r.event_code),
      eventName: String(r.event_name),
      clubName: r.club_name ? String(r.club_name) : null,
      title: String(r.title),
      category: r.category as MaterialCategory,
      sourceType: r.source_type as MaterialSourceType,
      fileName: r.file_name ? String(r.file_name) : null,
      accessLevel: r.access_level as MaterialAccessLevel,
      releaseTiming: r.release_timing as MaterialReleaseTiming,
      published: Boolean(r.published),
      downloadCount: Number(r.download_count ?? 0),
      hiddenByAdmin: Boolean(r.hidden_by_admin),
      adminNote: r.admin_note ? String(r.admin_note) : null,
      createdAt: (r.created_at as Date).toISOString(),
    }));
  }

  async adminSetHidden(
    adminId: string,
    adminEmail: string,
    materialId: string,
    hidden: boolean,
    note: string | null,
  ): Promise<{ id: string; hiddenByAdmin: boolean } | null> {
    if (!/^[1-9]\d{0,18}$/.test(materialId)) return null;
    const { rows: [mat] } = await this.db.query(
      "SELECT m.id, m.title, e.public_code FROM event_materials m JOIN events e ON e.id = m.event_id WHERE m.id = $1",
      [materialId],
    );
    if (!mat) return null;
    await this.db.query(
      "UPDATE event_materials SET hidden_by_admin = $2, admin_note = $3, updated_at = clock_timestamp() WHERE id = $1",
      [mat.id, hidden, note],
    );
    await this.db.query(
      `INSERT INTO system_audit_logs(actor_id, actor_email, action, target_type, target_id, summary)
       VALUES ($1, $2, $3, 'material', $4, $5)`,
      [
        adminId,
        adminEmail,
        hidden ? "material.hide" : "material.restore",
        String(mat.id),
        `${hidden ? "Ẩn vi phạm" : "Hiện lại"} tài liệu “${mat.title}” (${mat.public_code})${note ? `: ${note}` : ""}.`,
      ],
    );
    return { id: String(mat.id), hiddenByAdmin: hidden };
  }
}

export const materialsStore = new PostgresMaterialsStore();
