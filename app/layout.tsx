import type { Metadata } from "next";
import { SiteFrame } from "../src/ui/SiteFrame";
import "./globals.css";
export const metadata: Metadata = { title: "Force · Kết nối qua sự kiện", description: "Bản phát triển Force sử dụng dữ liệu giả." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body><a className="skip-link" href="#main">Đến nội dung chính</a><div className="dev-banner">BẢN PHÁT TRIỂN · Chỉ sử dụng dữ liệu hư cấu</div><SiteFrame>{children}</SiteFrame></body></html>;
}
