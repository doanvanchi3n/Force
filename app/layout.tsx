import { PendingLink as Link } from "../src/ui/PendingLink";
import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "Force · Kết nối qua sự kiện", description: "Bản phát triển Force sử dụng dữ liệu giả." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="vi"><body><a className="skip-link" href="#main">Đến nội dung chính</a><div className="dev-banner">BẢN PHÁT TRIỂN · Chỉ sử dụng dữ liệu hư cấu</div><header className="site-header"><Link className="brand" href="/">Force<span>Gặp nhau, làm nên điều mới.</span></Link><span className="header-tag">Không gian sự kiện CLB · <Link href="/btc">Ban tổ chức</Link></span></header><main id="main">{children}</main><footer>Force · Bản phát triển · Chỉ sử dụng dữ liệu hư cấu.</footer></body></html>;
}
