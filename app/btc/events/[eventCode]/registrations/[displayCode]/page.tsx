import type { Metadata } from "next";
import { BtcRegistrationDetailView } from "../../../../../../src/ui/BtcEvent";

export const metadata: Metadata = { title: "Chi tiết người đăng ký · Force" };

export default async function Page({ params }: { params: Promise<{ displayCode: string }> }) {
  return <BtcRegistrationDetailView displayCode={(await params).displayCode} />;
}
