import type { Metadata } from "next";
import { AdminPortal } from "../../src/ui/AdminPortal";

export const metadata: Metadata = { title: "Quản trị hệ thống · Force" };

export default function AdminPage() {
  return <AdminPortal />;
}
