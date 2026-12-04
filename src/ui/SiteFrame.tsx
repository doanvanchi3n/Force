"use client";
import { usePathname } from "next/navigation";
import { PendingLink as Link } from "./PendingLink";

/** Khu BTC có khung riêng (sidebar), không lồng trong header/footer công khai của người tham dự. */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/btc" || pathname.startsWith("/btc/")) return <>{children}</>;
  return <><header className="site-header"><Link className="brand" href="/">Force<span>Gặp nhau, làm nên điều mới.</span></Link><span className="header-tag">Không gian sự kiện CLB · <Link href="/btc">Ban tổ chức</Link></span></header><main id="main">{children}</main><footer>Force · Bản phát triển · Chỉ sử dụng dữ liệu hư cấu.</footer></>;
}
