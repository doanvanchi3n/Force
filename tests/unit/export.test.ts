import { describe, expect, it, vi } from "vitest";
import { prepareExport, type ExportSnapshotStore } from "../../src/application/export";
import type { BtcAccessStore } from "../../src/application/btc-access";
import { EXPORT_COLUMNS } from "../../src/contracts/export";
import {
  buildExportSnapshot,
  exportFilename,
  formatCsvCell,
  isExportSnapshot,
  mapExportStatusLabel,
  neutralizeFormulaCell,
  serializeExportCsv,
} from "../../src/domain/export";
import { AppError } from "../../src/domain/registration";

describe("US-11 domain: chuẩn hóa CSV và snapshot bất biến", () => {
  it("neutralizeFormulaCell vô hiệu hóa công thức ở đầu chuỗi và sau mọi khoảng trắng dẫn đầu (AC-11.2)", () => {
    expect(neutralizeFormulaCell("=1+1")).toBe("'=1+1");
    expect(neutralizeFormulaCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(neutralizeFormulaCell("-2+3")).toBe("'-2+3");
    expect(neutralizeFormulaCell("@SUM(A1:A2)")).toBe("'@SUM(A1:A2)");
    expect(neutralizeFormulaCell("\t=1+1")).toBe("'\t=1+1");
    expect(neutralizeFormulaCell("\r+1")).toBe("'\r+1");
    expect(neutralizeFormulaCell("   =SUM(A1:A2)")).toBe("'   =SUM(A1:A2)");
    expect(neutralizeFormulaCell(" \t +cmd")).toBe("' \t +cmd");
    expect(neutralizeFormulaCell("\u00A0@import")).toBe("'\u00A0@import");
    expect(neutralizeFormulaCell("\uFEFF-100")).toBe("'\uFEFF-100");

    expect(neutralizeFormulaCell("Nguyễn Minh Anh")).toBe("Nguyễn Minh Anh");
    expect(neutralizeFormulaCell("lan+clb@example.test")).toBe("lan+clb@example.test");
    expect(neutralizeFormulaCell("")).toBe("");
  });

  it("formatCsvCell và serializeExportCsv escape dấu phẩy, ngoặc kép, xuống dòng và giữ Unicode UTF-8 (AC-11.2)", () => {
    expect(formatCsvCell('A, "B"\nC')).toBe('"A, ""B""\nC"');

    const snapshot = buildExportSnapshot({
      eventCode: "force-dev",
      snapshotAt: "2026-12-12T08:00:00.000Z",
      records: [
        {
          displayCode: "FORCE-001",
          name: '  =SUM(A1), "Lan"\nCLB',
          email: "+lan@example.test",
          status: "registered",
        },
        {
          displayCode: "FORCE-002",
          name: "Trần Quốc Bảo",
          email: "bao@example.test",
          status: "checked",
        },
        {
          displayCode: "FORCE-003",
          name: "Lê Thị Cúc",
          email: "cuc@example.test",
          status: "cancelled",
        },
      ],
    });

    expect(snapshot.columns).toEqual(EXPORT_COLUMNS);
    expect(snapshot.columns).toHaveLength(4);
    expect(snapshot.rowCount).toBe(3);

    // Preview rows và CSV dùng cùng bộ chuẩn hóa công thức
    expect(snapshot.rows[0]).toEqual({
      displayCode: "FORCE-001",
      name: '\'  =SUM(A1), "Lan"\nCLB',
      email: "'+lan@example.test",
      statusLabel: "Đã đăng ký",
    });
    expect(snapshot.rows[1].statusLabel).toBe("Đã tham dự");
    expect(snapshot.rows[2].statusLabel).toBe("Đã hủy");

    expect(snapshot.csv).toBe(serializeExportCsv(snapshot.rows));
    expect(snapshot.csv).toBe(
      [
        '"Mã đăng ký","Họ và tên","Email","Trạng thái"',
        '"FORCE-001","\'  =SUM(A1), ""Lan""\nCLB","\'+lan@example.test","Đã đăng ký"',
        '"FORCE-002","Trần Quốc Bảo","bao@example.test","Đã tham dự"',
        '"FORCE-003","Lê Thị Cúc","cuc@example.test","Đã hủy"',
      ].join("\r\n"),
    );
  });

  it("danh sách rỗng chỉ xuất dòng tiêu đề 4 cột (AC-11.3)", () => {
    const snapshot = buildExportSnapshot({
      eventCode: "force-dev",
      snapshotAt: "2026-12-12T08:00:00.000Z",
      records: [],
    });
    expect(snapshot.rowCount).toBe(0);
    expect(snapshot.rows).toEqual([]);
    expect(snapshot.csv).toBe('"Mã đăng ký","Họ và tên","Email","Trạng thái"');
  });

  it("mapExportStatusLabel từ chối trạng thái ngoài 3 giá trị core (chống DX-05 waitlist)", () => {
    expect(mapExportStatusLabel("registered")).toBe("Đã đăng ký");
    expect(mapExportStatusLabel("checked")).toBe("Đã tham dự");
    expect(mapExportStatusLabel("cancelled")).toBe("Đã hủy");
    expect(() => mapExportStatusLabel("waitlist")).toThrow(AppError);
  });

  it("exportFilename tạo tên tệp an toàn", () => {
    expect(exportFilename("force-dev", "2026-12-12T08:05:09.123Z")).toBe(
      "force-force-dev-20261212-080509z.csv",
    );
    expect(exportFilename("Force/Dev 2026!", "invalid")).toBe("force-force-dev-2026-snapshot.csv");
  });

  it("isExportSnapshot kiểm tra chặt runtime DTO", () => {
    const valid = buildExportSnapshot({
      eventCode: "force-dev",
      snapshotAt: "2026-12-12T08:00:00.000Z",
      records: [{ displayCode: "FORCE-001", name: "Lan", email: "lan@example.test", status: "registered" }],
    });
    expect(isExportSnapshot(valid, "force-dev")).toBe(true);
    expect(isExportSnapshot(valid, "other-event")).toBe(false);
    expect(isExportSnapshot({ ...valid, rowCount: 2 }, "force-dev")).toBe(false);
    expect(isExportSnapshot({ ...valid, columns: ["Mã đăng ký"] }, "force-dev")).toBe(false);
    expect(
      isExportSnapshot(
        { ...valid, rows: [{ ...valid.rows[0], statusLabel: "Hàng chờ" }] },
        "force-dev",
      ),
    ).toBe(false);
  });
});

describe("US-11 application: kiểm quyền export trước khi đọc snapshot", () => {
  function fakeBtcStore(permissions: ("read" | "report" | "export")[] | null): BtcAccessStore {
    return {
      principal: vi.fn(async () =>
        permissions === null
          ? null
          : { principalId: "1", displayName: "BTC", email: "btc@example.com", role: "member" as const },
      ),
      event: vi.fn(async () =>
        permissions === null
          ? null
          : {
              eventCode: "force-dev",
              name: "Sự kiện",
              startsAt: "2026-12-12T08:00:00.000Z",
              endsAt: "2026-12-12T10:00:00.000Z",
              timezone: "Asia/Ho_Chi_Minh",
              location: "Hội trường",
              permissions,
            },
      ),
    } as unknown as BtcAccessStore;
  }

  it("chưa đăng nhập trả 401 và không gọi exportStore", async () => {
    const readSnapshot = vi.fn();
    const exportStore: ExportSnapshotStore = { readSnapshot };
    await expect(prepareExport(fakeBtcStore(null), exportStore, null, "force-dev")).rejects.toMatchObject({
      code: "NOT_AUTHENTICATED",
      status: 401,
    });
    expect(readSnapshot).not.toHaveBeenCalled();
  });

  it("chỉ có quyền read/report (thiếu export) trả 403 và không gọi exportStore (AC-11.3)", async () => {
    const readSnapshot = vi.fn();
    const exportStore: ExportSnapshotStore = { readSnapshot };
    const token = "a".repeat(64);
    await expect(
      prepareExport(fakeBtcStore(["read", "report"]), exportStore, token, "force-dev"),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
    expect(readSnapshot).not.toHaveBeenCalled();
  });

  it("có quyền export trả snapshot bất biến từ exportStore (AC-11.1)", async () => {
    const exportStore: ExportSnapshotStore = {
      readSnapshot: vi.fn(async () => ({
        snapshotAt: "2026-12-12T08:00:00.000Z",
        records: [
          { displayCode: "FORCE-001", name: "Nguyễn Lan", email: "lan@example.test", status: "checked" },
        ],
      })),
    };
    const token = "b".repeat(64);
    const snapshot = await prepareExport(fakeBtcStore(["read", "export"]), exportStore, token, "force-dev");
    expect(snapshot.eventCode).toBe("force-dev");
    expect(snapshot.rowCount).toBe(1);
    expect(snapshot.rows[0].statusLabel).toBe("Đã tham dự");
  });
});
