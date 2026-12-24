import type {
  BtcRegistrationStatus,
  MaterialAccessLevel,
  MaterialCategory,
  MaterialReleaseTiming,
  MaterialSourceType,
} from "../contracts/btc-access";
import { AppError } from "./registration";

export const MAX_MATERIAL_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_MATERIALS_PER_EVENT = 30;

export const MATERIAL_CATEGORIES: MaterialCategory[] = ["slide", "document", "worksheet", "recording", "policy", "other"];
export const MATERIAL_ACCESS_LEVELS: MaterialAccessLevel[] = ["public", "registered", "checked_in"];
export const MATERIAL_RELEASE_TIMINGS: MaterialReleaseTiming[] = ["before", "during", "after"];

export const MATERIAL_CATEGORY_LABELS: Record<MaterialCategory, string> = {
  slide: "Slide trình bày",
  document: "Tài liệu tham khảo",
  worksheet: "Bài tập / Worksheet",
  recording: "Bản ghi / Video",
  policy: "Chính sách / Thể lệ",
  other: "Khác",
};

export const MATERIAL_ACCESS_LABELS: Record<MaterialAccessLevel, string> = {
  public: "Công khai",
  registered: "Người đã đăng ký",
  checked_in: "Người đã check-in",
};

export const MATERIAL_RELEASE_LABELS: Record<MaterialReleaseTiming, string> = {
  before: "Trước sự kiện",
  during: "Khi sự kiện bắt đầu",
  after: "Sau khi kết thúc",
};

export const ALLOWED_MATERIAL_EXTENSIONS: Record<string, string[]> = {
  pdf: ["application/pdf"],
  ppt: ["application/vnd.ms-powerpoint", "application/octet-stream"],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/zip", "application/octet-stream"],
  doc: ["application/msword", "application/octet-stream"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/zip", "application/octet-stream"],
  xls: ["application/vnd.ms-excel", "application/octet-stream"],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/zip", "application/octet-stream"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  webp: ["image/webp"],
  txt: ["text/plain", "application/octet-stream"],
  md: ["text/markdown", "text/plain", "application/octet-stream"],
  zip: ["application/zip", "application/x-zip-compressed", "application/octet-stream"],
};

const CANONICAL_MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  zip: "application/zip",
};

export function sanitizeFileName(raw: string): string {
  const base = raw.split(/[/\\]/).pop() ?? "tai-lieu";
  const cleaned = base.replace(/[^\p{L}\p{N}._()\- ]+/gu, "_").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, 140) || "tai-lieu";
}

function fileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx < 0) return "";
  return fileName.slice(idx + 1).toLowerCase();
}

export function validateUploadedFile(
  fileName: string,
  mimeType: string,
  size: number,
  headBytes: Uint8Array,
): { safeName: string; ext: string; canonicalMime: string } {
  const safeName = sanitizeFileName(fileName);
  const ext = fileExtension(safeName);
  if (!ext || !(ext in ALLOWED_MATERIAL_EXTENSIONS)) {
    throw new AppError(
      "VALIDATION",
      422,
      "Định dạng file không được hỗ trợ. Chỉ chấp nhận PDF, PPT/PPTX, DOC/DOCX, XLS/XLSX, PNG/JPG/WEBP, TXT/MD hoặc ZIP.",
      { file: "Chọn file đúng định dạng cho phép." },
    );
  }
  if (!Number.isFinite(size) || size <= 0) {
    throw new AppError("VALIDATION", 422, "File tải lên đang rỗng hoặc không hợp lệ.", {
      file: "Chọn file có dung lượng lớn hơn 0 byte.",
    });
  }
  if (size > MAX_MATERIAL_FILE_BYTES) {
    throw new AppError("VALIDATION", 422, "File vượt quá giới hạn dung lượng 10 MB.", {
      file: "Dung lượng tối đa là 10 MB.",
    });
  }

  const normalizedMime = mimeType.split(";")[0].trim().toLowerCase();
  const allowedMimes = ALLOWED_MATERIAL_EXTENSIONS[ext];
  if (normalizedMime && !allowedMimes.includes(normalizedMime)) {
    throw new AppError("VALIDATION", 422, "Loại nội dung (MIME type) không khớp với phần mở rộng của file.", {
      file: "File không hợp lệ.",
    });
  }

  // Magic-byte verification for common binary formats
  const b = headBytes;
  if (ext === "pdf") {
    const isPdf = b.length >= 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // %PDF
    if (!isPdf) {
      throw new AppError("VALIDATION", 422, "Nội dung file không phải định dạng PDF hợp lệ.", { file: "File PDF không hợp lệ." });
    }
  } else if (ext === "png") {
    const isPng = b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    if (!isPng) {
      throw new AppError("VALIDATION", 422, "Nội dung file không phải ảnh PNG hợp lệ.", { file: "File PNG không hợp lệ." });
    }
  } else if (ext === "jpg" || ext === "jpeg") {
    const isJpeg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    if (!isJpeg) {
      throw new AppError("VALIDATION", 422, "Nội dung file không phải ảnh JPEG hợp lệ.", { file: "File JPEG không hợp lệ." });
    }
  } else if (ext === "webp") {
    const isRiff = b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46;
    const isWebp = b.length >= 12 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
    if (!isRiff || !isWebp) {
      throw new AppError("VALIDATION", 422, "Nội dung file không phải ảnh WEBP hợp lệ.", { file: "File WEBP không hợp lệ." });
    }
  } else if (ext === "zip" || ext === "pptx" || ext === "docx" || ext === "xlsx") {
    const isZip = b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07);
    if (!isZip) {
      throw new AppError("VALIDATION", 422, "Nội dung file Office/ZIP không hợp lệ.", { file: "File không hợp lệ." });
    }
  }

  return { safeName, ext, canonicalMime: CANONICAL_MIME_BY_EXT[ext] ?? "application/octet-stream" };
}

export function canPreviewMaterial(sourceType: MaterialSourceType, mimeType: string | null): boolean {
  if (sourceType !== "file" || !mimeType) return false;
  const base = mimeType.split(";")[0].trim().toLowerCase();
  return base === "application/pdf" || base.startsWith("image/") || base === "text/plain" || base === "text/markdown";
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round((bytes / 1024) * 10) / 10} KB`;
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
}

export type ParsedMaterialMeta = {
  title: string;
  description: string;
  category: MaterialCategory;
  sourceType: MaterialSourceType;
  externalUrl: string | null;
  accessLevel: MaterialAccessLevel;
  releaseTiming: MaterialReleaseTiming;
  published: boolean;
};

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function parseMaterialMeta(input: unknown, opts?: { requireSource?: boolean }): ParsedMaterialMeta {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError("VALIDATION", 422, "Thông tin tài liệu không hợp lệ.");
  }
  const rec = input as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const title = typeof rec.title === "string" ? rec.title.trim().replace(/\s+/g, " ") : "";
  if (title.length < 2 || title.length > 160) {
    fieldErrors.title = "Tên tài liệu cần từ 2 đến 160 ký tự.";
  }

  const description = typeof rec.description === "string" ? rec.description.trim().slice(0, 1000) : "";

  const category = typeof rec.category === "string" && MATERIAL_CATEGORIES.includes(rec.category as MaterialCategory)
    ? (rec.category as MaterialCategory)
    : "document";

  const sourceType: MaterialSourceType = rec.sourceType === "file" ? "file" : "link";

  let externalUrl: string | null = null;
  if (sourceType === "link" && opts?.requireSource !== false) {
    const rawUrl = typeof rec.externalUrl === "string" ? rec.externalUrl.trim() : "";
    if (!rawUrl || !isSafeHttpUrl(rawUrl) || rawUrl.length > 600) {
      fieldErrors.externalUrl = "Nhập đường dẫn hợp lệ bắt đầu bằng http:// hoặc https://.";
    } else {
      externalUrl = rawUrl;
    }
  } else if (typeof rec.externalUrl === "string" && rec.externalUrl.trim()) {
    const rawUrl = rec.externalUrl.trim();
    if (!isSafeHttpUrl(rawUrl) || rawUrl.length > 600) {
      fieldErrors.externalUrl = "Đường dẫn không hợp lệ.";
    } else {
      externalUrl = rawUrl;
    }
  }

  const accessLevel =
    typeof rec.accessLevel === "string" && MATERIAL_ACCESS_LEVELS.includes(rec.accessLevel as MaterialAccessLevel)
      ? (rec.accessLevel as MaterialAccessLevel)
      : "public";

  const releaseTiming =
    typeof rec.releaseTiming === "string" && MATERIAL_RELEASE_TIMINGS.includes(rec.releaseTiming as MaterialReleaseTiming)
      ? (rec.releaseTiming as MaterialReleaseTiming)
      : "before";

  const published = rec.published === undefined ? true : Boolean(rec.published);

  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError("VALIDATION", 422, Object.values(fieldErrors)[0], fieldErrors);
  }

  return {
    title,
    description,
    category,
    sourceType,
    externalUrl,
    accessLevel,
    releaseTiming,
    published,
  };
}

export type MaterialAccessResult = {
  allowed: boolean;
  reason: string | null;
};

export function evaluateMaterialAccess(
  material: {
    published: boolean;
    hiddenByAdmin: boolean;
    accessLevel: MaterialAccessLevel;
    releaseTiming: MaterialReleaseTiming;
  },
  eventTimes: { startsAt: string; endsAt: string },
  viewer: { isManager: boolean; registrationStatus: BtcRegistrationStatus | null },
  nowMs: number = Date.now(),
): MaterialAccessResult {
  if (viewer.isManager) {
    return { allowed: true, reason: null };
  }
  if (!material.published || material.hiddenByAdmin) {
    return { allowed: false, reason: "Tài liệu hiện không khả dụng." };
  }

  const startsMs = Date.parse(eventTimes.startsAt);
  const endsMs = Date.parse(eventTimes.endsAt);

  if (material.releaseTiming === "during" && Number.isFinite(startsMs) && nowMs < startsMs) {
    return { allowed: false, reason: "Tài liệu sẽ mở khi sự kiện bắt đầu." };
  }
  if (material.releaseTiming === "after" && Number.isFinite(endsMs) && nowMs < endsMs) {
    return { allowed: false, reason: "Tài liệu sẽ mở sau khi sự kiện kết thúc." };
  }

  if (material.accessLevel === "public") {
    return { allowed: true, reason: null };
  }

  const st = viewer.registrationStatus;
  if (material.accessLevel === "registered") {
    if (st === "registered" || st === "checked") return { allowed: true, reason: null };
    if (st === "cancelled") {
      return { allowed: false, reason: "Bạn đã hủy đăng ký nên quyền truy cập tài liệu này đã bị thu hồi." };
    }
    if (st === "pending_approval") {
      return { allowed: false, reason: "Đăng ký đang chờ Ban tổ chức duyệt." };
    }
    if (st === "waitlisted") {
      return { allowed: false, reason: "Bạn đang ở hàng chờ, tài liệu chỉ mở cho người đăng ký chính thức." };
    }
    if (st === "rejected") {
      return { allowed: false, reason: "Đăng ký không được duyệt nên không thể truy cập tài liệu này." };
    }
    return { allowed: false, reason: "Chỉ người đã đăng ký hợp lệ mới truy cập được tài liệu này." };
  }

  // checked_in
  if (st === "checked") return { allowed: true, reason: null };
  if (st === "registered") {
    return { allowed: false, reason: "Tài liệu dành riêng cho người đã check-in tham dự sự kiện." };
  }
  if (st === "cancelled") {
    return { allowed: false, reason: "Bạn đã hủy đăng ký nên không thể truy cập tài liệu này." };
  }
  return { allowed: false, reason: "Chỉ người đã check-in tham dự thực tế mới truy cập được tài liệu này." };
}
