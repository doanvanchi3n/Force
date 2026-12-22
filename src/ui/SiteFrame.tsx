"use client";
import { usePathname } from "next/navigation";
import { PendingLink as Link } from "./PendingLink";

/** Khu BTC có khung riêng (sidebar), không lồng trong header/footer công khai của người tham dự. */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // /mock là bản mẫu UI dữ liệu giả, có khung riêng.
  if (pathname === "/btc" || pathname.startsWith("/btc/") || pathname === "/mock" || pathname.startsWith("/mock/")) return <>{children}</>;
  return <><header className="site-header"><Link className="brand" href="/">Force<span>Gặp nhau, làm nên điều mới.</span></Link><span className="header-tag">Không gian sự kiện CLB · <Link href="/btc">Ban tổ chức</Link></span></header><main id="main">{children}</main><footer>© 2026 Force · Nền tảng sự kiện cho câu lạc bộ sinh viên.</footer></>;
}
