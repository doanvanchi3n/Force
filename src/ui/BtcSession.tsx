"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  BTC_PERMISSIONS,
  type BtcDashboardData,
  type BtcEvent,
  type BtcEventList,
  type BtcPermission,
  type BtcPrincipal,
  type BtcSummary,
  type BtcWorkspace,
} from "../contracts/btc-access";
import { isBtcPermission, isBtcRole } from "../domain/btc-access";
import { hasGlobalCapability, PERMISSION_DEFINITIONS, roleBadgeLabel } from "../domain/rbac";
import {
  ArrowRightIcon,
  BuildingIcon,
  CalendarIcon,
  CheckIcon,
  GlobeIcon,
  LayoutDashboardIcon,
  LockIcon,
  PlusIcon,
  ShieldIcon,
} from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { EmptyState, LoadingSkeleton } from "./UiPrimitives";

export const permissionLabels: Record<BtcPermission, string> = Object.fromEntries(
  BTC_PERMISSIONS.map((p) => [p, PERMISSION_DEFINITIONS[p].label]),
) as Record<BtcPermission, string>;

function isEvent(value: unknown): value is BtcEvent {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.eventCode === "string" &&
    typeof row.name === "string" &&
    typeof row.startsAt === "string" &&
    typeof row.endsAt === "string" &&
    typeof row.timezone === "string" &&
    typeof row.location === "string" &&
    Array.isArray(row.permissions) &&
    row.permissions.every(isBtcPermission)
  );
}

function hasPrincipal(value: Record<string, unknown>) {
  const principal = value.principal as Record<string, unknown> | undefined;
  return typeof principal?.displayName === "string" && typeof principal.email === "string" && isBtcRole(principal.role);
}

export function isEventList(value: unknown): value is BtcEventList {
  return (
    !!value &&
    typeof value === "object" &&
    hasPrincipal(value as Record<string, unknown>) &&
    Array.isArray((value as BtcEventList).events) &&
    (value as BtcEventList).events.every(isEvent)
  );
}

export function isSummary(value: unknown): value is BtcSummary {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["total", "registered", "checked", "cancelled"].every(
    (key) => Number.isSafeInteger(row[key]) && (row[key] as number) >= 0,
  );
}

export function isWorkspace(value: unknown, eventCode: string): value is BtcWorkspace {
  if (!value || typeof value !== "object" || !hasPrincipal(value as Record<string, unknown>)) return false;
  const event: unknown = (value as Record<string, unknown>).event;
  if (!isEvent(event) || event.eventCode !== eventCode) return false;
  const detail = event as unknown as Record<string, unknown>;
  return typeof detail.description === "string" && typeof detail.acceptingRegistrations === "boolean";
}

type Failure = "forbidden" | "unavailable" | "logout_failed";
const failureText: Record<Failure, [string, string]> = {
  forbidden: [
    "Không có quyền với sự kiện này",
    "Tài khoản BTC hiện tại chưa được phân công sự kiện hoặc không có quyền thực hiện thao tác này. Không có dữ liệu nào được hiển thị.",
  ],
  unavailable: [
    "Chưa tải được dữ liệu",
    "Chưa đọc được từ máy chủ. Kiểm tra kết nối rồi bấm “Đọc lại”; dữ liệu cũ không được giữ lại như dữ liệu mới.",
  ],
  logout_failed: ["Chưa xác định kết quả đăng xuất", "Hãy thử lại để bảo đảm phiên được thu hồi."],
};

/** Đọc một tài nguyên BTC. 401 → bỏ dữ liệu và chuyển về đăng nhập; 403 → bỏ dữ liệu. */
export function useBtcResource<T>(url: string, accept: (value: unknown) => value is T, { keepOnError = false } = {}) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(true);
  const current = useRef<AbortController | null>(null);
  const blocked = useRef(false);

  const leave = useCallback(
    (reason: "expired" | "logged_out") => {
      blocked.current = true;
      current.current?.abort();
      current.current = null;
      setData(null);
      setFailure(null);
      setLeaving(true);
      router.replace(`/btc/login?reason=${reason}`);
    },
    [router],
  );

  const load = useCallback(async () => {
    if (blocked.current || !url) {
      setBusy(false);
      return;
    }
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    setBusy(true);
    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (current.current !== controller || blocked.current) return;
      if (response.status === 401) leave("expired");
      else if (response.status === 403) {
        setData(null);
        setFailure("forbidden");
      } else if (!response.ok || !accept(body?.data)) {
        throw new Error("Unavailable");
      } else {
        setFailure(null);
        setData(body.data);
      }
    } catch {
      if (current.current === controller) {
        if (!keepOnError) setData(null);
        setFailure("unavailable");
      }
    } finally {
      window.clearTimeout(timeout);
      if (current.current === controller) setBusy(false);
    }
  }, [url, accept, leave, keepOnError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Đọc phiên cookie sau hydration.
    void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      current.current?.abort();
      current.current = null;
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  async function logout() {
    if (blocked.current) return;
    blocked.current = true;
    current.current?.abort();
    current.current = null;
    setBusy(true);
    setFailure(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch("/api/btc/session", { method: "DELETE", cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (!response.ok || body?.data?.authenticated !== false) throw new Error("Logout failed");
      blocked.current = false;
      leave("logged_out");
    } catch {
      blocked.current = false;
      setFailure("logout_failed");
    } finally {
      window.clearTimeout(timeout);
      setBusy(false);
    }
  }

  return { data, failure, busy, leaving, reload: load, logout };
}

export function FailureNotice({ failure }: { failure: Failure }) {
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => {
    summary.current?.focus();
  }, [failure]);
  const [title, text] = failureText[failure];
  return (
    <div ref={summary} tabIndex={-1} role="alert" aria-labelledby="btc-failure-title" className="notice warning">
      <h2 id="btc-failure-title">{title}</h2>
      <p>{text}</p>
      {failure === "forbidden" && (
        <p>
          <Link className="button secondary" href="/btc">
            Về danh sách sự kiện
          </Link>
        </p>
      )}
    </div>
  );
}

export function eventTime(event: BtcEvent) {
  const day = new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: event.timezone,
  });
  const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: event.timezone });
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  const sameDay = day.format(start) === day.format(end);
  const text = `${day.format(start)} · ${time.format(start)}–${sameDay ? time.format(end) : `${time.format(end)} ${day.format(end)}`}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function isPast(event: BtcEvent) {
  return Date.parse(event.endsAt) < Date.now();
}

function ordered(events: BtcEvent[]) {
  const upcoming = events.filter((event) => !isPast(event)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const past = events.filter(isPast).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  return [...upcoming, ...past];
}

function eventDay(event: BtcEvent) {
  const parts = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "short", timeZone: event.timezone }).formatToParts(
    new Date(event.startsAt),
  );
  return {
    day: parts.find((part) => part.type === "day")?.value ?? "",
    month: parts.find((part) => part.type === "month")?.value ?? "",
  };
}

export function initials(name: string) {
  const cleaned = name.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim() || name.trim();
  return (
    (cleaned.match(/\p{L}+/gu) ?? [])
      .filter((part) => part !== "BTC")
      .slice(-2)
      .map((part) => [...part][0])
      .join("")
      .toUpperCase() || "BTC"
  );
}

export type NavItem = { label: string; icon: ReactNode; href?: string; current?: boolean };
type ShellProps = {
  principal?: BtcPrincipal;
  event?: BtcEvent;
  nav?: NavItem[];
  area?: "dashboard" | "events" | "create" | "clubs" | "users";
  crumbs: { label: string; href?: string }[];
  busy: boolean;
  onReload?: () => void;
  onLogout?: () => void;
  children: React.ReactNode;
};

/** Khung quản trị CLB (sidebar tím chàm đậm #1B1A4B) hoặc Admin khi ở /btc/users (sidebar đen #11131A). */
export function BtcShell({ principal, event, nav, area, crumbs, busy, onReload, onLogout, children }: ShellProps) {
  const canCreate = principal
    ? hasGlobalCapability(principal.role, "create_event") || Boolean(principal.canCreateEvent)
    : false;
  const canManageUsers = principal ? hasGlobalCapability(principal.role, "manage_users") : false;
  const showClubMenu = principal
    ? principal.role === "admin" || principal.role === "organizer" || Boolean(principal.hasClubAccess)
    : false;
  const isAdminTheme = area === "users" || (principal?.role === "admin" && !event && area !== "clubs");

  return (
    <div className={`btc-app ${isAdminTheme ? "theme-admin" : "theme-club"}`}>
      <aside className="btc-sidebar">
        <Link className="btc-logo" href={isAdminTheme ? "/admin" : "/btc"}>
          <span className="btc-logo-mark" aria-hidden="true">
            F
          </span>
          <span className="btc-logo-text">
            force<em>.</em>
          </span>
        </Link>
        <span className={`workspace-role-pill ${isAdminTheme ? "admin" : "club"}`}>
          {isAdminTheme ? <ShieldIcon size={13} /> : <BuildingIcon size={13} />}
          {isAdminTheme ? "Quản trị hệ thống" : "Không gian CLB"}
        </span>
        <nav aria-label="Không gian làm việc">
          <ul>
            <li>
              <Link href="/btc" aria-current={!event && (!area || area === "dashboard") ? "page" : undefined}>
                <span className="btc-nav-icon" aria-hidden="true">
                  <LayoutDashboardIcon size={17} />
                </span>
                Tổng quan
              </Link>
            </li>
            <li>
              <Link href="/btc/events" aria-current={!event && area === "events" ? "page" : undefined}>
                <span className="btc-nav-icon" aria-hidden="true">
                  <CalendarIcon size={17} />
                </span>
                Sự kiện
              </Link>
            </li>
            {canCreate && (
              <li>
                <Link href="/btc/events/new" aria-current={!event && area === "create" ? "page" : undefined}>
                  <span className="btc-nav-icon" aria-hidden="true">
                    <PlusIcon size={17} />
                  </span>
                  Tạo sự kiện
                </Link>
              </li>
            )}
            {showClubMenu && (
              <li>
                <Link href="/btc/clubs" aria-current={!event && area === "clubs" ? "page" : undefined}>
                  <span className="btc-nav-icon" aria-hidden="true">
                    <BuildingIcon size={17} />
                  </span>
                  CLB của tôi
                </Link>
              </li>
            )}
            {canManageUsers && (
              <li>
                <Link href="/btc/users" aria-current={area === "users" ? "page" : undefined}>
                  <span className="btc-nav-icon" aria-hidden="true">
                    <LockIcon size={17} />
                  </span>
                  Ma trận RBAC
                </Link>
              </li>
            )}
            {principal?.role === "admin" && (
              <li>
                <Link href="/admin">
                  <span className="btc-nav-icon" aria-hidden="true">
                    <ShieldIcon size={17} />
                  </span>
                  Cổng Quản trị (Admin)
                </Link>
              </li>
            )}
          </ul>
          {event && nav && (
            <>
              <p className="btc-nav-group" title={event.name}>
                {event.name}
              </p>
              <ul>
                {nav.map((item) => (
                  <li key={item.label}>
                    {item.href && (
                      <Link href={item.href} aria-current={item.current ? "page" : undefined}>
                        <span className="btc-nav-icon" aria-hidden="true">
                          {item.icon}
                        </span>
                        {item.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="btc-nav-group">Khác</p>
          <ul>
            <li>
              <Link href="/">
                <span className="btc-nav-icon" aria-hidden="true">
                  <GlobeIcon size={17} />
                </span>
                Trang công khai
              </Link>
            </li>
          </ul>
        </nav>

        {principal && (
          <div className="btc-account">
            <span className="btc-avatar" aria-hidden="true">
              {initials(principal.displayName)}
            </span>
            <span className="btc-account-name">
              {principal.displayName}
              <small>{roleBadgeLabel(principal.role)}</small>
            </span>
            {onLogout && (
              <button className="btc-logout" onClick={onLogout} disabled={busy}>
                Đăng xuất
              </button>
            )}
          </div>
        )}
      </aside>

      <main id="main" className="btc-main">
        <div className="btc-topbar">
          <nav aria-label="Vị trí">
            <ol className="btc-crumbs">
              {crumbs.map((crumb, index) => (
                <li key={index}>
                  {crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            {canCreate && (
              <Link className="button primary sm" href="/btc/events/new">
                + Tạo sự kiện
              </Link>
            )}
            {onReload && (
              <button className="button secondary btc-reload" onClick={onReload} disabled={busy}>
                Đọc lại
              </button>
            )}
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}

export function Checking({ leaving, text }: { leaving: boolean; text: string }) {
  return (
    <div className="btc-checking" role="status">
      <span className="btc-spinner" aria-hidden="true" />
      {leaving ? "Đang chuyển tới trang đăng nhập…" : text}
    </div>
  );
}

export function PermissionGrid({ permissions }: { permissions: BtcPermission[] }) {
  return (
    <ul className="btc-permissions" aria-label="Quyền được cấp">
      {BTC_PERMISSIONS.map((item) => {
        const granted = permissions.includes(item);
        return (
          <li key={item} className={granted ? "granted" : "denied"}>
            <span aria-hidden="true">{granted ? <CheckIcon size={13} strokeWidth={2.5} /> : "–"}</span>
            {permissionLabels[item]}
            <span className="visually-hidden">{granted ? ": được cấp" : ": chưa được cấp"}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function BtcEventListView() {
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/events", isEventList);
  const [dash, setDash] = useState<BtcDashboardData | null>(null);

  useEffect(() => {
    if (!data) return;
    const controller = new AbortController();
    fetch("/api/btc/dashboard", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (res.ok && body?.data) setDash(body.data as BtcDashboardData);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [data]);

  const canCreate = data
    ? hasGlobalCapability(data.principal.role, "create_event") || Boolean(data.principal.canCreateEvent)
    : false;
  const maxDaily = dash ? Math.max(1, ...dash.dailyCounts.map((d) => d.count)) : 1;

  return (
    <BtcShell
      principal={data?.principal}
      area="dashboard"
      crumbs={[{ label: "Tổng quan" }]}
      busy={busy}
      onReload={data ? () => void reload() : undefined}
      onLogout={data ? () => void logout() : undefined}
    >
      {!data && !failure && (leaving ? <Checking leaving={leaving} text="Đang xác minh phiên…" /> : <LoadingSkeleton variant="cards" />)}
      {failure && <FailureNotice failure={failure} />}
      {data && (
        <>
          <div className="workspace-scope-banner" role="status">
            <span>
              {data.principal.role === "admin"
                ? "Bạn đang xem toàn bộ sự kiện trên hệ thống với quyền Quản trị viên (Admin)."
                : dash?.managedClubs && dash.managedClubs.length > 0
                  ? `Phạm vi quản lý của bạn: ${dash.managedClubs.map((c) => c.clubName).join(", ")} (đã cô lập khỏi CLB khác).`
                  : `Bạn đang làm việc với tư cách Cộng tác viên trên ${data.events.length} sự kiện được phân công.`}
            </span>
            {data.principal.role === "admin" ? (
              <Link className="button primary sm" href="/admin">Mở Cổng Admin →</Link>
            ) : (
              <Link className="button secondary sm" href="/me">Về Vé cá nhân</Link>
            )}
          </div>

          <section className="btc-hero btc-hero-row">
            <div>
              <p className="eyebrow">{roleBadgeLabel(data.principal.role)}</p>
              <PageHeading>Chào {data.principal.displayName}</PageHeading>
              <p>
                {canCreate
                  ? "Tạo sự kiện mới hoặc chọn một sự kiện để quản lý."
                  : "Bạn chỉ thấy sự kiện được Ban tổ chức phân công. Chọn một sự kiện để bắt đầu."}
              </p>
            </div>
            {canCreate && (
              <Link className="button primary" href="/btc/events/new">
                + Tạo sự kiện
              </Link>
            )}
          </section>

          {dash && data.events.length > 0 && (
            <>
              <ul className="btc-stats" aria-label="Tổng hợp không gian BTC">
                <li className="btc-stat total">
                  <span className="btc-stat-label">Sự kiện sắp tới</span>
                  <strong>{dash.totals.upcomingEvents}</strong>
                  <span className="btc-stat-hint">Trên tổng {data.events.length} sự kiện</span>
                </li>
                <li className="btc-stat">
                  <span className="btc-stat-label">Đăng ký hiệu lực</span>
                  <strong>{dash.totals.activeRegistrations}</strong>
                  <span className="btc-stat-hint">Đã đăng ký + Đã tham dự</span>
                </li>
                <li className="btc-stat checked">
                  <span className="btc-stat-label">Đã check-in</span>
                  <strong>{dash.totals.checkedIn}</strong>
                  <span className="btc-stat-hint">Ghi nhận có mặt tại cửa</span>
                </li>
                <li className="btc-stat">
                  <span className="btc-stat-label">Tỷ lệ có mặt</span>
                  <strong>{dash.totals.attendanceRate}%</strong>
                  <span className="btc-stat-hint">Trên số đăng ký hiệu lực</span>
                </li>
              </ul>

              <div className="btc-dash">
                <section className="btc-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <h2 style={{ margin: 0 }}>Đăng ký 7 ngày qua</h2>
                    <Link className="helper" style={{ margin: 0 }} href="/btc/events">
                      Bảng sự kiện →
                    </Link>
                  </div>
                  <div className="btc-chart">
                    {dash.dailyCounts.map((d) => (
                      <div key={d.date}>
                        <b>{d.count}</b>
                        <i className="solid" style={{ height: `${Math.max(6, (d.count / maxDaily) * 110)}px` }} />
                        <span>{d.label}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="btc-card">
                  <h2 style={{ marginBottom: 10 }}>Đăng ký mới nhất</h2>
                  {dash.recentRegistrations.length ? (
                    <ul className="btc-list">
                      {dash.recentRegistrations.slice(0, 5).map((r) => (
                        <li key={`${r.eventCode}-${r.displayCode}`}>
                          <span className="btc-code">{r.displayCode}</span>
                          <div>
                            <strong>{r.name}</strong>
                            <span>{r.eventName}</span>
                          </div>
                          <span className={`btc-status ${r.status}`}>{r.status === "checked" ? "Đã đến" : r.status === "cancelled" ? "Đã hủy" : "Đăng ký"}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="helper">Chưa có lượt đăng ký mới nào.</p>
                  )}
                </section>
              </div>
            </>
          )}

          {data.events.length === 0 ? (
            <EmptyState
              icon={<CalendarIcon size={24} />}
              title="Chưa được phân công sự kiện"
              description={
                canCreate
                  ? "Bấm “Tạo sự kiện” để mở sự kiện đầu tiên cho sinh viên đăng ký."
                  : "Tài khoản này chưa có sự kiện nào. Liên hệ Ban tổ chức để được phân công."
              }
              action={
                canCreate ? (
                  <Link className="button primary sm" href="/btc/events/new">
                    <PlusIcon size={15} /> Tạo sự kiện
                  </Link>
                ) : undefined
              }
            />
          ) : (
            (() => {
              const allOrdered = ordered(data.events);
              const activeOrPending = allOrdered.filter(
                (ev) => !isPast(ev) || ev.approvalStatus === "pending_review" || ev.approvalStatus === "rejected",
              );
              const pastEvents = allOrdered.filter(
                (ev) => isPast(ev) && ev.approvalStatus !== "pending_review" && ev.approvalStatus !== "rejected",
              );
              const renderCard = (event: BtcEvent) => {
                const date = eventDay(event);
                return (
                  <li key={event.eventCode} className={`btc-event-card${isPast(event) ? " past" : ""}`}>
                    <div className="btc-date" aria-hidden="true">
                      <strong>{date.day}</strong>
                      <span>{date.month}</span>
                    </div>
                    <div className="btc-event-body">
                      <h3>
                        <Link href={`/btc/events/${event.eventCode}`}>{event.name}</Link>
                      </h3>
                      <p className="btc-event-meta">{eventTime(event)}</p>
                      <p className="btc-event-meta">{event.location}</p>
                      {isPast(event) && <span className="btc-past-tag">Đã diễn ra</span>}
                      {event.approvalStatus === "pending_review" && (
                        <span className="btc-past-tag" style={{ background: "var(--warning-soft)", color: "var(--warning)", borderColor: "#F5CE75" }}>
                          Chờ Admin duyệt
                        </span>
                      )}
                      {event.approvalStatus === "rejected" && (
                        <span className="btc-past-tag" style={{ background: "var(--danger-soft)", color: "var(--danger)", borderColor: "#F5B8C0" }}>
                          Cần chỉnh sửa
                        </span>
                      )}
                      {event.published === false && event.approvalStatus !== "pending_review" && event.approvalStatus !== "rejected" && (
                        <span className="btc-past-tag">Bản nháp</span>
                      )}
                    </div>
                    <span className="btc-card-arrow" aria-hidden="true">
                      <ArrowRightIcon size={18} />
                    </span>
                  </li>
                );
              };
              return (
                <>
                  {activeOrPending.length > 0 && (
                    <>
                      <h2 className="btc-section-title">
                        Sắp diễn ra & Cần xử lý <span>{activeOrPending.length}</span>
                      </h2>
                      <ul className="btc-event-grid">{activeOrPending.map(renderCard)}</ul>
                    </>
                  )}
                  {pastEvents.length > 0 && (
                    <>
                      <h2 className="btc-section-title" style={{ marginTop: 28 }}>
                        Đã diễn ra <span>{pastEvents.length}</span>
                      </h2>
                      <ul className="btc-event-grid">{pastEvents.map(renderCard)}</ul>
                    </>
                  )}
                </>
              );
            })()
          )}
        </>
      )}
    </BtcShell>
  );
}
