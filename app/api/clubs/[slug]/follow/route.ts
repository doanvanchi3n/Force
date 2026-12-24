import { followPublicClub } from "../../../../../src/application/registrations";
import { checkOwnerRequest, handle, readJson } from "../../../../../src/infrastructure/http";
import { store } from "../../../../../src/infrastructure/postgres";
export const dynamic = "force-dynamic";
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => {
    checkOwnerRequest(request, true);
    return followPublicClub(store, (await context.params).slug, await readJson(request));
  });
}
