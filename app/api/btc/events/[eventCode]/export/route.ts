import { randomUUID } from "node:crypto";
import { prepareBtcExport } from "../../../../../../src/application/btc-access";
import { btcStore } from "../../../../../../src/infrastructure/btc-access";
import { btcToken, checkOwnerRequest, errorResponse, handle, noStore } from "../../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  const url = new URL(request.url);
  if (url.searchParams.get("format") === "csv") {
    const requestId = randomUUID();
    try {
      checkOwnerRequest(request);
      const { eventCode } = await context.params;
      const snapshot = await prepareBtcExport(btcStore, btcToken(request), eventCode);
      const safeFile = `${eventCode.replace(/[^a-z0-9-]/gi, "-")}-danh-sach.csv`;
      return new Response(snapshot.csvText, {
        status: 200,
        headers: {
          ...noStore,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${safeFile}"`,
        },
      });
    } catch (error) {
      return errorResponse(error, requestId);
    }
  }
  return handle(async () => {
    checkOwnerRequest(request);
    return prepareBtcExport(btcStore, btcToken(request), (await context.params).eventCode);
  });
}
