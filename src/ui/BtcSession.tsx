"use client";
import { useCallback, useEffect, useRef, useState } from "react";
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
type Failure = "unauthenticated" | "forbidden" | "unavailable" | "logged_out" | "logout_failed";
const failureText: Record<Failure, [string, string]> = {
  unauthenticated: ["Cần đăng nhập BTC", "Phiên BTC thiếu, đã hết hạn hoặc đã đăng xuất. Dữ liệu sự kiện không được hiển thị; hãy đăng nhập lại."],
  forbidden: ["Không có quyền với sự kiện này", "Tài khoản BTC hiện tại chưa được phân công sự kiện này. Không có dữ liệu nào được hiển thị; quay lại danh sách sự kiện được phân công."],
  unavailable: ["Chưa tải được dữ liệu", "Chưa đọc được từ máy chủ. Kiểm tra kết nối rồi thử lại; dữ liệu cũ không được giữ lại như dữ liệu mới."],
  logged_out: ["Đã đăng xuất", "Phiên BTC trên trình duyệt này đã được thu hồi."],
  logout_failed: ["Chưa xác định kết quả đăng xuất", "Hãy thử lại để bảo đảm phiên được thu hồi."],
};

/** Đọc một tài nguyên BTC; mọi 401/403 xóa dữ liệu đang hiện và không tự gửi lại thao tác nào. */
function useBtcResource<T>(url: string, accept: (value: unknown) => value is T) {
  const [data, setData] = useState<T | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(true);
  const current = useRef<AbortController | null>(null);
  const blocked = useRef(false);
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
      if (response.status === 401) { setData(null); setFailure("unauthenticated"); }
      else if (response.status === 403) { setData(null); setFailure("forbidden"); }
      else if (!response.ok || !accept(body?.data)) throw new Error("Unavailable");
      else { setFailure(null); setData(body.data); }
    } catch { if (current.current === controller) { setData(null); setFailure("unavailable"); } }
    finally { window.clearTimeout(timeout); if (current.current === controller) setBusy(false); }
  }, [url, accept]);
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
    setData(null); setBusy(true); setFailure(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch("/api/btc/session", { method: "DELETE", cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (!response.ok || body?.data?.authenticated !== false) throw new Error("Logout failed");
      setFailure("logged_out");
    } catch { blocked.current = false; setFailure("logout_failed"); }
    finally { window.clearTimeout(timeout); setBusy(false); }
  }
  return { data, failure, busy, reload: load, logout };
}
function FailureNotice({ failure }: { failure: Failure }) {
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => { summary.current?.focus(); }, [failure]);
  const [title, text] = failureText[failure];
  return <div ref={summary} tabIndex={-1} role="alert" aria-labelledby="btc-failure-title" className={`notice ${failure === "logged_out" ? "info" : "warning"}`}>
    <h2 id="btc-failure-title">{title}</h2><p>{text}</p>
    {(failure === "unauthenticated" || failure === "logged_out") && <p><Link className="button primary" href="/btc/login">Đăng nhập BTC</Link></p>}
    {failure === "forbidden" && <p><Link href="/btc">Về sự kiện được phân công</Link></p>}
  </div>;
}
function eventTime(event: BtcEvent) {
  const format = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone });
  return `${format.format(new Date(event.startsAt))} – ${format.format(new Date(event.endsAt))}`;
}
function initials(name: string) {
  return (name.match(/\p{L}+/gu) ?? []).filter((part) => part !== "BTC").slice(-2).map((part) => [...part][0]).join("").toUpperCase() || "BTC";
}
type NavItem = { label: string; story?: string; href?: string; current?: boolean };
function BtcAppBar({ principal, nav, onLogout, busy }: { principal?: BtcPrincipal; nav: NavItem[]; onLogout?: () => void; busy: boolean }) {
  const name = principal?.displayName;
  return <div className="btc-appbar">
    <Link className="btc-logo" href="/btc"><span className="btc-logo-mark" aria-hidden="true">f</span>force<em>.</em><small>Ban tổ chức</small></Link>
    <nav aria-label="Không gian BTC"><ul>{nav.map((item) => <li key={item.label}>{item.href
      ? <Link href={item.href} aria-current={item.current ? "page" : undefined}>{item.label}</Link>
      : <span className="btc-nav-soon" aria-disabled="true" title={`Sắp có ở ${item.story}`}>{item.label}<small>{item.story}</small></span>}</li>)}</ul></nav>
    {name && <div className="btc-account"><span className="btc-avatar" aria-hidden="true">{initials(name)}</span><span className="btc-account-name">{name}<small>{principal?.role === "admin" ? "Quản trị BTC" : "Thành viên BTC"}</small></span>
      {onLogout && <button className="btc-logout" onClick={onLogout} disabled={busy}>Đăng xuất BTC</button>}</div>}
  </div>;
}
function PermissionGrid({ permissions }: { permissions: BtcPermission[] }) {
  return <ul className="btc-permissions" aria-label="Quyền được cấp">{BTC_PERMISSIONS.map((item) => {
    const granted = permissions.includes(item);
    return <li key={item} className={granted ? "granted" : "denied"}><span aria-hidden="true">{granted ? "✓" : "–"}</span>{permissionLabels[item]}<span className="visually-hidden">{granted ? ": được cấp" : ": chưa được cấp"}</span></li>;
  })}</ul>;
}
export function BtcEventListView() {
  const { data, failure, busy, reload, logout } = useBtcResource("/api/btc/events", isEventList);
  return <div className="btc-shell">
    <BtcAppBar principal={data?.principal} nav={[{ label: "Sự kiện", href: "/btc", current: true }]} onLogout={data ? () => void logout() : undefined} busy={busy} />
    <section className="btc-hero">
      <p className="eyebrow">Ban tổ chức</p><PageHeading>{data ? `Chào ${data.principal.displayName}` : "Sự kiện được phân công"}</PageHeading>
      <p>{data?.principal.role === "admin" ? "Bạn là quản trị BTC: thấy mọi sự kiện với đủ quyền. Chọn sự kiện để xem tổng quan." : "Chọn sự kiện để vào không gian đón tiếp. Bạn chỉ thấy sự kiện đã được phân công; quyền được máy chủ kiểm ở mỗi thao tác."}</p>
    </section>
    {busy && !data && <p role="status" className="btc-loading">Đang xác minh phiên và quyền với máy chủ…</p>}
    {failure && <FailureNotice failure={failure} />}
    {data && (data.events.length === 0
      ? <div className="btc-empty"><h2>Chưa được phân công sự kiện</h2><p>Tài khoản này chưa có sự kiện nào. Liên hệ người phụ trách để được phân công; không có dữ liệu sự kiện nào được hiển thị.</p></div>
      : <ul className="btc-event-grid">{data.events.map((event) => <li key={event.eventCode} className="btc-event-card">
        <p className="btc-card-label">Sự kiện</p>
        <h2><Link href={`/btc/events/${event.eventCode}`}>{event.name}</Link></h2>
        <dl><dt>Thời gian</dt><dd>{eventTime(event)}</dd><dt>Địa điểm</dt><dd>{event.location}</dd></dl>
        <p className="btc-chip-row">{event.permissions.map((item) => <span key={item} className="badge">{permissionLabels[item]}</span>)}</p>
        <span className="btc-card-cta" aria-hidden="true">Vào không gian →</span>
      </li>)}</ul>)}
    {data && <div className="actions"><button className="button secondary" onClick={() => void reload()} disabled={busy}>Đọc lại</button></div>}
  </div>;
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
  const { data, failure, busy, reload, logout } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}`, accept);
  const can = (permission: BtcPermission) => !!data?.event.permissions.includes(permission);
  const nav: NavItem[] = [{ label: "Tổng quan", href: `/btc/events/${eventCode}`, current: true }, { label: "Danh sách", story: "US-07" }, { label: "Check-in", story: "US-08" }, { label: "Báo cáo", story: "US-10" }];
  return <div className="btc-shell">
    <BtcAppBar principal={data?.principal} nav={nav} onLogout={data ? () => void logout() : undefined} busy={busy} />
    {data && <div className="btc-eventbar"><div><strong>{data.event.name}</strong><span>{eventTime(data.event)} · {data.event.timezone}</span></div><Link href="/btc">Đổi sự kiện</Link></div>}
    {!data && <Link className="back-link" href="/btc">← Sự kiện được phân công</Link>}
    {busy && !data && <p role="status" className="btc-loading">Đang xác minh phiên và quyền với sự kiện này…</p>}
    {failure && <FailureNotice failure={failure} />}
    {data && <>
      <section className="btc-hero with-action">
        <div><p className="eyebrow">Tổng quan sự kiện</p><PageHeading>{data.event.name}</PageHeading><p>Theo dõi nhanh tình hình đăng ký và quyền của bạn trước khi đón tiếp tại cửa.</p></div>
        <button className="button secondary" onClick={() => void reload()} disabled={busy}>Đọc lại</button>
      </section>
      {can("report") ? <StatCards eventCode={eventCode} /> : <p className="btc-stat-note">Số liệu tổng quan cần quyền <strong>Xem báo cáo</strong>. Liên hệ người phụ trách nếu bạn cần.</p>}
      <div className="btc-bento">
        <section className="btc-card btc-next" aria-labelledby="btc-next-title">
          <p className="btc-card-label">Đón tiếp tại cửa</p><h2 id="btc-next-title">Danh sách người tham dự</h2>
          <p>Tìm theo tên, email hoặc mã đăng ký, lọc theo trạng thái và ghi nhận tham dự sẽ xuất hiện tại đây.</p>
          <ul className="btc-roadmap"><li><span>US-07</span>Tìm và lọc người tham dự</li><li><span>US-08</span>Check-in một lần{can("check_in") ? "" : " · bạn chưa có quyền"}</li><li><span>US-09</span>Hoàn tác có lý do{can("undo_check_in") ? "" : " · bạn chưa có quyền"}</li></ul>
        </section>
        <section className="btc-card" aria-labelledby="btc-info-title">
          <p className="btc-card-label">Thông tin</p><h2 id="btc-info-title">Lịch và địa điểm</h2>
          <dl><dt>Thời gian</dt><dd>{eventTime(data.event)} · {data.event.timezone}</dd><dt>Địa điểm</dt><dd>{data.event.location}</dd><dt>Mã sự kiện</dt><dd>{data.event.eventCode}</dd></dl>
        </section>
        <section className="btc-card accent" aria-labelledby="btc-perm-title">
          <p className="btc-card-label">Tài khoản</p><h2 id="btc-perm-title">Quyền của bạn</h2><PermissionGrid permissions={data.event.permissions} />
          <p className="helper">Quyền được kiểm ở máy chủ cho từng thao tác, không dựa vào nút hiển thị.</p>
        </section>
      </div>
    </>}
  </div>;
}
