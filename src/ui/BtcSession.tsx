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
export const BTC_PENDING_PREFIX = "force:btc-check-in:";
export const BTC_UNDO_PENDING_PREFIX = "force:btc-undo-check-in:";
/** Xóa mọi thao tác ghi BTC đang chờ đối soát trong tab khi 401, đăng xuất hoặc đổi người đăng nhập. */
export function clearPendingBtcMutations() {
  if (typeof window === "undefined") return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < sessionStorage.length; index++) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(BTC_PENDING_PREFIX) || key?.startsWith(BTC_UNDO_PENDING_PREFIX)) keys.push(key);
    }
    for (const key of keys) sessionStorage.removeItem(key);
  } catch { /* Trình duyệt chặn sessionStorage: không có pending nào được giữ. */ }
}
function isEvent(value: unknown): value is BtcEvent {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.eventCode === "string" && typeof row.name === "string" && typeof row.startsAt === "string" && typeof row.endsAt === "string"
    && typeof row.timezone === "string" && typeof row.location === "string" && Array.isArray(row.permissions) && row.permissions.every(isBtcPermission);
}
function hasPrincipal(value: Record<string, unknown>) {
  const principal = value.principal as Record<string, unknown> | undefined;
  return typeof principal?.displayName === "string" && typeof principal.email === "string" && (principal.role === "admin" || principal.role === "member");
}
export function isEventList(value: unknown): value is BtcEventList {
  return !!value && typeof value === "object" && hasPrincipal(value as Record<string, unknown>) && Array.isArray((value as BtcEventList).events) && (value as BtcEventList).events.every(isEvent);
}
export function isSummary(value: unknown): value is BtcSummary {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["total", "registered", "checked", "cancelled"].every((key) => Number.isSafeInteger(row[key]) && (row[key] as number) >= 0);
}
export function isWorkspace(value: unknown, eventCode: string): value is BtcWorkspace {
  if (!value || typeof value !== "object" || !hasPrincipal(value as Record<string, unknown>)) return false;
  const event: unknown = (value as Record<string, unknown>).event;
  if (!isEvent(event) || event.eventCode !== eventCode) return false;
  const detail = event as unknown as Record<string, unknown>;
  return typeof detail.description === "string" && typeof detail.acceptingRegistrations === "boolean";
}
type Failure = "forbidden" | "not_found" | "invalid" | "unavailable" | "logout_failed";
const failureText: Record<Failure, [string, string]> = {
  forbidden: ["Không có quyền với sự kiện này", "Tài khoản BTC hiện tại chưa được phân công sự kiện này. Không có dữ liệu nào được hiển thị."],
  not_found: ["Không tìm thấy dữ liệu", "Bản ghi này không tồn tại trong sự kiện hiện tại."],
  invalid: ["Đường dẫn không hợp lệ", "Tham số truy vấn không đúng định dạng."],
  unavailable: ["Chưa tải được dữ liệu", "Chưa đọc được từ máy chủ. Kiểm tra kết nối rồi bấm “Đọc lại”; dữ liệu cũ không được giữ lại như dữ liệu mới."],
  logout_failed: ["Chưa xác định kết quả đăng xuất", "Hãy thử lại để bảo đảm phiên được thu hồi."],
};

/**
 * Đọc một tài nguyên BTC. 401 → bỏ dữ liệu và chuyển về đăng nhập; 403 → bỏ dữ liệu.
 * Không tự gửi lại thao tác nào sau khi phiên/principal đổi.
 */
export function useBtcResource<T>(url: string, accept: (value: unknown) => value is T, { keepOnError = false } = {}) {
  const router = useRouter();
  const [data, setData] = useState<T | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(true);
  const current = useRef<AbortController | null>(null);
  const blocked = useRef(false);
  const leave = useCallback((reason: "expired" | "logged_out") => {
    blocked.current = true; current.current?.abort(); current.current = null;
    clearPendingBtcMutations();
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
      const body = await response.json().catch(() => null);
      if (current.current !== controller || blocked.current) return;
      if (response.status === 401) leave("expired");
      else if (response.status === 403) { setData(null); setFailure("forbidden"); }
      else if (response.status === 404) { setData(null); setFailure("not_found"); }
      else if (response.status === 422) { setData(null); setFailure("invalid"); }
      else if (!response.ok || !accept(body?.data)) throw new Error("Unavailable");
      else { setFailure(null); setData(body.data); }
    } catch { if (current.current === controller) { if (!keepOnError) setData(null); setFailure("unavailable"); } }
    finally { window.clearTimeout(timeout); if (current.current === controller) setBusy(false); }
  }, [url, accept, leave, keepOnError]);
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
export function FailureNotice({ failure }: { failure: Failure }) {
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => { summary.current?.focus(); }, [failure]);
  const [title, text] = failureText[failure];
  return <div ref={summary} tabIndex={-1} role="alert" aria-labelledby="btc-failure-title" className="notice warning">
    <h2 id="btc-failure-title">{title}</h2><p>{text}</p>
    {failure === "forbidden" && <p><Link className="button secondary" href="/btc">Về danh sách sự kiện</Link></p>}
  </div>;
}
export function eventTime(event: BtcEvent) {
  const day = new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: event.timezone });
  const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: event.timezone });
  const start = new Date(event.startsAt), end = new Date(event.endsAt);
  const sameDay = day.format(start) === day.format(end);
  const text = `${day.format(start)} · ${time.format(start)}–${sameDay ? time.format(end) : `${time.format(end)} ${day.format(end)}`}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
export function isPast(event: BtcEvent) { return Date.parse(event.endsAt) < Date.now(); }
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
export function initials(name: string) {
  return (name.match(/\p{L}+/gu) ?? []).filter((part) => part !== "BTC").slice(-2).map((part) => [...part][0]).join("").toUpperCase() || "BTC";
}
export type NavItem = { label: string; icon: string; story?: string; href?: string; current?: boolean };
type ShellProps = {
  principal?: BtcPrincipal; event?: BtcEvent; nav?: NavItem[]; area?: "users"; crumbs: { label: string; href?: string }[];
  busy: boolean; onReload?: () => void; onLogout?: () => void; children: React.ReactNode;
};
/** Khung quản trị BTC: sidebar 224px trái (design system), nội dung riêng, không dính header công khai. */
export function BtcShell({ principal, event, nav, area, crumbs, busy, onReload, onLogout, children }: ShellProps) {
  return <div className="btc-app">
    <aside className="btc-sidebar">
      <Link className="btc-logo" href="/btc"><span className="btc-logo-mark" aria-hidden="true">f</span><span className="btc-logo-text">force<em>.</em></span></Link>
      <p className="btc-sidebar-tag">Ban tổ chức</p>
      <nav aria-label="Không gian BTC">
        <ul><li><Link href="/btc" aria-current={!event && area !== "users" ? "page" : undefined}><span className="btc-nav-icon" aria-hidden="true">▦</span>Sự kiện</Link></li>
          {principal?.role === "admin" && <li><Link href="/btc/users" aria-current={area === "users" ? "page" : undefined}><span className="btc-nav-icon" aria-hidden="true">◉</span>Người dùng</Link></li>}</ul>
        {event && nav && <><p className="btc-nav-group" title={event.name}>{event.name}</p><ul>{nav.map((item) => <li key={item.label}>{item.href
          ? <Link href={item.href} aria-current={item.current ? "page" : undefined}><span className="btc-nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</Link>
          : <span className="btc-nav-soon" aria-disabled="true"><span className="btc-nav-icon" aria-hidden="true">{item.icon}</span>{item.label}<small>{item.story}</small></span>}</li>)}</ul></>}
      </nav>
      {principal && <div className="btc-account">
        <span className="btc-avatar" aria-hidden="true">{initials(principal.displayName)}</span>
        <span className="btc-account-name">{principal.displayName}<small>{principal.role === "admin" ? "Ban tổ chức" : "Cộng tác viên"}</small></span>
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
export function Checking({ leaving, text }: { leaving: boolean; text: string }) {
  return <div className="btc-checking" role="status"><span className="btc-spinner" aria-hidden="true" />{leaving ? "Đang chuyển tới trang đăng nhập…" : text}</div>;
}
export function PermissionGrid({ permissions }: { permissions: BtcPermission[] }) {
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
      <section className="btc-hero btc-hero-row"><div>
        <p className="eyebrow">{data.principal.role === "admin" ? "Ban tổ chức" : "Cộng tác viên"}</p>
        <PageHeading>Chào {data.principal.displayName}</PageHeading>
        <p>{data.principal.role === "admin" ? "Tạo sự kiện mới hoặc chọn một sự kiện để quản lý." : "Bạn chỉ thấy sự kiện được Ban tổ chức phân công. Chọn một sự kiện để bắt đầu."}</p></div>
        {data.principal.role === "admin" && <Link className="button primary" href="/btc/events/new">+ Tạo sự kiện</Link>}
      </section>
      {data.events.length === 0
        ? <div className="btc-empty"><h2>Chưa được phân công sự kiện</h2><p>{data.principal.role === "admin" ? "Bấm “+ Tạo sự kiện” để tạo sự kiện đầu tiên cho mọi người đăng ký." : "Tài khoản này chưa có sự kiện nào. Liên hệ Ban tổ chức để được phân công."}</p></div>
        : <><h2 className="btc-section-title">Sự kiện <span>{data.events.length}</span></h2>
          <ul className="btc-event-grid">{ordered(data.events).map((event) => { const date = eventDay(event); return <li key={event.eventCode} className={`btc-event-card${isPast(event) ? " past" : ""}`}>
            <div className="btc-date" aria-hidden="true"><strong>{date.day}</strong><span>{date.month}</span></div>
            <div className="btc-event-body">
              <h3><Link href={`/btc/events/${event.eventCode}`}>{event.name}</Link></h3>
              <p className="btc-event-meta">{eventTime(event)}</p><p className="btc-event-meta">{event.location}</p>
              {isPast(event) && <span className="btc-past-tag">Đã diễn ra</span>}
            </div>
            <span className="btc-card-arrow" aria-hidden="true">→</span>
          </li>; })}</ul></>}
    </>}
  </BtcShell>;
}
