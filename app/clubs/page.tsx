import { listPublicClubs } from "../../src/application/registrations";
import { store } from "../../src/infrastructure/postgres";
import { ClubsListView } from "../../src/ui/ClubPages";

export const dynamic = "force-dynamic";

export default async function ClubsPage() {
  let clubs: Awaited<ReturnType<typeof listPublicClubs>> = [];
  let loadFailed = false;
  try {
    clubs = await listPublicClubs(store);
  } catch {
    loadFailed = true;
  }
  return <ClubsListView clubs={clubs} loadFailed={loadFailed} />;
}
