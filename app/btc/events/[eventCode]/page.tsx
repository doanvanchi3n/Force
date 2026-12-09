import type { Metadata } from "next";
import { BtcOverviewView } from "../../../../src/ui/BtcEvent";
export const metadata: Metadata = { title: "Tổng quan sự kiện · Force" };
export default function Page() { return <BtcOverviewView />; }
