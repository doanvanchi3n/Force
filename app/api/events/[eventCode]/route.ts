import { getEvent } from "../../../../src/application/registrations";
import { store } from "../../../../src/infrastructure/postgres";
import { handle } from "../../../../src/infrastructure/http";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, context: { params: Promise<{ eventCode: string }> }) {
  return handle(async () => getEvent(store, (await context.params).eventCode));
}
