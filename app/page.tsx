import { listPublicClubs, listPublicEvents } from "../src/application/registrations";
import { store } from "../src/infrastructure/postgres";
import { ExploreEvents } from "../src/ui/ExploreEvents";

export const dynamic = "force-dynamic";

export default async function Home() {
  let events: Awaited<ReturnType<typeof listPublicEvents>> = [];
  let clubs: Awaited<ReturnType<typeof listPublicClubs>> = [];
  let loadFailed = false;
  try {
    [events, clubs] = await Promise.all([listPublicEvents(store), listPublicClubs(store)]);
  } catch {
    loadFailed = true;
  }
  return <ExploreEvents events={events} clubs={clubs} loadFailed={loadFailed} />;
}
