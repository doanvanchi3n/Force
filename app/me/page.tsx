import type { Metadata } from "next";
import { MyEventsView } from "../../src/ui/MyEventsView";

export const metadata: Metadata = { title: "Sự kiện của tôi · Force" };

export default function MyEventsPage() {
  return <MyEventsView />;
}
