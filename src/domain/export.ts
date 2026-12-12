import {
  EXPORT_COLUMNS,
  type ExportRowDto,
  type ExportSnapshotDto,
  type ExportStatusLabel,
} from "../contracts/export";
import { AppError } from "./registration";

export type ExportRawRecord = {
  displayCode: string;
  name: string;
  email: string;
  status: string;
};

export const EXPORT_STATUS_LABELS: Readonly<Record<"registered" | "checked" | "cancelled", ExportStatusLabel>> = {
  registered: "Đã đăng ký",
  checked: "Đã tham dự",
  cancelled: "Đã hủy",
};

const VALID_STATUS_LABELS = new Set<string>(Object.values(EXPORT_STATUS_LABELS));
const LEADING_WHITESPACE = /^[\p{White_Space}\uFEFF]+/u;
const FORMULA_TRIGGERS = new Set(["=", "+", "-", "@", "\t", "\r"]);

/**
 * Vô hiệu hóa công thức bảng tính theo BR-13 / AC-11.2:
 * Nếu giá trị bắt đầu bằng =, +, -, @, \t, \r (kể cả sau khoảng trắng dẫn đầu),
 * thêm dấu nháy đơn dẫn đầu để vô hiệu thực thi công thức trên cùng dữ liệu cho cả preview và CSV.
 */
export function neutralizeFormulaCell(raw: string): string {
  if (raw.length === 0) return raw;
  const first = raw[0];
  if (FORMULA_TRIGGERS.has(first)) return `'${raw}`;
  const trimmed = raw.replace(LEADING_WHITESPACE, "");
  if (trimmed.length > 0 && FORMULA_TRIGGERS.has(trimmed[0])) return `'${raw}`;
  return raw;
}

/**
 * Thoát và bọc ô CSV theo RFC 4180: nhân đôi dấu ngoặc kép và bọc trong "...".
 */
export function formatCsvCell(safeValue: string): string {
  return `"${safeValue.replaceAll('"', '""')}"`;
}

export function mapExportStatusLabel(status: string): ExportStatusLabel {
  if (status === "registered" || status === "checked" || status === "cancelled") {
    return EXPORT_STATUS_LABELS[status];
  }
  throw new AppError("TEMPORARY_FAILURE", 503, "Dữ liệu trạng thái hồ sơ không hợp lệ.");
}

export function toExportRow(record: ExportRawRecord): ExportRowDto {
  return {
    displayCode: neutralizeFormulaCell(record.displayCode),
    name: neutralizeFormulaCell(record.name),
    email: neutralizeFormulaCell(record.email),
    statusLabel: mapExportStatusLabel(record.status),
  };
}

/**
 * Serialize danh sách dòng đã chuẩn hóa thành nội dung CSV UTF-8 (CRLF, 4 cột core).
 * Danh sách rỗng chỉ xuất dòng tiêu đề.
 */
export function serializeExportCsv(rows: readonly ExportRowDto[]): string {
  const headerLine = EXPORT_COLUMNS.map(formatCsvCell).join(",");
  if (rows.length === 0) return headerLine;
  const dataLines = rows.map((row) =>
    [row.displayCode, row.name, row.email, row.statusLabel].map(formatCsvCell).join(","),
  );
  return [headerLine, ...dataLines].join("\r\n");
}

/**
 * Tạo snapshot xuất báo cáo bất biến: preview (`rows`) và tệp (`csv`) dùng cùng bộ chuẩn hóa/serializer.
 */
export function buildExportSnapshot(input: {
  eventCode: string;
  snapshotAt: string;
  records: readonly ExportRawRecord[];
}): ExportSnapshotDto {
  const rows = input.records.map(toExportRow);
  return {
    eventCode: input.eventCode,
    snapshotAt: input.snapshotAt,
    rowCount: rows.length,
    columns: EXPORT_COLUMNS,
    rows,
    csv: serializeExportCsv(rows),
  };
}

/**
 * Tạo tên tệp tải về an toàn từ mã sự kiện và mốc snapshotAt.
 */
export function exportFilename(eventCode: string, snapshotAt: string): string {
  const safeEvent = eventCode.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "event";
  const parsed = new Date(snapshotAt);
  const stamp = Number.isNaN(parsed.getTime())
    ? "snapshot"
    : parsed.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z").replace("T", "-").toLowerCase();
  return `force-${safeEvent}-${stamp}.csv`;
}

/**
 * Kiểm tra runtime cấu trúc ExportSnapshotDto ở client trước khi hiển thị/tải.
 */
export function isExportSnapshot(value: unknown, expectedEventCode: string): value is ExportSnapshotDto {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  if (
    row.eventCode !== expectedEventCode ||
    typeof row.snapshotAt !== "string" ||
    Number.isNaN(Date.parse(row.snapshotAt)) ||
    !Number.isSafeInteger(row.rowCount) ||
    (row.rowCount as number) < 0 ||
    typeof row.csv !== "string" ||
    !Array.isArray(row.columns) ||
    row.columns.length !== EXPORT_COLUMNS.length ||
    !row.columns.every((col, index) => col === EXPORT_COLUMNS[index]) ||
    !Array.isArray(row.rows) ||
    row.rows.length !== row.rowCount
  ) {
    return false;
  }
  return row.rows.every((item) => {
    if (!item || typeof item !== "object") return false;
    const cell = item as Record<string, unknown>;
    return (
      typeof cell.displayCode === "string" &&
      typeof cell.name === "string" &&
      typeof cell.email === "string" &&
      typeof cell.statusLabel === "string" &&
      VALID_STATUS_LABELS.has(cell.statusLabel)
    );
  });
}
