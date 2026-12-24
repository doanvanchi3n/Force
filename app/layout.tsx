import type { Metadata } from "next";
import { Anton, Be_Vietnam_Pro } from "next/font/google";
import { SiteFrame } from "../src/ui/SiteFrame";
import "./globals.css";
const posterDisplay = Anton({ weight: "400", subsets: ["latin", "vietnamese"], variable: "--poster-display", display: "swap" });
const posterBody = Be_Vietnam_Pro({ weight: ["400", "500", "600", "700", "800"], subsets: ["latin", "vietnamese"], variable: "--poster-body", display: "swap" });
export const metadata: Metadata = { title: "Force · Kết nối qua sự kiện", description: "Force — nền tảng đăng ký và đón tiếp sự kiện CLB." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi" className={`${posterDisplay.variable} ${posterBody.variable}`}><body><a className="skip-link" href="#main">Đến nội dung chính</a><SiteFrame>{children}</SiteFrame></body></html>;
}
