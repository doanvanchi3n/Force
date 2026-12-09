import type { Metadata } from "next";
import { BtcCreateEventView } from "../../../../src/ui/BtcCreateEvent";
export const metadata: Metadata = { title: "Tạo sự kiện · Force" };
export default function BtcCreateEventPage() { return <BtcCreateEventView />; }
