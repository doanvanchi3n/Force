import type { ExportSnapshotDto } from "../contracts/export";
import { buildExportSnapshot, type ExportRawRecord } from "../domain/export";
import { authorizeBtc, btcForbidden, type BtcAccessStore, type BtcAuthorization } from "./btc-access";

export type ExportSnapshotRead = {
  snapshotAt: string;
  records: ExportRawRecord[];
};

export interface ExportSnapshotStore {
  readSnapshot(eventCode: string): Promise<ExportSnapshotRead>;
}

/**
 * Chuẩn bị snapshot xuất CSV sau khi đã xác thực phiên và quyền `export` của đúng sự kiện.
 */
export async function prepareExportWithAuth(
  exportStore: ExportSnapshotStore,
  auth: BtcAuthorization,
): Promise<ExportSnapshotDto> {
  if (!auth.event.permissions.includes("export")) throw btcForbidden();
  const raw = await exportStore.readSnapshot(auth.event.eventCode);
  return buildExportSnapshot({
    eventCode: auth.event.eventCode,
    snapshotAt: raw.snapshotAt,
    records: raw.records,
  });
}

export async function prepareExport(
  btcStore: BtcAccessStore,
  exportStore: ExportSnapshotStore,
  token: string | null,
  eventCode: string,
): Promise<ExportSnapshotDto> {
  const auth = await authorizeBtc(btcStore, token, eventCode, "export");
  return prepareExportWithAuth(exportStore, auth);
}
