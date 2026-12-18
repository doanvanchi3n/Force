export const EXPORT_COLUMNS = [
  "Mã đăng ký",
  "Họ và tên",
  "Email",
  "Trạng thái",
] as const;

export type ExportColumn = (typeof EXPORT_COLUMNS)[number];

export type ExportStatusLabel = "Đã đăng ký" | "Đã tham dự" | "Đã hủy";

export type ExportRowDto = {
  displayCode: string;
  name: string;
  email: string;
  statusLabel: ExportStatusLabel;
};

export type ExportSnapshotDto = {
  eventCode: string;
  snapshotAt: string;
  rowCount: number;
  columns: readonly ["Mã đăng ký", "Họ và tên", "Email", "Trạng thái"];
  rows: ExportRowDto[];
  csv: string;
};
