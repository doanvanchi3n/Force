import type { BtcRegistrationRow, BtcRegistrationStatus, BtcSummary } from "../contracts/btc-access";

const STATUS_LABELS: Record<BtcRegistrationStatus, string> = {
  pending_approval: "Chờ duyệt",
  registered: "Đã đăng ký",
  waitlisted: "Hàng chờ",
  checked: "Đã tham dự",
  cancelled: "Đã hủy",
  rejected: "Từ chối",
};

/**
 * BR-12: tổng = registered + checked + cancelled;
 * active = registered + checked; tỷ lệ = round(100 * checked / active), active = 0 -> 0%.
 */
export function computeSummaryMetrics(counts: {
  registered: number;
  checked: number;
  cancelled: number;
  pendingApproval?: number;
  waitlisted?: number;
  rejected?: number;
}): BtcSummary {
  const total = counts.registered + counts.checked + counts.cancelled + (counts.pendingApproval ?? 0) + (counts.waitlisted ?? 0) + (counts.rejected ?? 0);
  const active = counts.registered + counts.checked;
  const attendanceRate = active > 0 ? Math.round((100 * counts.checked) / active) : 0;
  const cancelRate = total > 0 ? Math.round((100 * counts.cancelled) / total) : 0;
  const noShowRate = active > 0 ? Math.round((100 * counts.registered) / active) : 0;
  return {
    total,
    registered: counts.registered,
    checked: counts.checked,
    cancelled: counts.cancelled,
    pendingApproval: counts.pendingApproval ?? 0,
    waitlisted: counts.waitlisted ?? 0,
    rejected: counts.rejected ?? 0,
    active,
    attendanceRate,
    cancelRate,
    noShowRate,
    snapshotAt: new Date().toISOString(),
  };
}

/**
 * BR-13: vô hiệu hóa công thức bảng tính (kể cả sau khoảng trắng đầu dòng),
 * quote/escape dấu nháy kép, dấu phẩy và xuống dòng. Dùng chung cho preview và CSV tải xuống.
 */
export function sanitizeCsvCell(value: string): string {
  const clean = value.replace(/\r\n?/g, "\n").replace(/\0/g, "");
  const formulaSafe = /^[\s]*[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function buildRegistrationCsvSnapshot(rows: BtcRegistrationRow[]): {
  columns: string[];
  tableRows: string[][];
  csvText: string;
} {
  const columns = ["Mã", "Tên", "Email", "Trạng thái"];
  const tableRows = rows.map((row) => [
    row.displayCode,
    row.name,
    row.email,
    STATUS_LABELS[row.status] ?? row.status,
  ]);
  const lines = [columns, ...tableRows].map((cells) => cells.map((cell) => sanitizeCsvCell(cell)).join(","));
  return {
    columns,
    tableRows,
    csvText: `\uFEFF${lines.join("\r\n")}`,
  };
}
