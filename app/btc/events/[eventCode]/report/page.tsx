import type { Metadata } from "next";
import { BtcReportView } from "../../../../../src/ui/BtcReport";

export const metadata: Metadata = { title: "Báo cáo · Force" };

export default function Page() {
  return <BtcReportView />;
}
