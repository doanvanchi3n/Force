import { getOwnRegistration } from "../../../../../src/application/owner-access";
import { ownerStore } from "../../../../../src/infrastructure/owner-access";
import { checkOwnerRequest, handle, ownerToken } from "../../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request);
    return getOwnRegistration(ownerStore, (await context.params).eventCode, ownerToken(request));
  });
}
