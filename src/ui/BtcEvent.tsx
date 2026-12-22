"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BTC_PERMISSIONS, type BtcCheckInResult, type BtcUndoCheckInResult, type BtcEventDetail, type BtcPermission, type BtcPrincipal, type BtcRegistrationDetail, type BtcRegistrationList, type BtcRegistrationRow, type BtcRegistrationStatus, type BtcSummary, type BtcTeam, type BtcTeamMember, type BtcWorkspace } from "../contracts/btc-access";
import { isBtcPermission, parseBtcCheckIn, parseBtcRegistrationQuery, parseBtcUndoCheckIn } from "../domain/btc-access";
import { BTC_PENDING_PREFIX, BTC_UNDO_PENDING_PREFIX, BtcShell, Checking, clearPendingBtcMutations, FailureNotice, eventTime, initials, isSummary, isWorkspace, permissionLabels, PermissionGrid, useBtcResource, type NavItem } from "./BtcSession";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

type Tab = "overview" | "registrations" | "team" | "report";
const statusLabels: Record<BtcRegistrationStatus, string> = { registered: "Đã đăng ký", checked: "Đã tham dự", cancelled: "Đã hủy" };
function phase(event: BtcEventDetail) {
  const now = Date.now();
  if (Date.parse(event.endsAt) < now) return { label: "Đã diễn ra", tone: "past" };
  if (Date.parse(event.startsAt) <= now) return { label: "Đang diễn ra", tone: "live" };
  return { label: "Sắp diễn ra", tone: "upcoming" };
}
const tabs = (eventCode: string): { key: Tab; label: string; icon: string; href: string }[] => [
  { key: "overview", label: "Tổng quan", icon: "◎", href: `/btc/events/${eventCode}` },
  { key: "registrations", label: "Người đăng ký", icon: "☰", href: `/btc/events/${eventCode}/registrations` },
  { key: "team", label: "Ban tổ chức", icon: "◉", href: `/btc/events/${eventCode}/team` },
  { key: "report", label: "Báo cáo", icon: "▤", href: `/btc/events/${eventCode}/report` },
];
const WorkspaceContext = createContext<BtcWorkspace | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Tab sự kiện phải nằm trong BtcEventLayout.");
  return value;
}
function tabOf(pathname: string, eventCode: string): Tab {
  const rest = pathname.split(`/btc/events/${eventCode}`)[1] ?? "";
  return rest.startsWith("/registrations")
    ? "registrations"
    : rest.startsWith("/team")
      ? "team"
      : rest.startsWith("/report")
        ? "report"
        : "overview";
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
  const router = useRouter();
  // Bộ lọc nằm trên URL để giữ ngữ cảnh khi quay lại (AC-07.3); giá trị lạ bị máy chủ bỏ qua.
  // Danh sách chỉ hiện sau khi khung đã xác minh phiên ở trình duyệt, nên đọc URL ở đây an toàn.
  const [initial] = useState(() => parseBtcRegistrationQuery(new URLSearchParams(window.location.search)));
  const [input, setInput] = useState(initial.q);
  const [q, setQ] = useState(initial.q);
  const [status, setStatus] = useState<BtcRegistrationStatus | "">(initial.status ?? "");
  const timerRef = useRef<number | null>(null);
  useEffect(() => {
    const nextQ = input.trim().replace(/\s+/gu, " ").slice(0, 80);
    if (nextQ === q) return;
    timerRef.current = window.setTimeout(() => setQ(nextQ), 300);
    return () => { if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; } };
  }, [input, q]);
  useEffect(() => {
    const params = new URLSearchParams(); if (q) params.set("q", q); if (status) params.set("status", status);
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
  }, [q, status]);
  const params = new URLSearchParams(); if (q) params.set("q", q); if (status) params.set("status", status);
  // Lỗi tải giữ kết quả cũ kèm nhãn “chưa làm mới” (AC-07.3); 401/403 vẫn bỏ dữ liệu.
  const { data: shown, failure, busy, reload } = useBtcResource(`/api/btc/events/${encodeURIComponent(event.eventCode)}/registrations${params.size ? `?${params}` : ""}`, isRegistrationList, { keepOnError: true });
  const filtered = !!q || !!status;
  const stale = failure === "unavailable" && !!shown;
  const clear = () => {
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
    setInput(""); setQ(""); setStatus("");
  };
  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
    const nextQ = input.trim().replace(/\s+/gu, " ").slice(0, 80);
    if (nextQ === q) void reload();
    else setQ(nextQ);
  };
  const querySuffix = params.size ? `?${params}` : "";
  const detailHref = (displayCode: string) => `/btc/events/${encodeURIComponent(event.eventCode)}/registrations/${encodeURIComponent(displayCode)}${querySuffix}`;
  return <section aria-labelledby="btc-reg-title">
    <h2 id="btc-reg-title" className="visually-hidden">Danh sách người đăng ký</h2>
    <div className="btc-toolbar">
      <form className="btc-search" role="search" onSubmit={submitSearch}>
        <label htmlFor="btc-reg-search" className="visually-hidden">Tìm người đăng ký</label>
        <input id="btc-reg-search" type="search" placeholder="Tìm theo tên, email hoặc mã FORCE-…" value={input} onChange={(e) => setInput(e.target.value)} maxLength={80} autoComplete="off" spellCheck={false} />
      </form>
      <div className="btc-filter" role="group" aria-label="Lọc theo trạng thái">
        {([["", "Tất cả"], ["registered", "Đã đăng ký"], ["checked", "Đã tham dự"], ["cancelled", "Đã hủy"]] as const).map(([value, label]) =>
          <button key={value} type="button" className="btc-filter-chip" aria-pressed={status === value} onClick={() => setStatus(value)}>{label}</button>)}
      </div>
    </div>
    {failure === "unavailable" && <p className="notice warning" role="status">Chưa làm mới được danh sách{shown ? "; đang giữ kết quả lần trước (chưa làm mới)" : ""}. <button type="button" className="btc-link-button" onClick={() => void reload()} disabled={busy}>Thử lại</button></p>}
    {failure === "forbidden" && <FailureNotice failure="forbidden" />}
    {!shown && !failure && <Checking leaving={false} text="Đang tải danh sách người đăng ký…" />}
    {shown && failure !== "forbidden" && <>
      <p className="btc-result-count" role="status" aria-live="polite">{busy ? "Đang tìm…" : stale ? "Đang hiện kết quả lần trước (chưa làm mới)" : shown.eventTotal === 0 ? "" : filtered ? `${shown.matched} kết quả phù hợp trên ${shown.eventTotal} người đăng ký` : `${shown.eventTotal} người đăng ký`}{!stale && shown.matched > shown.limit ? ` · hiện ${shown.limit} người đăng ký mới nhất, hãy tìm cụ thể hơn` : ""}</p>
      {shown.eventTotal === 0
        ? <div className="btc-empty"><h2>Chưa có ai đăng ký</h2><p>Khi có người đăng ký qua trang sự kiện công khai, họ sẽ xuất hiện ở đây.</p></div>
        : shown.registrations.length === 0
          ? <div className="btc-empty"><h2>Không có người phù hợp</h2><p>Không ai khớp với từ khóa hoặc trạng thái đang chọn.</p><button type="button" className="button secondary" onClick={clear}>Bỏ lọc</button></div>
          : <div className="btc-table-wrap"><table className="btc-table">
            <thead><tr><th scope="col">Mã</th><th scope="col">Người đăng ký</th><th scope="col">Trạng thái</th><th scope="col">Đăng ký lúc</th><th scope="col"><span className="visually-hidden">Chi tiết</span></th></tr></thead>
            <tbody>{shown.registrations.map((row) => {
              const href = detailHref(row.displayCode);
              return <tr key={row.displayCode} onClick={(e) => {
                if ((e.target as HTMLElement).closest("a, button") || window.getSelection()?.toString()) return;
                router.push(href);
              }}>
                <td className="btc-code">{row.displayCode}</td>
                <td><strong>{row.name}</strong><span>{row.email}</span></td>
                <td><span className={`btc-status ${row.status}`}>{statusLabels[row.status]}</span>{row.checkedAt && <span>{longTime(row.checkedAt, event.timezone)}</span>}</td>
                <td>{longTime(row.createdAt, event.timezone)}</td>
                <td className="btc-table-action"><Link className="button secondary btc-detail-link" href={href} aria-label={`Xem chi tiết ${row.name} (${row.displayCode})`}>Chi tiết</Link></td>
              </tr>;
            })}</tbody>
          </table></div>}
    </>}
  </section>;
}
export function BtcRegistrationsView() {
  return <RegistrationList event={useWorkspace().event} />;
}

type PendingBtcCheckIn = {
  principalEmail: string;
  eventCode: string;
  displayCode: string;
  registrationId: string;
  expectedVersion: number;
  requestKey: string;
};
const checkInStorageKey = (eventCode: string, displayCode: string) =>
  `${BTC_PENDING_PREFIX}${eventCode}:${displayCode.trim().toUpperCase()}`;

function isCheckInResult(value: unknown, registrationId: string, displayCode: string): value is BtcCheckInResult {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return row.registrationId === registrationId && row.displayCode === displayCode && row.status === "checked"
    && Number.isSafeInteger(row.version) && (row.version as number) > 1
    && typeof row.checkedAt === "string" && Number.isFinite(Date.parse(row.checkedAt));
}
function readPendingBtcCheckIn(eventCode: string, displayCode: string, principalEmail: string): PendingBtcCheckIn | null {
  if (typeof window === "undefined") return null;
  const key = checkInStorageKey(eventCode, displayCode);
  let raw: string | null = null;
  try { raw = sessionStorage.getItem(key); } catch { return null; }
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid pending");
    if (typeof value.principalEmail !== "string" || value.principalEmail !== principalEmail) {
      // Đổi tài khoản BTC trên cùng tab: dọn toàn bộ pending cũ, không tự gửi lại dưới quyền người mới.
      clearPendingBtcMutations();
      return null;
    }
    const normalizedCode = displayCode.trim().toUpperCase();
    if (value.eventCode !== eventCode || value.displayCode !== normalizedCode) throw new Error("Scope mismatch");
    const parsed = parseBtcCheckIn(value);
    return { principalEmail, eventCode, displayCode: normalizedCode, ...parsed };
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* Bỏ qua khi không xóa được. */ }
    return null;
  }
}
type PendingBtcUndo = {
  principalEmail: string;
  eventCode: string;
  displayCode: string;
  registrationId: string;
  expectedVersion: number;
  requestKey: string;
  reason: string;
};
const undoStorageKey = (eventCode: string, displayCode: string) =>
  `${BTC_UNDO_PENDING_PREFIX}${eventCode}:${displayCode.trim().toUpperCase()}`;
function isUndoResult(value: unknown, registrationId: string, displayCode: string): value is BtcUndoCheckInResult {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return row.registrationId === registrationId && row.displayCode === displayCode && row.status === "registered"
    && Number.isSafeInteger(row.version) && (row.version as number) > 1 && row.checkedAt === null;
}
function readPendingBtcUndo(eventCode: string, displayCode: string, principalEmail: string): PendingBtcUndo | null {
  if (typeof window === "undefined") return null;
  const key = undoStorageKey(eventCode, displayCode);
  let raw: string | null = null;
  try { raw = sessionStorage.getItem(key); } catch { return null; }
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid pending");
    if (value.principalEmail !== principalEmail) { clearPendingBtcMutations(); return null; }
    const normalizedCode = displayCode.trim().toUpperCase();
    if (value.eventCode !== eventCode || value.displayCode !== normalizedCode) throw new Error("Scope mismatch");
    const parsed = parseBtcUndoCheckIn(value);
    return { principalEmail, eventCode, displayCode: normalizedCode, ...parsed };
  } catch {
    try { sessionStorage.removeItem(key); } catch { /* Không xóa được vẫn an toàn. */ }
    return null;
  }
}
function isRegistrationDetail(value: unknown, eventCode: string): value is BtcRegistrationDetail {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.registrationId === "string" && typeof row.displayCode === "string" && row.eventCode === eventCode
    && typeof row.name === "string" && typeof row.email === "string" && typeof row.status === "string" && row.status in statusLabels
    && Number.isSafeInteger(row.version) && (row.version as number) > 0
    && typeof row.createdAt === "string" && (row.checkedAt === null || typeof row.checkedAt === "string");
}
function RegistrationDetail({ event, principal, displayCode }: { event: BtcEventDetail; principal: BtcPrincipal; displayCode: string }) {
  const router = useRouter();
  const canCheckIn = event.permissions.includes("check_in");
  const canUndo = event.permissions.includes("undo_check_in");
  const storageKey = checkInStorageKey(event.eventCode, displayCode);
  const undoKey = undoStorageKey(event.eventCode, displayCode);
  const [backHref] = useState(() => {
    const parsed = parseBtcRegistrationQuery(new URLSearchParams(window.location.search));
    const params = new URLSearchParams();
    if (parsed.q) params.set("q", parsed.q);
    if (parsed.status) params.set("status", parsed.status);
    return `/btc/events/${encodeURIComponent(event.eventCode)}/registrations${params.size ? `?${params}` : ""}`;
  });
  const [pending, setPending] = useState<PendingBtcCheckIn | null>(() => readPendingBtcCheckIn(event.eventCode, displayCode, principal.email));
  const [checkedResult, setCheckedResult] = useState<BtcCheckInResult | null>(null);
  const [checkInBusy, setCheckInBusy] = useState(false);
  const [undoPending, setUndoPending] = useState<PendingBtcUndo | null>(() => readPendingBtcUndo(event.eventCode, displayCode, principal.email));
  const [undoBusy, setUndoBusy] = useState(false);
  const [undoResult, setUndoResult] = useState<BtcUndoCheckInResult | null>(null);
  const [undoReason, setUndoReason] = useState("");
  const [undoReasonError, setUndoReasonError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [alertState, setAlertState] = useState<{ title: string; message: string; tone: "warning" | "danger"; tick: number } | null>(() =>
    readPendingBtcCheckIn(event.eventCode, displayCode, principal.email)
      ? {
          title: "Chưa xác định kết quả check-in",
          message: "Lượt xác nhận trước đang được giữ trong tab này. Bấm “Đối soát lượt check-in” để gửi lại đúng lượt đó, không tạo lượt mới.",
          tone: "warning",
          tick: 0,
        }
      : null,
  );
  const [successState, setSuccessState] = useState<{ title: string; message: string; tick: number } | null>(null);
  const accept = useCallback((value: unknown): value is BtcRegistrationDetail => isRegistrationDetail(value, event.eventCode), [event.eventCode]);
  const { data: fetched, failure, busy, reload } = useBtcResource(
    `/api/btc/events/${encodeURIComponent(event.eventCode)}/registrations/${encodeURIComponent(displayCode)}`,
    accept,
    { keepOnError: true },
  );
  const matchedCheck = fetched && checkedResult?.registrationId === fetched.registrationId && checkedResult.version >= fetched.version ? checkedResult : null;
  const matchedUndo = fetched && undoResult?.registrationId === fetched.registrationId && undoResult.version >= fetched.version ? undoResult : null;
  const data = !fetched
    ? null
    : matchedUndo && (!matchedCheck || matchedUndo.version > matchedCheck.version)
      ? { ...fetched, status: "registered" as const, version: matchedUndo.version, checkedAt: null }
      : matchedCheck
        ? { ...fetched, status: "checked" as const, version: matchedCheck.version, checkedAt: matchedCheck.checkedAt }
        : fetched;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const undoDialogRef = useRef<HTMLDialogElement>(null);
  const undoOpenerRef = useRef<HTMLButtonElement>(null);
  const undoReasonRef = useRef<HTMLTextAreaElement>(null);
  const focused = useRef(false);
  const inFlightRef = useRef(false);
  const undoInFlightRef = useRef(false);
  const mountedRef = useRef(false);
  const tickRef = useRef(0);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  useEffect(() => {
    if (fetched && !focused.current) { focused.current = true; headingRef.current?.focus(); }
  }, [fetched]);
  useEffect(() => {
    if (alertState && alertState.tick > 0) alertRef.current?.focus();
  }, [alertState]);
  useEffect(() => {
    if (successState) successRef.current?.focus();
  }, [successState]);
  function showAlert(title: string, message: string, tone: "warning" | "danger" = "warning") {
    tickRef.current += 1;
    setSuccessState(null);
    setAlertState({ title, message, tone, tick: tickRef.current });
  }
  function clearPending() {
    try { sessionStorage.removeItem(storageKey); } catch { /* Không xóa được vẫn an toàn khi replay. */ }
    setPending(null);
  }
  async function sendCheckIn(command: PendingBtcCheckIn) {
    if (inFlightRef.current || busy) return;
    if (!navigator.onLine) {
      showAlert("Chưa xác định kết quả check-in", "Đang mất kết nối. Lượt gửi vẫn được giữ trong tab này; hãy kết nối lại rồi bấm “Đối soát lượt check-in”.");
      return;
    }
    inFlightRef.current = true;
    setCheckInBusy(true);
    setAlertState(null);
    setSuccessState(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/check-in`, {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: command.registrationId,
          expectedVersion: command.expectedVersion,
          requestKey: command.requestKey,
        }),
      });
      const body = await response.json().catch(() => null) as { code?: unknown; message?: unknown; data?: unknown; requestId?: unknown } | null;
      if (response.status === 401) {
        clearPendingBtcMutations();
        if (!mountedRef.current) return;
        setPending(null);
        setSessionExpired(true);
        router.replace("/btc/login?reason=expired");
        return;
      }
      if (response.ok) {
        if (!body || typeof body.requestId !== "string" || !body.requestId.trim() || !isCheckInResult(body.data, command.registrationId, command.displayCode)) {
          throw new Error("Invalid check-in result");
        }
        try { sessionStorage.removeItem(storageKey); } catch { /* Bỏ qua lỗi xóa sau commit. */ }
        if (!mountedRef.current) return;
        setPending(null);
        setUndoResult(null);
        setCheckedResult(body.data);
        tickRef.current += 1;
        setSuccessState({
          title: "Đã ghi nhận tham dự",
          message: `Đã ghi nhận tham dự cho ${body.data.displayCode}. Trạng thái hiện tại là “Đã tham dự”.`,
          tick: tickRef.current,
        });
        return;
      }
      if (response.status === 403) {
        clearPending();
        if (!mountedRef.current) return;
        showAlert("Không có quyền thực hiện", typeof body?.message === "string" && body.message ? body.message : "Bạn chưa có quyền thực hiện thao tác này.", "danger");
        void reload();
        return;
      }
      if (response.status === 404) {
        clearPending();
        if (!mountedRef.current) return;
        void reload();
        return;
      }
      if ((response.status === 409 && body?.code === "STATE_CONFLICT") || response.status === 422) {
        clearPending();
        if (!mountedRef.current) return;
        setCheckedResult(null);
        const reason = typeof body?.message === "string" && body.message ? body.message : "Trạng thái hoặc phiên bản hồ sơ đã thay đổi trên máy chủ.";
        showAlert("Không thể ghi nhận tham dự", `${reason} Đã đọc lại trạng thái hiện tại để đối chiếu.`, "warning");
        void reload();
        return;
      }
      throw new Error("Temporary failure");
    } catch {
      if (!mountedRef.current) return;
      showAlert(
        "Chưa xác định kết quả check-in",
        "Chưa nhận được phản hồi xác định từ máy chủ. Lượt gửi đang được giữ trong tab này; hãy kiểm tra kết nối rồi bấm “Đối soát lượt check-in” để gửi lại đúng lượt đó, không tạo lượt mới.",
        "warning",
      );
    } finally {
      window.clearTimeout(timeout);
      inFlightRef.current = false;
      if (mountedRef.current) setCheckInBusy(false);
    }
  }
  function confirmCheckIn() {
    if (!data || data.status !== "registered" || !canCheckIn || inFlightRef.current || busy) return;
    if (!navigator.onLine) {
      showAlert("Đang mất kết nối", "Đang mất kết nối. Chưa thể cập nhật trạng thái; hồ sơ vẫn giữ nguyên.");
      return;
    }
    const command: PendingBtcCheckIn = {
      principalEmail: principal.email,
      eventCode: event.eventCode,
      displayCode: data.displayCode,
      registrationId: data.registrationId,
      expectedVersion: data.version,
      requestKey: crypto.randomUUID(),
    };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(command));
    } catch {
      showAlert("Chưa thể gửi yêu cầu", "Trình duyệt không cho phép giữ tạm lượt gửi trong tab này. Hãy bật lưu trữ phiên rồi thử lại.");
      return;
    }
    setPending(command);
    void sendCheckIn(command);
  }
  function clearUndoPending() {
    try { sessionStorage.removeItem(undoKey); } catch { /* Dữ liệu hợp lệ vẫn được máy chủ xác nhận. */ }
    setUndoPending(null);
  }
  async function sendUndo(command: PendingBtcUndo) {
    if (undoInFlightRef.current || busy) return;
    if (!navigator.onLine) {
      showAlert("Chưa xác định kết quả hoàn tác", "Đang mất kết nối. Lượt hoàn tác đang được giữ trong tab; kết nối lại rồi đối soát cùng lượt.");
      return;
    }
    undoInFlightRef.current = true;
    setUndoBusy(true);
    setAlertState(null);
    setSuccessState(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/undo-check-in`, {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: command.registrationId,
          expectedVersion: command.expectedVersion,
          requestKey: command.requestKey,
          reason: command.reason,
        }),
      });
      const body = await response.json().catch(() => null) as { code?: unknown; message?: unknown; fieldErrors?: Record<string, string>; data?: unknown; requestId?: unknown } | null;
      if (response.status === 401) {
        clearPendingBtcMutations();
        if (!mountedRef.current) return;
        setUndoPending(null);
        setSessionExpired(true);
        router.replace("/btc/login?reason=expired");
        return;
      }
      if (response.ok) {
        if (!body || typeof body.requestId !== "string" || !body.requestId.trim() || !isUndoResult(body.data, command.registrationId, command.displayCode)) {
          throw new Error("Invalid undo result");
        }
        try { sessionStorage.removeItem(undoKey); } catch { /* Bỏ qua lỗi xóa sau commit. */ }
        if (!mountedRef.current) return;
        setUndoPending(null);
        setCheckedResult(null);
        setUndoResult(body.data);
        tickRef.current += 1;
        setSuccessState({
          title: "Đã hoàn tác tham dự",
          message: `Đã hoàn tác tham dự cho ${body.data.displayCode}; lý do đã được lưu cùng dấu vết. Trạng thái hiện tại là “Đã đăng ký”.`,
          tick: tickRef.current,
        });
        return;
      }
      if (response.status === 403) {
        clearUndoPending();
        showAlert("Không có quyền hoàn tác", typeof body?.message === "string" && body.message ? body.message : "Bạn chưa có quyền hoàn tác tham dự.", "danger");
        void reload();
        return;
      }
      if (response.status === 404) {
        clearUndoPending();
        void reload();
        return;
      }
      if ((response.status === 409 && body?.code === "STATE_CONFLICT") || response.status === 422) {
        clearUndoPending();
        setUndoReason(command.reason);
        setUndoReasonError(body?.fieldErrors?.reason ?? "");
        const reason = typeof body?.message === "string" && body.message ? body.message : "Lý do hoặc phiên bản hồ sơ không hợp lệ.";
        showAlert("Không thể hoàn tác tham dự", reason, "warning");
        void reload();
        return;
      }
      throw new Error("Temporary failure");
    } catch {
      if (!mountedRef.current) return;
      showAlert(
        "Chưa xác định kết quả hoàn tác",
        "Chưa nhận được phản hồi xác định. Lượt hoàn tác được giữ trong tab; kết nối lại rồi bấm “Đối soát lượt hoàn tác” để gửi lại cùng payload.",
        "warning",
      );
    } finally {
      window.clearTimeout(timeout);
      undoInFlightRef.current = false;
      if (mountedRef.current) setUndoBusy(false);
    }
  }
  function openUndoDialog() {
    if (!data || data.status !== "checked" || !canUndo || undoInFlightRef.current || busy) return;
    setUndoReason("");
    setUndoReasonError("");
    undoDialogRef.current?.showModal();
    window.setTimeout(() => undoReasonRef.current?.focus(), 0);
  }
  function confirmUndo() {
    if (!data || data.status !== "checked" || !canUndo || undoInFlightRef.current || busy) return;
    let reason = "";
    try { reason = undoReason.replace(/\0/g, "").trim(); } catch { reason = ""; }
    if ([...reason].length < 1 || [...reason].length > 300) {
      setUndoReasonError("Nhập lý do từ 1 đến 300 ký tự.");
      undoReasonRef.current?.focus();
      return;
    }
    if (!navigator.onLine) {
      setUndoReasonError("Đang mất kết nối. Chưa thể cập nhật trạng thái.");
      undoReasonRef.current?.focus();
      return;
    }
    const command: PendingBtcUndo = {
      principalEmail: principal.email,
      eventCode: event.eventCode,
      displayCode: data.displayCode,
      registrationId: data.registrationId,
      expectedVersion: data.version,
      requestKey: crypto.randomUUID(),
      reason,
    };
    try { sessionStorage.setItem(undoKey, JSON.stringify(command)); }
    catch {
      setUndoReasonError("Trình duyệt không cho giữ lượt hoàn tác trong tab. Hãy bật lưu trữ phiên rồi thử lại.");
      undoReasonRef.current?.focus();
      return;
    }
    undoDialogRef.current?.close();
    setUndoPending(command);
    void sendUndo(command);
  }
  if (sessionExpired) return <Checking leaving={true} text="Đang chuyển tới trang đăng nhập…" />;
  if (failure === "forbidden") return <FailureNotice failure="forbidden" />;
  if (failure === "not_found") {
    return <div className="notice warning" role="alert">
      <h2>Không tìm thấy người đăng ký</h2>
      <p>Mã đăng ký này không có trong sự kiện hiện tại. Kiểm tra lại mã hoặc quay lại danh sách để tìm.</p>
      <p><Link className="button secondary" href={backHref}>← Quay lại danh sách</Link></p>
    </div>;
  }
  if (failure === "invalid") {
    return <div className="notice danger" role="alert">
      <h2>Mã đăng ký không hợp lệ</h2>
      <p>Mã đăng ký cần theo định dạng như FORCE-001.</p>
      <p><Link className="button secondary" href={backHref}>← Quay lại danh sách</Link></p>
    </div>;
  }
  if (!data && failure === "unavailable") {
    return <div className="notice warning" role="alert">
      <h2>Chưa tải được chi tiết</h2>
      <p>Chưa đọc được từ máy chủ. Kiểm tra kết nối rồi thử lại.</p>
      <div className="actions">
        <button type="button" className="button secondary" onClick={() => void reload()} disabled={busy}>Thử lại</button>
        <Link className="button secondary" href={backHref}>← Quay lại danh sách</Link>
      </div>
    </div>;
  }
  if (!data) return <Checking leaving={false} text="Đang tải chi tiết người đăng ký…" />;
  const ownPending = canCheckIn && pending?.registrationId === data.registrationId ? pending : null;
  const ownUndoPending = canUndo && undoPending?.registrationId === data.registrationId ? undoPending : null;
  return <section aria-labelledby="btc-reg-detail-title">
    <div className="btc-detail-top">
      <Link className="back-link" href={backHref}>← Quay lại danh sách</Link>
      <button type="button" className="button secondary btc-reload" onClick={() => void reload()} disabled={busy || checkInBusy}>{busy ? "Đang tải…" : "Làm mới"}</button>
    </div>
    {failure === "unavailable" && <p className="notice warning" role="status">Chưa làm mới được chi tiết; đang giữ thông tin lần trước (chưa làm mới). <button type="button" className="btc-link-button" onClick={() => void reload()} disabled={busy || checkInBusy}>Thử lại</button></p>}
    <div className="btc-card btc-detail-card">
      <div className="btc-detail-head">
        <div><p className="btc-card-label">{data.displayCode}</p><h2 id="btc-reg-detail-title" ref={headingRef} tabIndex={-1}>{data.name}</h2></div>
        <span className={`btc-status ${data.status}`}>{statusLabels[data.status]}</span>
      </div>
      <dl className="btc-info">
        <dt>Mã đối chiếu</dt><dd className="btc-code">{data.displayCode}</dd>
        <dt>Họ tên</dt><dd>{data.name}</dd>
        <dt>Email</dt><dd>{data.email}</dd>
        <dt>Trạng thái</dt><dd>{statusLabels[data.status]}</dd>
        <dt>Đăng ký lúc</dt><dd>{longTime(data.createdAt, event.timezone)}</dd>
        {data.checkedAt && <><dt>Tham dự lúc</dt><dd>{longTime(data.checkedAt, event.timezone)}</dd></>}
        <dt>Phiên bản hồ sơ</dt><dd>{data.version}</dd>
      </dl>
      <div className="btc-checkin-box">
        {alertState && <div ref={alertRef} tabIndex={-1} role="alert" aria-labelledby="btc-checkin-alert-title" className={`notice ${alertState.tone}`}>
          <h3 id="btc-checkin-alert-title">{alertState.title}</h3>
          <p>{alertState.message}</p>
        </div>}
        {successState && !alertState && <div ref={successRef} tabIndex={-1} role="status" aria-labelledby="btc-checkin-success-title" className="notice success">
          <h3 id="btc-checkin-success-title">{successState.title}</h3>
          <p>{successState.message}</p>
        </div>}
        {!canCheckIn && data.status !== "checked"
          ? <p className="btc-checkin-reason" role="note">Bạn chưa có quyền thực hiện thao tác này. Cần quyền <strong>Ghi nhận tham dự</strong> trên sự kiện để xác nhận tại bàn.</p>
          : ownPending
            ? <div className="btc-checkin-actions">
              <button type="button" className="button primary" onClick={() => void sendCheckIn(ownPending)} disabled={busy || checkInBusy}>
                {checkInBusy ? "Đang đối soát check-in…" : "Đối soát lượt check-in"}
              </button>
              <p className="btc-checkin-reason" role="status" aria-live="polite">
                {checkInBusy ? "Đang gửi lại cùng lượt xác nhận tới máy chủ…" : "Giữ nguyên mã yêu cầu của lượt trước để đối soát an toàn, không tạo lượt mới."}
              </p>
            </div>
            : data.status === "registered"
              ? <div className="btc-checkin-actions">
                <button type="button" className="button primary" onClick={confirmCheckIn} disabled={busy || checkInBusy}>
                  {checkInBusy ? "Đang xác nhận check-in…" : "Xác nhận check-in"}
                </button>
                <p className="btc-checkin-reason" role="status" aria-live="polite">
                  {checkInBusy ? "Đang chờ máy chủ xác nhận tham dự…" : "Đối chiếu họ tên, email và mã với người đang có mặt trước khi xác nhận."}
                </p>
              </div>
            : data.status === "checked"
              ? <>
                {canCheckIn && <div className="btc-checkin-actions">
                  <button type="button" className="button secondary" disabled>Xác nhận check-in</button>
                  <p className="btc-checkin-reason">Hồ sơ này đã được ghi nhận tham dự trước đó, không cộng lặp.</p>
                </div>}
                <div className="btc-checkin-actions">
                  {ownUndoPending
                    ? <button type="button" className="button secondary" onClick={() => void sendUndo(ownUndoPending)} disabled={busy || undoBusy}>
                        {undoBusy ? "Đang đối soát hoàn tác…" : "Đối soát lượt hoàn tác"}
                      </button>
                    : canUndo
                      ? <button ref={undoOpenerRef} type="button" className="button secondary" onClick={openUndoDialog} disabled={busy || undoBusy || checkInBusy}>
                          Hoàn tác ghi nhận tham dự
                        </button>
                      : <button type="button" className="button secondary" disabled>Hoàn tác ghi nhận tham dự</button>}
                  <p className="btc-checkin-reason">
                    {undoBusy
                      ? "Đang hoàn tác cùng dấu vết trong giao dịch máy chủ…"
                      : !canUndo
                        ? "Bạn chưa có quyền hoàn tác tham dự. Cần quyền riêng trên sự kiện."
                        : "Chỉ hoàn tác hồ sơ đã tham dự; lý do bắt buộc và được lưu cùng audit."}
                  </p>
                </div>
              </>
              : <div className="btc-checkin-actions">
                <button type="button" className="button secondary" disabled>Xác nhận check-in</button>
                <p className="btc-checkin-reason">
                  Hồ sơ này đã hủy đăng ký nên không thể ghi nhận tham dự.
                </p>
              </div>}
      </div>
      <p className="btc-detail-note">Thông tin chỉ để đối chiếu tại bàn. Mở trang này không tự ghi nhận tham dự.</p>
    </div>
    <dialog ref={undoDialogRef} className="confirm-dialog" aria-labelledby="undo-dialog-title" aria-describedby="undo-dialog-description" onClose={() => undoOpenerRef.current?.focus()}>
      <h2 id="undo-dialog-title">Hoàn tác ghi nhận tham dự?</h2>
      <p id="undo-dialog-description">Hồ sơ {data.displayCode} sẽ chuyển từ “Đã tham dự” về “Đã đăng ký”. Lịch sử check-in sẽ được giữ nguyên.</p>
      <div className="field">
        <label htmlFor="undo-reason">Lý do hoàn tác</label>
        <textarea
          ref={undoReasonRef}
          id="undo-reason"
          value={undoReason}
          onChange={(event) => { setUndoReason(event.target.value); if (undoReasonError) setUndoReasonError(""); }}
          aria-invalid={undoReasonError ? "true" : "false"}
          aria-describedby={undoReasonError ? "undo-reason-error" : "undo-reason-help"}
        />
        <p id="undo-reason-help" className="helper">Nhập từ 1 đến 300 ký tự. Lý do được lưu như văn bản thuần.</p>
        {undoReasonError && <p id="undo-reason-error" className="field-error" role="alert">{undoReasonError}</p>}
      </div>
      <div className="actions">
        <button type="button" className="button secondary" onClick={() => undoDialogRef.current?.close()}>Giữ trạng thái</button>
        <button type="button" className="button danger-action" onClick={confirmUndo} disabled={undoBusy}>Xác nhận hoàn tác</button>
      </div>
    </dialog>
  </section>;
}
export function BtcRegistrationDetailView({ displayCode }: { displayCode: string }) {
  const { event, principal } = useWorkspace();
  return <RegistrationDetail key={`${event.eventCode}:${displayCode}:${principal.email}`} event={event} principal={principal} displayCode={displayCode} />;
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
