import type { Metadata } from "next";
import { SiteFrame } from "../src/ui/SiteFrame";
import "./globals.css";
export const metadata: Metadata = { title: "Force · Kết nối qua sự kiện", description: "Force — nền tảng đăng ký và đón tiếp sự kiện CLB." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body><a className="skip-link" href="#main">Đến nội dung chính</a><SiteFrame>{children}</SiteFrame></body></html>;
}
