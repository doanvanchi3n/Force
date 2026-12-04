import type { Metadata } from "next";
import { BtcWorkspaceView } from "../../../../src/ui/BtcSession";
export const metadata: Metadata = { title: "Không gian BTC · Force" };
export default async function BtcWorkspacePage({ params }: { params: Promise<{ eventCode: string }> }) {
  return <BtcWorkspaceView eventCode={(await params).eventCode} />;
}
