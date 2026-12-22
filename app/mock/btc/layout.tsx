"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMock } from "../../../src/mock/store";
import { Avatar } from "../../../src/mock/ui";

const ROLE_LABEL = { organizer: "Ban tổ chức", collaborator: "Cộng tác viên", participant: "Người tham gia" } as const;

export default function BtcLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { me, users } = useMock();
  // Bản mẫu: chưa chặn quyền; nếu chưa đăng nhập bằng tài khoản BTC thì xem dưới tên quản trị mẫu.
  const staff = me && me.role !== "participant" ? me : users.find((u) => u.id === "u1")!;
  const cur = (href: string, exact = false) => (exact ? path === href : path === href || path.startsWith(`${href}/`)) ? "page" : undefined;
  const onEvents = path.startsWith("/mock/btc/events") && path !== "/mock/btc/events/new";

  return (
    <div className="mk-admin">
      <aside className="mk-side">
        <Link className="mk-logo" href="/mock/btc"><i>F</i>FORCE</Link>
        <div className="mk-side-label">Quản lý</div>
        <nav aria-label="Khu Ban tổ chức">
          <Link href="/mock/btc" aria-current={cur("/mock/btc", true)}><span>📊</span>Tổng quan</Link>
          <Link href="/mock/btc/events" aria-current={onEvents ? "page" : undefined}><span>🗓️</span>Sự kiện</Link>
          <Link href="/mock/btc/events/new" aria-current={cur("/mock/btc/events/new", true)}><span>➕</span>Tạo sự kiện</Link>
          {staff.role === "organizer" && <Link href="/mock/btc/users" aria-current={cur("/mock/btc/users")}><span>👥</span>Người dùng</Link>}
        </nav>
        <div className="mk-side-label">Khác</div>
        <nav aria-label="Liên kết khác"><Link href="/mock"><span>🌐</span>Trang công khai</Link></nav>
        <div className="mk-side-foot">
          <div className="mk-side-promo"><strong>Mẹo</strong>Tạo sự kiện ở chế độ nháp, kiểm tra xem trước rồi mới công bố.</div>
          <div className="mk-side-user"><Avatar name={staff.name} tone={1} /><div><strong>{staff.name}</strong><span>{ROLE_LABEL[staff.role]}</span></div></div>
        </div>
      </aside>
      <main className="mk-admin-main" id="main">
        <div className="mk-admin-top">
          <label className="mk-admin-search" style={{ margin: 0 }}><span aria-hidden>🔎</span><span className="visually-hidden">Tìm nhanh</span><input placeholder="Tìm sự kiện, người tham gia…" /></label>
          <div style={{ display: "flex", gap: 8 }}><button type="button" className="mk-icon-btn" aria-label="Thông báo">🔔</button><Link className="mk-btn sm" href="/mock/btc/events/new">+ Tạo sự kiện</Link></div>
        </div>
        <div className="mk-admin-body">{children}</div>
      </main>
    </div>
  );
}
