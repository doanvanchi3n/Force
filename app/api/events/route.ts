import { listPublicEvents } from "../../../src/application/registrations";
import { handle } from "../../../src/infrastructure/http";
import { store } from "../../../src/infrastructure/postgres";
export const dynamic = "force-dynamic";
export async function GET() {
  return handle(async () => listPublicEvents(store));
}
