"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BTC_PERMISSIONS, type BtcEvent, type BtcEventList, type BtcPermission, type BtcPrincipal, type BtcSummary, type BtcWorkspace } from "../contracts/btc-access";
import { isBtcPermission } from "../domain/btc-access";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

export const permissionLabels: Record<BtcPermission, string> = {
  read: "Xem danh sách", check_in: "Ghi nhận tham dự", undo_check_in: "Hoàn tác tham dự", report: "Xem báo cáo", export: "Xuất dữ liệu",
};
function isEvent(value: unknown): value is BtcEvent {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.eventCode === "string" && typeof row.name === "string" && typeof row.startsAt === "string" && typeof row.endsAt === "string"
    && typeof row.timezone === "string" && typeof row.location === "string" && Array.isArray(row.permissions) && row.permissions.every(isBtcPermission);
}
function hasPrincipal(value: Record<string, unknown>) {
  const principal = value.principal as Record<string, unknown> | undefined;
  return typeof principal?.displayName === "string" && (principal.role === "admin" || principal.role === "member");
}
export function isEventList(value: unknown): value is BtcEventList {
  return !!value && typeof value === "object" && hasPrincipal(value as Record<string, unknown>) && Array.isArray((value as BtcEventList).events) && (value as BtcEventList).events.every(isEvent);
}
function isSummary(value: unknown): value is BtcSummary {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["total", "registered", "checked", "cancelled"].every((key) => Number.isSafeInteger(row[key]) && (row[key] as number) >= 0);
}
export function isWorkspace(value: unknown, eventCode: string): value is BtcWorkspace {
  return !!value && typeof value === "object" && hasPrincipal(value as Record<string, unknown>) && isEvent((value as BtcWorkspace).event) && (value as BtcWorkspace).event.eventCode === eventCode;
}
type Failure = "forbidden" | "unavailable" | "logout_failed";
const failureText: Record<Failure, [string, string]> = {
  forbidden: ["Không có quyền với sự kiện này", "Tài khoản BTC hiện tại chưa được phân công sự kiện này. Không có dữ liệu nào được hiển thị."],
  unavailable: ["Chưa tải được dữ liệu", "Chưa đọc được từ máy chủ. Kiểm tra kết nối rồi bấm “Đọc lại”; dữ liệu cũ không được giữ lại như dữ liệu mới."],
  logout_failed: ["Chưa xác định kết quả đăng xuất", "Hãy thử lại để bảo đảm phiên được thu hồi."],
};

/**
 * Đọc một tài nguyên BTC. 401 → bỏ dữ liệu và chuyển về đăng nhập; 403 → bỏ dữ liệu.
 * Không tự gửi lại thao tác nào sau khi phiên/principal đổi.
 */
function useBtcResource<T>(url: string, accept: (value: unknown) => value is T) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(true);
  const current = useRef<AbortController | null>(null);
  const blocked = useRef(false);
  const leave = useCallback((reason: "expired" | "logged_out") => {
    blocked.current = true; current.current?.abort(); current.current = null;
    setData(null); setFailure(null); setLeaving(true);
    router.replace(`/btc/login?reason=${reason}`);
  }, [router]);
  const load = useCallback(async () => {
    if (blocked.current) return;
    current.current?.abort();
    const controller = new AbortController(); current.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    setBusy(true);
    try {
      const response = await fetch(url, { cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (current.current !== controller || blocked.current) return;
      if (response.status === 401) leave("expired");
      else if (response.status === 403) { setData(null); setFailure("forbidden"); }
      else if (!response.ok || !accept(body?.data)) throw new Error("Unavailable");
      else { setFailure(null); setData(body.data); }
    } catch { if (current.current === controller) { setData(null); setFailure("unavailable"); } }
    finally { window.clearTimeout(timeout); if (current.current === controller) setBusy(false); }
  }, [url, accept, leave]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Đọc phiên cookie sau hydration; state đổi khi fetch hoàn tất.
    void load();
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    window.addEventListener("focus", onVisible); window.addEventListener("pageshow", onVisible); document.addEventListener("visibilitychange", onVisible);
    return () => { current.current?.abort(); current.current = null; window.removeEventListener("focus", onVisible); window.removeEventListener("pageshow", onVisible); document.removeEventListener("visibilitychange", onVisible); };
  }, [load]);
  async function logout() {
    if (blocked.current) return;
    blocked.current = true; current.current?.abort(); current.current = null;
    setBusy(true); setFailure(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch("/api/btc/session", { method: "DELETE", cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (!response.ok || body?.data?.authenticated !== false) throw new Error("Logout failed");
      blocked.current = false; leave("logged_out");
    } catch { blocked.current = false; setFailure("logout_failed"); }
    finally { window.clearTimeout(timeout); setBusy(false); }
  }
  return { data, failure, busy, leaving, reload: load, logout };
}
function FailureNotice({ failure }: { failure: Failure }) {
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => { summary.current?.focus(); }, [failure]);
  const [title, text] = failureText[failure];
  return <div ref={summary} tabIndex={-1} role="alert" aria-labelledby="btc-failure-title" className="notice warning">
    <h2 id="btc-failure-title">{title}</h2><p>{text}</p>
    {failure === "forbidden" && <p><Link className="button secondary" href="/btc">Về danh sách sự kiện</Link></p>}
  </div>;
}
function eventTime(event: BtcEvent) {
  const day = new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: event.timezone });
  const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: event.timezone });
  const start = new Date(event.startsAt), end = new Date(event.endsAt);
  const sameDay = day.format(start) === day.format(end);
  const text = `${day.format(start)} · ${time.format(start)}–${sameDay ? time.format(end) : `${time.format(end)} ${day.format(end)}`}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
function isPast(event: BtcEvent) { return Date.parse(event.endsAt) < Date.now(); }
/** Sắp diễn ra lên trước (gần nhất trước), đã diễn ra xuống sau (mới nhất trước). */
function ordered(events: BtcEvent[]) {
  const upcoming = events.filter((event) => !isPast(event)).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const past = events.filter(isPast).sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  return [...upcoming, ...past];
}
function eventDay(event: BtcEvent) {
  const parts = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "short", timeZone: event.timezone }).formatToParts(new Date(event.startsAt));
  return { day: parts.find((part) => part.type === "day")?.value ?? "", month: parts.find((part) => part.type === "month")?.value ?? "" };
}
function initials(name: string) {
  return (name.match(/\p{L}+/gu) ?? []).filter((part) => part !== "BTC").slice(-2).map((part) => [...part][0]).join("").toUpperCase() || "BTC";
}
type NavItem = { label: string; icon: string; story?: string; href?: string; current?: boolean };
type ShellProps = {
  principal?: BtcPrincipal; event?: BtcEvent; nav?: NavItem[]; crumbs: { label: string; href?: string }[];
  busy: boolean; onReload?: () => void; onLogout?: () => void; children: React.ReactNode;
};
/** Khung quản trị BTC: sidebar 224px trái (design system), nội dung riêng, không dính header công khai. */
function BtcShell({ principal, event, nav, crumbs, busy, onReload, onLogout, children }: ShellProps) {
  return <div className="btc-app">
    <aside className="btc-sidebar">
      <Link className="btc-logo" href="/btc"><span className="btc-logo-mark" aria-hidden="true">f</span><span className="btc-logo-text">force<em>.</em></span></Link>
      <p className="btc-sidebar-tag">Ban tổ chức</p>
      <nav aria-label="Không gian BTC">
        <ul><li><Link href="/btc" aria-current={!event ? "page" : undefined}><span className="btc-nav-icon" aria-hidden="true">▦</span>Sự kiện</Link></li></ul>
        {event && nav && <><p className="btc-nav-group" title={event.name}>{event.name}</p><ul>{nav.map((item) => <li key={item.label}>{item.href
          ? <Link href={item.href} aria-current={item.current ? "page" : undefined}><span className="btc-nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</Link>
          : <span className="btc-nav-soon" aria-disabled="true"><span className="btc-nav-icon" aria-hidden="true">{item.icon}</span>{item.label}<small>{item.story}</small></span>}</li>)}</ul></>}
      </nav>
      {principal && <div className="btc-account">
        <span className="btc-avatar" aria-hidden="true">{initials(principal.displayName)}</span>
        <span className="btc-account-name">{principal.displayName}<small>{principal.role === "admin" ? "Quản trị BTC" : "Thành viên BTC"}</small></span>
        {onLogout && <button className="btc-logout" onClick={onLogout} disabled={busy}>Đăng xuất</button>}
      </div>}
    </aside>
    <main id="main" className="btc-main">
      <div className="btc-topbar">
        <nav aria-label="Vị trí"><ol className="btc-crumbs">{crumbs.map((crumb, index) => <li key={index}>{crumb.href ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}</li>)}</ol></nav>
        {onReload && <button className="button secondary btc-reload" onClick={onReload} disabled={busy}>Đọc lại</button>}
      </div>
      {children}
    </main>
  </div>;
}
function Checking({ leaving, text }: { leaving: boolean; text: string }) {
  return <div className="btc-checking" role="status"><span className="btc-spinner" aria-hidden="true" />{leaving ? "Đang chuyển tới trang đăng nhập…" : text}</div>;
}
function PermissionGrid({ permissions }: { permissions: BtcPermission[] }) {
  return <ul className="btc-permissions" aria-label="Quyền được cấp">{BTC_PERMISSIONS.map((item) => {
    const granted = permissions.includes(item);
    return <li key={item} className={granted ? "granted" : "denied"}><span aria-hidden="true">{granted ? "✓" : "–"}</span>{permissionLabels[item]}<span className="visually-hidden">{granted ? ": được cấp" : ": chưa được cấp"}</span></li>;
  })}</ul>;
}
export function BtcEventListView() {
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/events", isEventList);
  return <BtcShell principal={data?.principal} crumbs={[{ label: "Sự kiện" }]} busy={busy} onReload={data ? () => void reload() : undefined} onLogout={data ? () => void logout() : undefined}>
    {!data && !failure && <Checking leaving={leaving} text="Đang xác minh phiên và quyền với máy chủ…" />}
    {failure && <FailureNotice failure={failure} />}
    {data && <>
      <section className="btc-hero">
        <p className="eyebrow">{data.principal.role === "admin" ? "Quản trị BTC" : "Thành viên BTC"}</p>
        <PageHeading>Chào {data.principal.displayName}</PageHeading>
        <p>{data.principal.role === "admin" ? "Bạn thấy mọi sự kiện với đủ quyền. Chọn một sự kiện để xem tổng quan." : "Bạn chỉ thấy sự kiện đã được phân công. Chọn một sự kiện để xem tổng quan."}</p>
      </section>
      {data.events.length === 0
        ? <div className="btc-empty"><h2>Chưa được phân công sự kiện</h2><p>Tài khoản này chưa có sự kiện nào. Liên hệ quản trị viên để được phân công.</p></div>
        : <><h2 className="btc-section-title">Sự kiện <span>{data.events.length}</span></h2>
          <ul className="btc-event-grid">{ordered(data.events).map((event) => { const date = eventDay(event); return <li key={event.eventCode} className={`btc-event-card${isPast(event) ? " past" : ""}`}>
            <div className="btc-date" aria-hidden="true"><strong>{date.day}</strong><span>{date.month}</span></div>
            <div className="btc-event-body">
              <h3><Link href={`/btc/events/${event.eventCode}`}>{event.name}</Link></h3>
              <p className="btc-event-meta">{eventTime(event)}</p><p className="btc-event-meta">{event.location}</p>
              {isPast(event) && <span className="btc-past-tag">Đã diễn ra</span>}<p className="btc-event-perm">{event.permissions.length === BTC_PERMISSIONS.length ? "Đủ quyền" : event.permissions.map((item) => permissionLabels[item]).join(" · ")}</p>
            </div>
            <span className="btc-card-arrow" aria-hidden="true">→</span>
          </li>; })}</ul></>}
    </>}
  </BtcShell>;
}
function StatCards({ eventCode }: { eventCode: string }) {
  const accept = useCallback((value: unknown): value is BtcSummary => isSummary(value), []);
  const { data, failure } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}/summary`, accept);
  const cards: [keyof BtcSummary, string, string][] = [["total", "Tổng bản ghi", "Gồm cả đăng ký đã hủy"], ["registered", "Đã đăng ký", "Đang chờ check-in"], ["checked", "Đã tham dự", "Đã ghi nhận check-in"], ["cancelled", "Đã hủy", "Không chờ check-in"]];
  if (failure) return <p className="btc-stat-note" role="status">Chưa tải được số liệu. Bấm “Đọc lại” để thử lại; không hiển thị số cũ.</p>;
  return <ul className="btc-stats" aria-label="Số liệu sự kiện" aria-busy={!data}>{cards.map(([key, label, hint]) => <li key={key} className={`btc-stat ${key}`}>
    <span className="btc-stat-label">{label}</span><strong>{data ? data[key] : "…"}</strong><span className="btc-stat-hint">{hint}</span>
  </li>)}</ul>;
}
export function BtcWorkspaceView({ eventCode }: { eventCode: string }) {
  const accept = useCallback((value: unknown): value is BtcWorkspace => isWorkspace(value, eventCode), [eventCode]);
  const { data, failure, busy, leaving, reload, logout } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}`, accept);
  const can = (permission: BtcPermission) => !!data?.event.permissions.includes(permission);
  const nav: NavItem[] = [{ label: "Tổng quan", icon: "◎", href: `/btc/events/${eventCode}`, current: true }, { label: "Danh sách", icon: "☰", story: "Sắp có" }, { label: "Check-in", icon: "✓", story: "Sắp có" }, { label: "Báo cáo", icon: "▤", story: "Sắp có" }];
  return <BtcShell principal={data?.principal} event={data?.event} nav={nav} crumbs={[{ label: "Sự kiện", href: "/btc" }, { label: data?.event.name ?? "Tổng quan" }]} busy={busy} onReload={data ? () => void reload() : undefined} onLogout={data ? () => void logout() : undefined}>
    {!data && !failure && <Checking leaving={leaving} text="Đang xác minh phiên và quyền với sự kiện này…" />}
    {failure && <FailureNotice failure={failure} />}
    {data && <>
      <section className="btc-hero">
        <p className="eyebrow">Tổng quan sự kiện</p><PageHeading>{data.event.name}</PageHeading>
        <p className="btc-hero-meta"><span>{eventTime(data.event)} · {data.event.timezone}</span><span>{data.event.location}</span></p>
      </section>
      {can("report") ? <StatCards eventCode={eventCode} /> : <p className="btc-stat-note">Số liệu tổng quan cần quyền <strong>Xem báo cáo</strong>. Liên hệ quản trị viên nếu bạn cần.</p>}
      <div className="btc-bento">
        <section className="btc-card btc-next" aria-labelledby="btc-next-title">
          <p className="btc-card-label">Đón tiếp tại cửa</p><h2 id="btc-next-title">Danh sách người tham dự</h2>
          <p>Tìm người tham dự theo tên, email hoặc mã đăng ký, đối chiếu thông tin và ghi nhận tham dự ngay tại cửa.</p>
          <ul className="btc-roadmap"><li><span>1</span>Tìm và lọc theo trạng thái</li><li><span>2</span>Đối chiếu rồi ghi nhận tham dự{can("check_in") ? "" : " · bạn chưa có quyền"}</li><li><span>3</span>Hoàn tác khi ghi nhận nhầm, kèm lý do{can("undo_check_in") ? "" : " · bạn chưa có quyền"}</li></ul>
          <button className="button primary" disabled title="Sắp có">Mở danh sách người tham dự</button>
        </section>
        <section className="btc-card accent" aria-labelledby="btc-perm-title">
          <p className="btc-card-label">Tài khoản</p><h2 id="btc-perm-title">Quyền của bạn</h2><PermissionGrid permissions={data.event.permissions} />
          <p className="helper">Quyền do quản trị viên cấp riêng cho từng sự kiện.</p>
        </section>
      </div>
    </>}
  </BtcShell>;
}
