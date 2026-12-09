import { BtcEventLayout } from "../../../../src/ui/BtcEvent";
/** Khung sự kiện giữ nguyên khi chuyển tab; chỉ nội dung tab thay đổi. */
export default async function BtcEventRouteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ eventCode: string }> }) {
  return <BtcEventLayout eventCode={(await params).eventCode}>{children}</BtcEventLayout>;
}
