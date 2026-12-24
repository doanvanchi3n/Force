import { getPublicClub } from "../../../../src/application/registrations";
import { handle } from "../../../../src/infrastructure/http";
import { store } from "../../../../src/infrastructure/postgres";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  return handle(async () => getPublicClub(store, (await context.params).slug));
}
