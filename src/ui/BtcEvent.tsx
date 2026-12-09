"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BTC_PERMISSIONS, type BtcEventDetail, type BtcPermission, type BtcPrincipal, type BtcRegistrationList, type BtcRegistrationRow, type BtcRegistrationStatus, type BtcSummary, type BtcTeam, type BtcTeamMember, type BtcWorkspace } from "../contracts/btc-access";
import { isBtcPermission } from "../domain/btc-access";
import { BtcShell, Checking, FailureNotice, eventTime, initials, isSummary, isWorkspace, permissionLabels, PermissionGrid, useBtcResource, type NavItem } from "./BtcSession";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

type Tab = "overview" | "registrations" | "team";
const statusLabels: Record<BtcRegistrationStatus, string> = { registered: "Đã đăng ký", checked: "Đã tham dự", cancelled: "Đã hủy" };
function phase(event: BtcEventDetail) {
  const now = Date.now();
  if (Date.parse(event.endsAt) < now) return { label: "Đã diễn ra", tone: "past" };
  if (Date.parse(event.startsAt) <= now) return { label: "Đang diễn ra", tone: "live" };
  return { label: "Sắp diễn ra", tone: "upcoming" };
}
const tabs = (eventCode: string): { key: Tab | "check-in" | "report"; label: string; icon: string; href?: string }[] => [
  { key: "overview", label: "Tổng quan", icon: "◎", href: `/btc/events/${eventCode}` },
  { key: "registrations", label: "Người đăng ký", icon: "☰", href: `/btc/events/${eventCode}/registrations` },
  { key: "team", label: "Ban tổ chức", icon: "◉", href: `/btc/events/${eventCode}/team` },
  { key: "check-in", label: "Check-in", icon: "✓" },
  { key: "report", label: "Báo cáo", icon: "▤" },
];
const WorkspaceContext = createContext<BtcWorkspace | null>(null);
function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Tab sự kiện phải nằm trong BtcEventLayout.");
  return value;
}
function tabOf(pathname: string, eventCode: string): Tab {
  const rest = pathname.split(`/btc/events/${eventCode}`)[1] ?? "";
  return rest.startsWith("/registrations") ? "registrations" : rest.startsWith("/team") ? "team" : "overview";
}
/**
 * Layout một sự kiện (dùng chung cho mọi tab, giữ nguyên khi đổi tab): xác minh phiên + quyền `read` một lần,
 * rồi đầu trang và thanh tab; tab con chỉ tải phần dữ liệu riêng của nó.
 * Khung một sự kiện: xác minh phiên + quyền `read` của đúng event trước khi hiện gì,
 * rồi đầu trang (tên, trạng thái, lịch, địa điểm) và thanh tab dùng chung cho mọi tab.
 */
export function BtcEventLayout({ eventCode, children }: { eventCode: string; children: React.ReactNode }) {
  const tab = tabOf(usePathname(), eventCode);
  const accept = useCallback((value: unknown): value is BtcWorkspace => isWorkspace(value, eventCode), [eventCode]);
  const { data, failure, busy, leaving, reload, logout } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}`, accept);
  const items = tabs(eventCode);
  const nav: NavItem[] = items.map((item) => ({ label: item.label, icon: item.icon, href: item.href, current: item.key === tab, story: item.href ? undefined : "Sắp có" }));
  const current = items.find((item) => item.key === tab)!;
  const crumbs = [{ label: "Sự kiện", href: "/btc" }, ...(data ? [{ label: data.event.name, href: tab === "overview" ? undefined : current.href }] : []), ...(tab !== "overview" ? [{ label: current.label }] : [])];
  return <BtcShell principal={data?.principal} event={data?.event} nav={nav} crumbs={crumbs} busy={busy} onReload={data ? () => void reload() : undefined} onLogout={data ? () => void logout() : undefined}>
    {!data && !failure && <Checking leaving={leaving} text="Đang xác minh phiên và quyền với sự kiện này…" />}
    {failure && <FailureNotice failure={failure} />}
    {data && <>
      <header className="btc-event-head">
        <p className="btc-event-status"><span className={`btc-phase ${phase(data.event).tone}`}>{phase(data.event).label}</span>
          <span className={`btc-phase ${data.event.acceptingRegistrations ? "open" : "closed"}`}>{data.event.acceptingRegistrations ? "Đang nhận đăng ký" : "Đã đóng đăng ký"}</span></p>
        <PageHeading>{data.event.name}</PageHeading>
        <p className="btc-hero-meta"><span>{eventTime(data.event)}</span><span>{data.event.location}</span></p>
      </header>
      <nav className="btc-tabs" aria-label="Mục của sự kiện"><ul>{items.map((item) => <li key={item.key}>{item.href
        ? <Link className="btc-tab" href={item.href} aria-current={item.key === tab ? "page" : undefined}>{item.label}</Link>
        : <span className="btc-tab soon" aria-disabled="true" title="Sắp có">{item.label}<small>Sắp có</small></span>}</li>)}</ul></nav>
      <WorkspaceContext.Provider value={data}>{children}</WorkspaceContext.Provider>
    </>}
  </BtcShell>;
}
function StatCards({ eventCode }: { eventCode: string }) {
  const accept = useCallback((value: unknown): value is BtcSummary => isSummary(value), []);
  const { data, failure } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}/summary`, accept);
  const cards: [keyof BtcSummary, string, string][] = [["total", "Tổng đăng ký", "Gồm cả đăng ký đã hủy"], ["registered", "Chờ check-in", "Đã đăng ký, chưa đến"], ["checked", "Đã tham dự", "Đã ghi nhận check-in"], ["cancelled", "Đã hủy", "Không chờ check-in"]];
  if (failure) return <p className="btc-stat-note" role="status">Chưa tải được số liệu. Bấm “Đọc lại” để thử lại; không hiển thị số cũ.</p>;
  return <ul className="btc-stats" aria-label="Số liệu sự kiện" aria-busy={!data}>{cards.map(([key, label, hint]) => <li key={key} className={`btc-stat ${key}`}>
    <span className="btc-stat-label">{label}</span><strong>{data ? data[key] : "…"}</strong><span className="btc-stat-hint">{hint}</span>
  </li>)}</ul>;
}
function longTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(value));
}
export function BtcOverviewView() {
  const { event, principal } = useWorkspace();
  const eventCode = event.eventCode;
  return <>
    {event.permissions.includes("report") ? <StatCards eventCode={eventCode} /> : <p className="btc-stat-note">Số liệu tổng quan cần quyền <strong>Xem báo cáo</strong>. Liên hệ Ban tổ chức nếu bạn cần.</p>}
    <div className="btc-bento">
      <section className="btc-card" aria-labelledby="btc-about-title">
        <p className="btc-card-label">Giới thiệu</p><h2 id="btc-about-title">Về sự kiện</h2>
        <p className="btc-description">{event.description || "Sự kiện chưa có mô tả."}</p>
        <div className="btc-quick">
          <Link className="btc-quick-link" href={`/btc/events/${eventCode}/registrations`}><strong>Người đăng ký</strong><span>Tìm theo tên, email, mã và lọc trạng thái</span></Link>
          <Link className="btc-quick-link" href={`/btc/events/${eventCode}/team`}><strong>Ban tổ chức</strong><span>Ai phụ trách sự kiện và quyền của từng người</span></Link>
        </div>
      </section>
      <div className="btc-side">
        <section className="btc-card" aria-labelledby="btc-info-title">
          <p className="btc-card-label">Thông tin</p><h2 id="btc-info-title">Lịch và địa điểm</h2>
          <dl className="btc-info">
            <dt>Bắt đầu</dt><dd>{longTime(event.startsAt, event.timezone)}</dd>
            <dt>Kết thúc</dt><dd>{longTime(event.endsAt, event.timezone)}</dd>
            <dt>Múi giờ</dt><dd>{event.timezone}</dd>
            <dt>Địa điểm</dt><dd>{event.location}</dd>
            <dt>Đăng ký</dt><dd>{event.acceptingRegistrations ? "Đang nhận đăng ký" : "Đã đóng đăng ký"}</dd>
          </dl>
          <p><a href={`/events/${eventCode}`} target="_blank" rel="noreferrer">Xem trang sự kiện công khai ↗</a></p>
        </section>
        <section className="btc-card accent" aria-labelledby="btc-perm-title">
          <p className="btc-card-label">{principal.role === "admin" ? "Ban tổ chức" : "Cộng tác viên"}</p><h2 id="btc-perm-title">Quyền của bạn</h2>
          <PermissionGrid permissions={event.permissions} />
        </section>
      </div>
    </div>
  </>;
}

function isRegistrationList(value: unknown): value is BtcRegistrationList {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return Number.isSafeInteger(row.matched) && Number.isSafeInteger(row.eventTotal) && Number.isSafeInteger(row.limit) && Array.isArray(row.registrations)
    && row.registrations.every((item: BtcRegistrationRow) => !!item && typeof item.displayCode === "string" && typeof item.name === "string" && typeof item.email === "string"
      && item.status in statusLabels && typeof item.createdAt === "string" && (item.checkedAt === null || typeof item.checkedAt === "string"));
}
function RegistrationList({ event }: { event: BtcEventDetail }) {
  // Bộ lọc nằm trên URL để giữ ngữ cảnh khi quay lại (AC-07.3); giá trị lạ bị máy chủ bỏ qua.
  // Danh sách chỉ hiện sau khi khung đã xác minh phiên ở trình duyệt, nên đọc URL ở đây an toàn.
  const [input, setInput] = useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const [q, setQ] = useState(() => input.trim());
  const [status, setStatus] = useState<BtcRegistrationStatus | "">(() => { const value = new URLSearchParams(window.location.search).get("status"); return value === "registered" || value === "checked" || value === "cancelled" ? value : ""; });
  useEffect(() => { const timer = window.setTimeout(() => setQ(input.trim()), 300); return () => window.clearTimeout(timer); }, [input]);
  useEffect(() => {
    const params = new URLSearchParams(); if (q) params.set("q", q); if (status) params.set("status", status);
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
  }, [q, status]);
  const params = new URLSearchParams(); if (q) params.set("q", q); if (status) params.set("status", status);
  // Lỗi tải giữ kết quả cũ kèm nhãn “chưa làm mới” (AC-07.3); 401/403 vẫn bỏ dữ liệu.
  const { data: shown, failure, busy, reload } = useBtcResource(`/api/btc/events/${encodeURIComponent(event.eventCode)}/registrations${params.size ? `?${params}` : ""}`, isRegistrationList, { keepOnError: true });
  const filtered = !!q || !!status;
  const clear = () => { setInput(""); setQ(""); setStatus(""); };
  return <section aria-labelledby="btc-reg-title">
    <h2 id="btc-reg-title" className="visually-hidden">Danh sách người đăng ký</h2>
    <div className="btc-toolbar">
      <div className="btc-search"><label htmlFor="btc-reg-search" className="visually-hidden">Tìm người đăng ký</label>
        <input id="btc-reg-search" type="search" placeholder="Tìm theo tên, email hoặc mã FORCE-…" value={input} onChange={(e) => setInput(e.target.value)} maxLength={80} autoComplete="off" spellCheck={false} /></div>
      <div className="btc-filter" role="group" aria-label="Lọc theo trạng thái">
        {([["", "Tất cả"], ["registered", "Đã đăng ký"], ["checked", "Đã tham dự"], ["cancelled", "Đã hủy"]] as const).map(([value, label]) =>
          <button key={value} type="button" className="btc-filter-chip" aria-pressed={status === value} onClick={() => setStatus(value)}>{label}</button>)}
      </div>
    </div>
    {failure && failure !== "forbidden" && <p className="notice warning" role="status">Chưa làm mới được danh sách{shown ? "; đang hiện kết quả lần trước" : ""}. <button type="button" className="btc-link-button" onClick={() => void reload()}>Thử lại</button></p>}
    {failure === "forbidden" && <FailureNotice failure="forbidden" />}
    {!shown && !failure && <Checking leaving={false} text="Đang tải danh sách người đăng ký…" />}
    {shown && failure !== "forbidden" && <>
      <p className="btc-result-count" role="status" aria-live="polite">{busy ? "Đang tìm…" : shown.eventTotal === 0 ? "" : filtered ? `${shown.matched} kết quả phù hợp trên ${shown.eventTotal} người đăng ký` : `${shown.eventTotal} người đăng ký`}{shown.matched > shown.limit ? ` · hiện ${shown.limit} người đăng ký mới nhất, hãy tìm cụ thể hơn` : ""}</p>
      {shown.eventTotal === 0
        ? <div className="btc-empty"><h2>Chưa có ai đăng ký</h2><p>Khi có người đăng ký qua trang sự kiện công khai, họ sẽ xuất hiện ở đây.</p></div>
        : shown.registrations.length === 0
          ? <div className="btc-empty"><h2>Không có người phù hợp</h2><p>Không ai khớp với từ khóa hoặc trạng thái đang chọn.</p><button type="button" className="button secondary" onClick={clear}>Bỏ lọc</button></div>
          : <div className="btc-table-wrap"><table className="btc-table">
            <thead><tr><th scope="col">Mã</th><th scope="col">Người đăng ký</th><th scope="col">Trạng thái</th><th scope="col">Đăng ký lúc</th></tr></thead>
            <tbody>{shown.registrations.map((row) => <tr key={row.displayCode}>
              <td className="btc-code">{row.displayCode}</td>
              <td><strong>{row.name}</strong><span>{row.email}</span></td>
              <td><span className={`btc-status ${row.status}`}>{statusLabels[row.status]}</span>{row.checkedAt && <span>{longTime(row.checkedAt, event.timezone)}</span>}</td>
              <td>{longTime(row.createdAt, event.timezone)}</td>
            </tr>)}</tbody>
          </table></div>}
    </>}
  </section>;
}
export function BtcRegistrationsView() {
  return <RegistrationList event={useWorkspace().event} />;
}

function isTeam(value: unknown): value is BtcTeam {
  return !!value && typeof value === "object" && Array.isArray((value as BtcTeam).team) && (value as BtcTeam).team.every((member: BtcTeamMember) =>
    !!member && typeof member.displayName === "string" && typeof member.email === "string" && (member.role === "admin" || member.role === "member") && Array.isArray(member.permissions) && member.permissions.every(isBtcPermission));
}
function TeamList({ eventCode, principal }: { eventCode: string; principal: BtcPrincipal }) {
  const { data, failure } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}/team`, isTeam);
  if (failure) return <FailureNotice failure={failure} />;
  if (!data) return <Checking leaving={false} text="Đang tải ban tổ chức…" />;
  const describe = (permissions: BtcPermission[]) => permissions.length === BTC_PERMISSIONS.length ? ["Toàn quyền với sự kiện"] : permissions.map((item) => permissionLabels[item]);
  return <section aria-labelledby="btc-team-title">
    <div className="btc-section-row"><h2 id="btc-team-title" className="btc-section-title">Ban tổ chức <span>{data.team.length}</span></h2>
      {principal.role === "admin" && <Link className="button secondary" href="/btc/users">Phân công người dùng</Link>}</div>
    <ul className="btc-team">{data.team.map((member) => <li key={member.email}>
      <span className="btc-avatar" aria-hidden="true">{initials(member.displayName)}</span>
      <div><strong>{member.displayName}{member.email === principal.email && <small> (bạn)</small>}</strong><span>{member.email}</span></div>
      <span className={`btc-role ${member.role}`}>{member.role === "admin" ? "Ban tổ chức" : "Cộng tác viên"}</span>
      <ul className="btc-team-perms" aria-label={`Quyền của ${member.displayName}`}>{describe(member.permissions).map((label) => <li key={label}>{label}</li>)}</ul>
    </li>)}</ul>
    <p className="helper">Ban tổ chức quản lý mọi sự kiện. Cộng tác viên chỉ thấy sự kiện được phân công, với quyền được cấp.</p>
  </section>;
}
export function BtcTeamView() {
  const { event, principal } = useWorkspace();
  return <TeamList eventCode={event.eventCode} principal={principal} />;
}
