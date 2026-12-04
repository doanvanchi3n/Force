import { cancelOwnRegistration } from "../../../../../../src/application/owner-access";
import { ownerStore } from "../../../../../../src/infrastructure/owner-access";
import { checkOwnerRequest, handle, ownerToken, readJson } from "../../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async (requestId) => {
    checkOwnerRequest(request, true);
    const result = await cancelOwnRegistration(ownerStore, (await context.params).eventCode, ownerToken(request), await readJson(request), requestId);
    // Chỉ mã/ID nội bộ, không PII hoặc token.
    console.info(JSON.stringify({ requestId, action: "cancel_registration", result: "success", registrationId: result.registrationId }));
    return result;
  });
}
