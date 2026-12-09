import type { Metadata } from "next";
import { BtcUsersView } from "../../../src/ui/BtcUsers";
export const metadata: Metadata = { title: "Người dùng BTC · Force" };
export default function BtcUsersPage() { return <BtcUsersView />; }
