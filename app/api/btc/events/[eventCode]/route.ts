import { authorizeBtcRequest } from "../../../../../src/infrastructure/btc-guard";
import { handle } from "../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    const { principal, event } = await authorizeBtcRequest(request, (await context.params).eventCode, "read");
    return { principal: { displayName: principal.displayName, role: principal.role }, event };
  });
}
