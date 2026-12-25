"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { NotificationItem, UserProfile } from "../contracts/btc-access";
import { ROLE_DEFINITIONS } from "../domain/rbac";
import { AiCampusAssistant } from "./AiCampusAssistant";
import { BellIcon, BuildingIcon, ChevronDownIcon, LogOutIcon, PlusIcon, ShieldIcon, TicketIcon } from "./Icons";
import { PendingLink as Link } from "./PendingLink";
import { avatarInitials, cleanDisplayName, shortDisplayName } from "./PosterUi";

/** Khu BTC, Admin và Mock có khung sidebar riêng theo màu từng vai trò. */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const hideChrome =
    pathname === "/btc" ||
    pathname.startsWith("/btc/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/mock" ||
    pathname.startsWith("/mock/");

  const [me, setMe] = useState<UserProfile | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen && !menuOpen) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (notifOpen && notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setNotifOpen(false);
        setMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen, menuOpen]);

  useEffect(() => {
    if (hideChrome) return;
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!active) return;
        if (body?.data?.authenticated && body.data.profile) {
          setMe(body.data.profile as UserProfile);
          void fetch("/api/me/notifications", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((nb) => {
              if (!active || !nb?.data) return;
              setNotifications((nb.data.notifications ?? []) as NotificationItem[]);
              setUnreadCount(Number(nb.data.unreadCount ?? 0));
            })
            .catch(() => undefined);
        } else {
          setMe(null);
          setNotifications([]);
          setUnreadCount(0);
        }
      })
      .catch(() => {
        if (active) setMe(null);
      })
      .finally(() => {
        if (active) setAuthLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [hideChrome, pathname]);

  async function markAllRead() {
    await fetch("/api/me/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => undefined);
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
  }

  async function logout() {
    setMenuOpen(false);
    setNotifOpen(false);
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => undefined);
    setMe(null);
    router.push("/");
    router.refresh();
  }

  if (hideChrome) {
    return <>{children}</>;
  }

  const current = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)) ? "page" : undefined;

  const hasMultiRoleClub = Boolean(me?.clubs?.some((c) => c.clubStatus !== "suspended"));
  const isClubStaff = me?.role === "organizer" || me?.role === "member" || (me?.role === "participant" && hasMultiRoleClub);
  const isAdmin = me?.role === "admin";
  const nextQuery = pathname && pathname !== "/login" ? `?next=${encodeURIComponent(pathname)}` : "";
  const shortName = me ? shortDisplayName(me.displayName) : "";
  const fullName = me ? cleanDisplayName(me.displayName) : "";
  const roleLabel = me
    ? isAdmin
      ? "Quản trị hệ thống"
      : isClubStaff
        ? me.clubs.length > 0
          ? "Ban quản trị CLB"
          : "Cộng tác viên sự kiện"
        : "Sinh viên"
    : "";

  return (
    <>
      <header className="site-header">
        <div className="site-header-in">
          <Link className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">F</span>
            <span>
              Force <small>Sự kiện sinh viên</small>
            </span>
          </Link>

          <nav className="site-nav-links" aria-label="Điều hướng chính">
            <Link href="/" aria-current={current("/")}>Khám phá</Link>
            <Link href="/clubs" aria-current={current("/clubs")}>Câu lạc bộ</Link>
            {authLoaded && me && (
              <Link href="/me" aria-current={current("/me")}>Vé của tôi</Link>
            )}
          </nav>

          <div className="site-nav-right">
            {authLoaded && !me && (
              <>
                <Link className="nav-ghost" href="/login?tab=register">Đăng ký</Link>
                <Link className="nav-cta" href={`/login${nextQuery}`}>Đăng nhập</Link>
              </>
            )}

            {authLoaded && me && isAdmin && (
              <Link className="role-switch admin" href="/admin">
                <ShieldIcon size={14} /> Quản trị
              </Link>
            )}
            {authLoaded && me && !isAdmin && isClubStaff && (
              <Link className="role-switch club" href="/btc">
                <BuildingIcon size={14} /> Khu CLB
              </Link>
            )}

            {authLoaded && me && (
              <div className="notif-wrap" ref={notifRef}>
                <button
                  type="button"
                  className="notif-btn"
                  aria-label="Thông báo"
                  aria-expanded={notifOpen}
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setMenuOpen(false);
                  }}
                >
                  <BellIcon size={16} />
                  {unreadCount > 0 && <span className="notif-dot">{unreadCount > 9 ? "9+" : unreadCount}</span>}
                </button>
                {notifOpen && (
                  <div className="notif-pop" role="dialog" aria-label="Hộp thông báo">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <strong>Thông báo ({unreadCount})</strong>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          className="btc-link-button"
                          style={{ minHeight: 28, padding: 0, fontSize: ".75rem" }}
                          onClick={() => void markAllRead()}
                        >
                          Đánh dấu đã đọc
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="helper" style={{ margin: "12px 0" }}>Chưa có thông báo nào.</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <div key={n.id} className={`notif-item${n.readAt ? "" : " unread"}`}>
                          <strong style={{ fontSize: ".85rem" }}>{n.title}</strong>
                          <span className="helper" style={{ margin: 0 }}>{n.message}</span>
                          {n.link && (
                            <Link href={n.link} style={{ fontSize: ".75rem" }} onClick={() => setNotifOpen(false)}>
                              Xem chi tiết →
                            </Link>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {authLoaded && me && (
              <div className="account-menu-wrap" ref={menuRef}>
                <button
                  type="button"
                  className="account-trigger"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                >
                  <span className="avatar" aria-hidden="true">{avatarInitials(me.displayName)}</span>
                  <span>{shortName}</span>
                  <ChevronDownIcon size={14} />
                </button>
                {menuOpen && (
                  <div className="account-pop" role="menu">
                    <div className="account-pop-head">
                      <strong>{fullName}</strong>
                      <span className="pop-email">{me.email}</span>
                      <span className={`badge ${isAdmin ? "warning" : isClubStaff ? "" : "neutral"}`} style={{ width: "fit-content", fontSize: ".7rem", padding: "2px 8px" }}>
                        {ROLE_DEFINITIONS[me.role]?.label ? roleLabel : "Thành viên"}
                      </span>
                    </div>
                    <Link href="/me" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <TicketIcon size={15} /> Vé & Hồ sơ của tôi
                    </Link>
                    <Link href="/clubs/register" role="menuitem" onClick={() => setMenuOpen(false)}>
                      <PlusIcon size={15} /> Đề xuất mở CLB mới
                    </Link>
                    {(isClubStaff || isAdmin) && (
                      <Link href="/btc" role="menuitem" onClick={() => setMenuOpen(false)}>
                        <BuildingIcon size={15} /> Không gian Câu lạc bộ
                      </Link>
                    )}
                    {isAdmin && (
                      <Link href="/admin" role="menuitem" onClick={() => setMenuOpen(false)}>
                        <ShieldIcon size={15} /> Cổng Quản trị hệ thống
                      </Link>
                    )}
                    <button type="button" className="pop-logout" role="menuitem" onClick={() => void logout()}>
                      <LogOutIcon size={15} /> Đăng xuất
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      <main id="main">{children}</main>
      <footer>
        <div className="site-footer-in">
          <div>
            <span className="site-footer-logo">FORCE</span>
            <p style={{ margin: "4px 0 0" }}>Nền tảng sự kiện cho câu lạc bộ sinh viên.</p>
          </div>
          <div className="site-footer-links">
            <Link href="/">Khám phá</Link>
            <Link href="/clubs">Câu lạc bộ</Link>
            {authLoaded && !me && (
              <>
                <Link href="/login">Đăng nhập</Link>
                <Link href="/login?tab=register">Đăng ký</Link>
              </>
            )}
            {authLoaded && me && (
              <>
                <Link href="/me">Vé của tôi</Link>
                <Link href="/clubs/register">Đề xuất mở CLB</Link>
              </>
            )}
            {authLoaded && (isClubStaff || isAdmin) && <Link href="/btc">Không gian CLB</Link>}
            {authLoaded && isAdmin && <Link href="/admin">Quản trị hệ thống</Link>}
          </div>
          <p className="site-footer-note">© 2026 Force · Nền tảng quản lý sự kiện đa câu lạc bộ cho sinh viên.</p>
        </div>
      </footer>
      <AiCampusAssistant />
    </>
  );
}
