import type { Metadata } from "next";
import { BtcEventListView } from "../../src/ui/BtcSession";
export const metadata: Metadata = { title: "Sự kiện được phân công · Force" };
export default function BtcHomePage() { return <BtcEventListView />; }
