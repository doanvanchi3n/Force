"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMock } from "../../../src/mock/store";
import { Avatar } from "../../../src/mock/ui";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const { me } = useMock();
  const path = usePathname();
  const cur = (href: string) => (path === href ? "page" : undefined);
  return (
    <div className="mk-pub">
      <header className="mk-top">
        <div className="mk-top-in">
          <Link className="mk-logo" href="/mock"><i>F</i>FORCE</Link>
          <nav aria-label="Điều hướng chính">
            <Link href="/mock" aria-current={cur("/mock")}>Sự kiện</Link>
            <Link href="/mock/me" aria-current={cur("/mock/me")}>Của tôi</Link>
            <Link className="mk-hide-sm" href="/mock/btc">Ban tổ chức</Link>
            {me ? <Link className="mk-user-chip" href="/mock/me"><Avatar name={me.name} />{me.name.split(" ").slice(-1)[0]}</Link>
              : <Link className="mk-nav-cta" href={`/mock/login?next=${encodeURIComponent(path)}`}>Đăng nhập</Link>}
          </nav>
        </div>
      </header>
      <main className="mk-page" id="main">{children}</main>
      <footer className="mk-foot">
        <div className="mk-foot-in">
          <div><span className="mk-foot-logo">FORCE</span><p>Nền tảng sự kiện cho câu lạc bộ sinh viên.</p></div>
          <div className="mk-foot-links"><Link href="/mock">Sự kiện</Link><Link href="/mock/me">Sự kiện của tôi</Link><Link href="/mock/btc">Ban tổ chức</Link></div>
          <p className="mk-foot-note">© 2026 Force · Bản mẫu giao diện, dữ liệu giả; tải lại trang sẽ về dữ liệu gốc.</p>
        </div>
      </footer>
    </div>
  );
}
