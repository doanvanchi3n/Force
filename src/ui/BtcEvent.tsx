"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BTC_PERMISSIONS,
  type BtcEventDetail,
  type BtcPermission,
  type BtcPrincipal,
  type BtcRegistrationList,
  type BtcRegistrationRow,
  type BtcRegistrationStatus,
  type BtcSummary,
  type BtcTeam,
  type BtcTeamMember,
  type BtcWorkspace,
} from "../contracts/btc-access";
import type { EventGuest, GuestRole, GuestStatus } from "../contracts/registration";
import { isBtcPermission, isBtcRole } from "../domain/btc-access";
import {
  hasGlobalCapability,
  PERMISSION_PRESETS,
  roleBadgeLabel,
  togglePermissionWithDependencies,
} from "../domain/rbac";
import {
  BtcShell,
  Checking,
  eventTime,
  FailureNotice,
  initials,
  isSummary,
  isWorkspace,
  permissionLabels,
  PermissionGrid,
  useBtcResource,
  type NavItem,
} from "./BtcSession";
import {
  AwardIcon,
  BarChartIcon,
  BellIcon,
  CheckCircleIcon,
  CheckIcon,
  EditIcon,
  ExternalLinkIcon,
  FileTextIcon,
  InboxIcon,
  LayoutDashboardIcon,
  MicIcon,
  SettingsIcon,
  ShieldIcon,
  UsersIcon,
} from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { RegistrationQrPoster } from "./PosterUi";
import { ConfirmDialog, EmptyState, PaginationBar, SearchInput } from "./UiPrimitives";

type Tab = "overview" | "registrations" | "check-in" | "competition" | "materials" | "guests" | "team" | "report" | "settings";

const statusLabels: Record<BtcRegistrationStatus, string> = {
  pending_approval: "Chờ duyệt",
  registered: "Đã đăng ký",
  waitlisted: "Hàng chờ",
  checked: "Đã tham dự",
  cancelled: "Đã hủy",
  rejected: "Từ chối",
};

function phase(event: BtcEventDetail) {
  if (event.cancelled) return { label: "Đã hủy", tone: "past" };
  if (event.published === false) return { label: "Bản nháp", tone: "closed" };
  const now = Date.now();
  if (Date.parse(event.endsAt) < now) return { label: "Đã diễn ra", tone: "past" };
  if (Date.parse(event.startsAt) <= now) return { label: "Đang diễn ra", tone: "live" };
  return { label: "Sắp diễn ra", tone: "upcoming" };
}

const tabs = (
  eventCode: string,
  showCompetition: boolean,
): { key: Tab; label: string; icon: React.ReactNode; href: string }[] => [
  { key: "overview", label: "Tổng quan", icon: <LayoutDashboardIcon size={17} />, href: `/btc/events/${eventCode}` },
  { key: "registrations", label: "Người đăng ký", icon: <UsersIcon size={17} />, href: `/btc/events/${eventCode}/registrations` },
  { key: "check-in", label: "Check-in", icon: <CheckCircleIcon size={17} />, href: `/btc/events/${eventCode}/check-in` },
  ...(showCompetition
    ? [{ key: "competition" as const, label: "Cuộc thi", icon: <AwardIcon size={17} />, href: `/btc/events/${eventCode}/competition` }]
    : []),
  { key: "materials", label: "Tài liệu", icon: <FileTextIcon size={17} />, href: `/btc/events/${eventCode}/materials` },
  { key: "guests", label: "Khách mời", icon: <MicIcon size={17} />, href: `/btc/events/${eventCode}/guests` },
  { key: "team", label: "Ban tổ chức", icon: <ShieldIcon size={17} />, href: `/btc/events/${eventCode}/team` },
  { key: "report", label: "Báo cáo", icon: <BarChartIcon size={17} />, href: `/btc/events/${eventCode}/report` },
  { key: "settings", label: "Cài đặt", icon: <SettingsIcon size={17} />, href: `/btc/events/${eventCode}/settings` },
];

type WorkspaceContextValue = BtcWorkspace & { reloadWorkspace: () => Promise<void> };
const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Tab sự kiện phải nằm trong BtcEventLayout.");
  return value;
}

function tabOf(pathname: string, eventCode: string): Tab {
  const rest = pathname.split(`/btc/events/${eventCode}`)[1] ?? "";
  if (rest.startsWith("/registrations")) return "registrations";
  if (rest.startsWith("/check-in")) return "check-in";
  if (rest.startsWith("/competition")) return "competition";
  if (rest.startsWith("/materials")) return "materials";
  if (rest.startsWith("/guests")) return "guests";
  if (rest.startsWith("/team")) return "team";
  if (rest.startsWith("/report")) return "report";
  if (rest.startsWith("/settings")) return "settings";
  return "overview";
}

export function BtcEventLayout({ eventCode, children }: { eventCode: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const tab = tabOf(pathname, eventCode);
  const isKiosk = pathname.includes("/kiosk");
  const isEdit = pathname.includes("/edit");
  const accept = useCallback((value: unknown): value is BtcWorkspace => isWorkspace(value, eventCode), [eventCode]);
  const { data, failure, busy, leaving, reload, logout } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}`, accept);

  if (isKiosk) {
    return (
      <WorkspaceContext.Provider value={data ? { ...data, reloadWorkspace: reload } : null}>
        {!data && !failure && <Checking leaving={leaving} text="Đang xác minh quyền Kiosk…" />}
        {failure && <FailureNotice failure={failure} />}
        {data && children}
      </WorkspaceContext.Provider>
    );
  }

  const showCompetition = Boolean(data?.event.category === "Cuộc thi" || data?.event.competitionConfig?.enabled || tab === "competition");
  const items = tabs(eventCode, showCompetition);
  const nav: NavItem[] = items.map((item) => ({
    label: item.label,
    icon: item.icon,
    href: item.href,
    current: !isEdit && item.key === tab,
  }));
  const current = items.find((item) => item.key === tab) ?? items[0];
  const crumbs = [
    { label: "Sự kiện", href: "/btc" },
    ...(data ? [{ label: data.event.name, href: tab === "overview" && !isEdit ? undefined : `/btc/events/${eventCode}` }] : []),
    ...(isEdit ? [{ label: "Chỉnh sửa" }] : tab !== "overview" ? [{ label: current.label }] : []),
  ];

  return (
    <BtcShell
      principal={data?.principal}
      event={data?.event}
      nav={nav}
      crumbs={crumbs}
      busy={busy}
      onReload={data ? () => void reload() : undefined}
      onLogout={data ? () => void logout() : undefined}
    >
      {!data && !failure && <Checking leaving={leaving} text="Đang xác minh phiên và quyền với sự kiện này…" />}
      {failure && <FailureNotice failure={failure} />}
      {data && (
        <>
          <header className="btc-event-head">
            <div>
              <p className="btc-event-status">
                <span className={`btc-phase ${phase(data.event).tone}`}>{phase(data.event).label}</span>
                <span className={`btc-phase ${data.event.acceptingRegistrations ? "open" : "closed"}`}>
                  {data.event.acceptingRegistrations ? "Đang nhận đăng ký" : "Đã đóng đăng ký"}
                </span>
                {data.event.approvalStatus === "pending_review" && <span className="badge warning">Chờ Admin duyệt</span>}
                {data.event.approvalStatus === "rejected" && <span className="badge danger">Admin yêu cầu chỉnh sửa</span>}
              </p>
              <PageHeading>{data.event.name}</PageHeading>
              <p className="btc-hero-meta">
                <span>{eventTime(data.event)}</span>
                <span>{data.event.location}</span>
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <a className="button secondary sm" href={`/events/${eventCode}`} target="_blank" rel="noreferrer">
                Trang công khai <ExternalLinkIcon size={14} />
              </a>
              {data.event.permissions.includes("edit_event") && !isEdit && (
                <Link className="button primary sm" href={`/btc/events/${eventCode}/edit`}>
                  <EditIcon size={14} /> Chỉnh sửa
                </Link>
              )}
            </div>
          </header>

          {!isEdit && (
            <nav className="btc-tabs" aria-label="Mục của sự kiện">
              <ul>
                {items.map((item) => (
                  <li key={item.key}>
                    <Link className="btc-tab" href={item.href} aria-current={item.key === tab ? "page" : undefined}>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <WorkspaceContext.Provider value={{ ...data, reloadWorkspace: reload }}>{children}</WorkspaceContext.Provider>
        </>
      )}
    </BtcShell>
  );
}

function StatCards({ eventCode }: { eventCode: string }) {
  const accept = useCallback((value: unknown): value is BtcSummary => isSummary(value), []);
  const { data, failure } = useBtcResource(`/api/btc/events/${encodeURIComponent(eventCode)}/summary`, accept);
  const cards: [keyof Pick<BtcSummary, "total" | "registered" | "checked" | "cancelled">, string, string][] = [
    ["total", "Tổng đăng ký", "Gồm tất cả hồ sơ"],
    ["registered", "Chờ check-in", "Đã đăng ký, chưa đến"],
    ["checked", "Đã tham dự", "Đã ghi nhận check-in"],
    ["cancelled", "Đã hủy", "Không chờ check-in"],
  ];
  if (failure) {
    return (
      <p className="btc-stat-note" role="status">
        Chưa tải được số liệu. Bấm “Đọc lại” để thử lại; không hiển thị số cũ.
      </p>
    );
  }
  return (
    <ul className="btc-stats" aria-label="Số liệu sự kiện" aria-busy={!data}>
      {cards.map(([key, label, hint]) => (
        <li key={key} className={`btc-stat ${key}`}>
          <span className="btc-stat-label">{label}</span>
          <strong>{data ? data[key] : "…"}</strong>
          <span className="btc-stat-hint">{hint}</span>
        </li>
      ))}
    </ul>
  );
}

function longTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone }).format(new Date(value));
}

export function BtcOverviewView() {
  const { event, principal, reloadWorkspace } = useWorkspace();
  const eventCode = event.eventCode;
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState("");
  const [discussions, setDiscussions] = useState<{ id: string; authorName: string; question: string; answer: string | null }[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const canEdit = event.permissions.includes("edit_event");

  useEffect(() => {
    let active = true;
    fetch(`/api/events/${encodeURIComponent(eventCode)}/discussions`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (active && Array.isArray(b?.data?.discussions)) setDiscussions(b.data.discussions);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [eventCode]);

  async function replyQuestion(discussionId: string) {
    const answer = (replyDrafts[discussionId] ?? "").trim();
    if (answer.length < 2) return;
    const res = await fetch(`/api/events/${encodeURIComponent(eventCode)}/discussions`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discussionId, answer }),
    });
    const body = await res.json();
    if (res.ok && body?.data) {
      setDiscussions((prev) => prev.map((d) => (d.id === discussionId ? { ...d, answer: body.data.answer } : d)));
      setReplyDrafts((prev) => ({ ...prev, [discussionId]: "" }));
      setReviewMsg("Đã trả lời câu hỏi và gửi thông báo tới người tham gia.");
    } else {
      setReviewMsg(body?.message || "Chưa gửi được câu trả lời.");
    }
  }
  const checks = [
    { ok: Boolean(event.description), label: "Có phần giới thiệu" },
    { ok: (event.guests?.length ?? 0) > 0, label: "Có diễn giả / khách mời" },
    { ok: (event.agenda?.length ?? 0) > 0, label: "Có lịch trình chi tiết" },
    { ok: Boolean(event.contactEmail), label: "Có thông tin liên hệ" },
    { ok: event.published !== false && event.approvalStatus !== "pending_review" && event.approvalStatus !== "rejected", label: "Đã duyệt & công bố" },
  ];

  async function submitForReview() {
    setSubmittingReview(true);
    setReviewMsg("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(eventCode)}/submit-review`, { method: "POST" });
      const body = await res.json();
      if (res.ok) {
        setReviewMsg("Đã gửi sự kiện tới hàng đợi kiểm duyệt của Quản trị viên.");
        await reloadWorkspace();
      } else {
        setReviewMsg(body?.message || "Chưa gửi được yêu cầu duyệt.");
      }
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <>
      {reviewMsg && (
        <div className="notice info" role="status">
          <p>{reviewMsg}</p>
        </div>
      )}
      {event.approvalStatus === "pending_review" && (
        <div className="notice warning" role="status">
          <strong>Sự kiện đang chờ Quản trị viên kiểm duyệt</strong>
          <p>Sự kiện chưa hiện trên trang chủ cho tới khi Quản trị viên phê duyệt (hoặc CLB được cấp tích Xác minh).</p>
        </div>
      )}
      {(event.approvalStatus === "rejected" || event.approvalStatus === "draft") && (
        <div className={`notice ${event.approvalStatus === "rejected" ? "danger" : "info"}`} role="status">
          <strong>
            {event.approvalStatus === "rejected" ? "Quản trị viên yêu cầu chỉnh sửa sự kiện" : "Sự kiện đang ở trạng thái Bản nháp"}
          </strong>
          {event.approvalNote && <p>Ghi chú từ Admin: {event.approvalNote}</p>}
          {canEdit && (
            <p style={{ marginTop: 8 }}>
              <button type="button" className="button primary sm" disabled={submittingReview} onClick={() => void submitForReview()}>
                {submittingReview ? "Đang gửi…" : "Gửi Admin duyệt công bố"}
              </button>
            </p>
          )}
        </div>
      )}
      {event.permissions.includes("report") ? (
        <StatCards eventCode={eventCode} />
      ) : (
        <p className="btc-stat-note">
          Số liệu tổng quan cần quyền <strong>Xem báo cáo</strong>. Liên hệ Ban tổ chức nếu bạn cần.
        </p>
      )}
      <div className="btc-bento">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <section className="btc-card" aria-labelledby="btc-about-title">
            <p className="btc-card-label">Giới thiệu</p>
            <h2 id="btc-about-title">Về sự kiện</h2>
            <p className="btc-description">{event.description || "Sự kiện chưa có mô tả."}</p>
            <div className="btc-quick">
              <Link className="btc-quick-link" href={`/btc/events/${eventCode}/registrations`}>
                <strong>Người đăng ký</strong>
                <span>Tìm, lọc, duyệt hồ sơ & xem câu trả lời</span>
              </Link>
              <Link className="btc-quick-link" href={`/btc/events/${eventCode}/check-in`}>
                <strong>Check-in tại cửa</strong>
                <span>Quét QR, check-in theo phiên & hoàn tác</span>
              </Link>
              <Link className="btc-quick-link" href={`/btc/events/${eventCode}/materials`}>
                <strong>Tài liệu hội thảo</strong>
                <span>Đăng slide, bài tập & phân quyền truy cập</span>
              </Link>
              <Link className="btc-quick-link" href={`/btc/events/${eventCode}/team`}>
                <strong>Ban tổ chức</strong>
                <span>Phân công người phụ trách & quyền chi tiết</span>
              </Link>
              <Link className="btc-quick-link" href={`/btc/events/${eventCode}/report`}>
                <strong>Báo cáo & CSV</strong>
                <span>Đối chiếu tỷ lệ tham dự và xuất danh sách</span>
              </Link>
            </div>
          </section>

          <section className="btc-card">
            <p className="btc-card-label">Mức độ hoàn thiện</p>
            <h2>Kiểm tra trước khi mở</h2>
            <ul className="btc-checklist">
              {checks.map((c, i) => (
                <li key={c.label} className={c.ok ? "" : "todo"}>
                  <b>{c.ok ? <CheckIcon size={13} strokeWidth={2.5} /> : i + 1}</b>
                  {c.label}
                </li>
              ))}
            </ul>
          </section>

          <section className="btc-card">
            <p className="btc-card-label">Tương tác người tham gia</p>
            <h2>Câu hỏi Q&A ({discussions.length})</h2>
            {discussions.length === 0 ? (
              <p className="helper" style={{ margin: 0 }}>Chưa có câu hỏi nào từ sinh viên.</p>
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {discussions.map((d) => (
                  <div key={d.id} className="qa-item">
                    <strong>{d.authorName}: <span style={{ fontWeight: 400 }}>{d.question}</span></strong>
                    {d.answer ? (
                      <div className="qa-answer">
                        <span style={{ fontSize: ".875rem" }}>Đã trả lời: {d.answer}</span>
                      </div>
                    ) : canEdit ? (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          style={{ flex: "1 1 200px", minHeight: 36 }}
                          placeholder="Nhập câu trả lời của BTC…"
                          value={replyDrafts[d.id] ?? ""}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))}
                        />
                        <button type="button" className="button primary sm" onClick={() => void replyQuestion(d.id)}>
                          Trả lời
                        </button>
                      </div>
                    ) : (
                      <span className="helper" style={{ margin: 0 }}>Chờ Ban tổ chức trả lời.</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="btc-side">
          <section className="btc-card" aria-labelledby="btc-info-title">
            <p className="btc-card-label">Thông tin</p>
            <h2 id="btc-info-title">Lịch và địa điểm</h2>
            <dl className="btc-info">
              <dt>Bắt đầu</dt>
              <dd>{longTime(event.startsAt, event.timezone)}</dd>
              <dt>Kết thúc</dt>
              <dd>{longTime(event.endsAt, event.timezone)}</dd>
              <dt>Múi giờ</dt>
              <dd>{event.timezone}</dd>
              <dt>Địa điểm</dt>
              <dd>{event.location}</dd>
              <dt>Sức chứa</dt>
              <dd>{event.capacity ? `${event.capacity} chỗ${event.waitlistEnabled ? " (có hàng chờ)" : ""}` : "Không giới hạn"}</dd>
              <dt>Chế độ</dt>
              <dd>
                {event.requireApproval ? "BTC duyệt" : "Xác nhận ngay"}
                {event.teamMode ? ` · Theo đội (${event.teamMin ?? 2}–${event.teamMax ?? 5})` : ""}
              </dd>
              <dt>Đăng ký</dt>
              <dd>{event.acceptingRegistrations ? "Đang nhận đăng ký" : "Đã đóng đăng ký"}</dd>
            </dl>
            <p>
              <a href={`/events/${eventCode}`} target="_blank" rel="noreferrer">
                Xem trang sự kiện công khai ↗
              </a>
            </p>
          </section>

          <section className="btc-card" aria-labelledby="btc-qr-poster-title">
            <p className="btc-card-label">In poster / chiếu slide</p>
            <h2 id="btc-qr-poster-title">Mã QR quét bằng điện thoại</h2>
            <RegistrationQrPoster eventCode={eventCode} eventName={event.name} size={184} allowCustomBase />
          </section>

          <section className="btc-card accent" aria-labelledby="btc-perm-title">
            <p className="btc-card-label">{roleBadgeLabel(principal.role)}</p>
            <h2 id="btc-perm-title">Quyền của bạn</h2>
            <PermissionGrid permissions={event.permissions} />
          </section>
        </div>
      </div>
    </>
  );
}

function isRegistrationList(value: unknown): value is BtcRegistrationList {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    Number.isSafeInteger(row.matched) &&
    Number.isSafeInteger(row.eventTotal) &&
    Number.isSafeInteger(row.limit) &&
    Array.isArray(row.registrations) &&
    row.registrations.every(
      (item: BtcRegistrationRow) =>
        !!item &&
        typeof item.displayCode === "string" &&
        typeof item.name === "string" &&
        typeof item.email === "string" &&
        item.status in statusLabels &&
        typeof item.createdAt === "string" &&
        (item.checkedAt === null || typeof item.checkedAt === "string"),
    )
  );
}

function RegistrationList({ event }: { event: BtcEventDetail }) {
  const [input, setInput] = useState(() => new URLSearchParams(window.location.search).get("q") ?? "");
  const [q, setQ] = useState(() => input.trim());
  const [status, setStatus] = useState<BtcRegistrationStatus | "">(() => {
    const value = new URLSearchParams(window.location.search).get("status");
    return value && value in statusLabels ? (value as BtcRegistrationStatus) : "";
  });
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [undoTarget, setUndoTarget] = useState<BtcRegistrationRow | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 20;

  useEffect(() => {
    const timer = window.setTimeout(() => setQ(input.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [input]);
  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
  }, [q, status]);

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const { data: shown, failure, busy, reload } = useBtcResource(
    `/api/btc/events/${encodeURIComponent(event.eventCode)}/registrations${params.size ? `?${params}` : ""}`,
    isRegistrationList,
    { keepOnError: true },
  );

  const canCheckIn = event.permissions.includes("check_in");
  const canUndo = event.permissions.includes("undo_check_in");
  const canApprove = event.permissions.includes("approve_registration");
  const filtered = !!q || !!status;
  const clear = () => {
    setInput("");
    setQ("");
    setStatus("");
  };

  async function runAction(url: string, payload: unknown, successText: string, key: string) {
    setActionBusy(key);
    setNotice("");
    setErrorMsg("");
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) {
        setErrorMsg(body?.fieldErrors?.reason || body?.message || "Thao tác không thành công.");
        return false;
      }
      setNotice(successText);
      await reload();
      return true;
    } catch {
      setErrorMsg("Mất kết nối máy chủ. Hãy đọc lại danh sách rồi thử lại.");
      return false;
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <section aria-labelledby="btc-reg-title">
      <h2 id="btc-reg-title" className="visually-hidden">
        Danh sách người đăng ký
      </h2>
      <div className="btc-toolbar">
        <SearchInput
          id="btc-reg-search"
          value={input}
          onChange={(next) => {
            setInput(next);
            setPage(1);
          }}
          placeholder="Tìm theo tên, email, đội hoặc mã FORCE-…"
          ariaLabel="Tìm người đăng ký"
          maxLength={80}
        />
        <div className="btc-filter" role="group" aria-label="Lọc theo trạng thái">
          {(
            [
              ["", "Tất cả"],
              ["registered", "Đã đăng ký"],
              ["checked", "Đã tham dự"],
              ["pending_approval", "Chờ duyệt"],
              ["waitlisted", "Hàng chờ"],
              ["cancelled", "Đã hủy"],
              ["rejected", "Từ chối"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="btc-filter-chip"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p className="notice success" role="status">
          {notice}
        </p>
      )}
      {errorMsg && (
        <p className="notice danger" role="alert">
          {errorMsg}
        </p>
      )}
      {failure && failure !== "forbidden" && (
        <p className="notice warning" role="status">
          Chưa làm mới được danh sách{shown ? "; đang hiện kết quả lần trước" : ""}.{" "}
          <button type="button" className="btc-link-button" onClick={() => void reload()}>
            Thử lại
          </button>
        </p>
      )}
      {failure === "forbidden" && <FailureNotice failure="forbidden" />}
      {!shown && !failure && <Checking leaving={false} text="Đang tải danh sách người đăng ký…" />}
      {shown && failure !== "forbidden" && (
        <>
          <p className="btc-result-count" role="status" aria-live="polite">
            {busy
              ? "Đang tìm…"
              : shown.eventTotal === 0
                ? ""
                : filtered
                  ? `${shown.matched} kết quả phù hợp trên ${shown.eventTotal} người đăng ký`
                  : `${shown.eventTotal} người đăng ký`}
            {shown.matched > shown.limit ? ` · hiện ${shown.limit} người đăng ký mới nhất, hãy tìm cụ thể hơn` : ""}
          </p>
          {shown.eventTotal === 0 ? (
            <EmptyState
              icon={<InboxIcon size={24} />}
              title="Chưa có ai đăng ký"
              description="Khi có người đăng ký qua trang sự kiện công khai, họ sẽ xuất hiện ở đây."
            />
          ) : shown.registrations.length === 0 ? (
            <EmptyState
              icon={<InboxIcon size={24} />}
              title="Không có người phù hợp"
              description="Không ai khớp với từ khóa hoặc trạng thái đang chọn."
              action={
                <button type="button" className="button secondary sm" onClick={clear}>
                  Bỏ lọc
                </button>
              }
            />
          ) : (() => {
            const safePage = Math.min(page, Math.max(1, Math.ceil(shown.registrations.length / PAGE_SIZE)));
            const pagedRows = shown.registrations.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
            return (
            <div className="btc-table-wrap">
              <table className="btc-table">
                <thead>
                  <tr>
                    <th scope="col">Mã</th>
                    <th scope="col">Người đăng ký</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Đăng ký lúc</th>
                    {(canCheckIn || canUndo || canApprove) && <th scope="col">Thao tác</th>}
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((row) => (
                    <tr key={row.displayCode}>
                      <td className="btc-code">{row.displayCode}</td>
                      <td>
                        <strong>{row.name}</strong>
                        <span>{row.email}</span>
                        {row.teamName && (
                          <span>
                            Đội: {row.teamName} ({(row.teamMembers?.length ?? 0) + 1} người)
                          </span>
                        )}
                      </td>
                      <td>
                        <span className={`btc-status ${row.status}`}>{statusLabels[row.status]}</span>
                        {row.waitlistPosition && <span>Hàng chờ #{row.waitlistPosition}</span>}
                        {row.checkedAt && <span>{longTime(row.checkedAt, event.timezone)}</span>}
                        {(row.status === "registered" || row.status === "checked") && (
                          <span
                            className={`badge ${row.ticketEmailStatus === "sent" ? "success" : row.ticketEmailStatus === "failed" ? "danger" : "neutral"}`}
                            style={{ marginTop: 4, fontSize: ".7rem", padding: "1px 8px", width: "fit-content" }}
                            title={row.ticketEmailStatus === "failed" ? row.ticketEmailError || "Gửi email vé thất bại" : undefined}
                          >
                            {row.ticketEmailStatus === "sent"
                              ? `Đã gửi vé${row.ticketEmailAttempts ? ` (${row.ticketEmailAttempts})` : ""}`
                              : row.ticketEmailStatus === "failed"
                                ? "Gửi vé lỗi"
                                : "Chưa gửi vé"}
                          </span>
                        )}
                      </td>
                      <td>{longTime(row.createdAt, event.timezone)}</td>
                      {(canCheckIn || canUndo || canApprove) && (
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {canApprove && (row.status === "pending_approval" || row.status === "waitlisted") && row.registrationId && (
                              <>
                                <button
                                  type="button"
                                  className="button primary sm"
                                  disabled={actionBusy !== null}
                                  onClick={() =>
                                    void runAction(
                                      `/api/btc/events/${event.eventCode}/review`,
                                      {
                                        registrationId: row.registrationId,
                                        expectedVersion: row.version ?? 1,
                                        requestKey: crypto.randomUUID(),
                                        decision: "approve",
                                      },
                                      `Đã duyệt hồ sơ ${row.displayCode}.`,
                                      row.displayCode,
                                    )
                                  }
                                >
                                  Duyệt
                                </button>
                                <button
                                  type="button"
                                  className="button secondary sm"
                                  disabled={actionBusy !== null}
                                  onClick={() =>
                                    void runAction(
                                      `/api/btc/events/${event.eventCode}/review`,
                                      {
                                        registrationId: row.registrationId,
                                        expectedVersion: row.version ?? 1,
                                        requestKey: crypto.randomUUID(),
                                        decision: "reject",
                                      },
                                      `Đã từ chối hồ sơ ${row.displayCode}.`,
                                      row.displayCode,
                                    )
                                  }
                                >
                                  Từ chối
                                </button>
                              </>
                            )}
                            {canCheckIn && row.status === "registered" && row.registrationId && (
                              <button
                                type="button"
                                className="button primary sm"
                                disabled={actionBusy !== null}
                                onClick={() =>
                                  void runAction(
                                    `/api/btc/events/${event.eventCode}/check-in`,
                                    {
                                      registrationId: row.registrationId,
                                      expectedVersion: row.version ?? 1,
                                      requestKey: crypto.randomUUID(),
                                      mode: "check_in",
                                    },
                                    `Đã check-in cho ${row.name} (${row.displayCode}).`,
                                    row.displayCode,
                                  )
                                }
                              >
                                Check-in
                              </button>
                            )}
                            {canUndo && row.status === "checked" && row.registrationId && (
                              <button
                                type="button"
                                className="button secondary sm"
                                disabled={actionBusy !== null}
                                onClick={() => setUndoTarget(row)}
                              >
                                Hoàn tác
                              </button>
                            )}
                            {(canCheckIn || canApprove || event.permissions.includes("edit_event")) &&
                              (row.status === "registered" || row.status === "checked") &&
                              row.registrationId && (
                                <button
                                  type="button"
                                  className="button secondary sm"
                                  disabled={actionBusy !== null}
                                  onClick={() =>
                                    void runAction(
                                      `/api/btc/events/${encodeURIComponent(event.eventCode)}/registrations/${encodeURIComponent(row.registrationId!)}/resend-ticket`,
                                      {},
                                      `Đã gửi lại vé điện tử tới ${row.email}.`,
                                      row.displayCode,
                                    )
                                  }
                                >
                                  Gửi lại vé
                                </button>
                              )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar
                page={safePage}
                pageSize={PAGE_SIZE}
                total={shown.registrations.length}
                onPageChange={setPage}
              />
            </div>
            );
          })()}
        </>
      )}

      <ConfirmDialog
        open={Boolean(undoTarget)}
        title={undoTarget ? `Hoàn tác check-in: ${undoTarget.name} (${undoTarget.displayCode})` : "Hoàn tác check-in"}
        description="Thao tác này trả hồ sơ về trạng thái Đã đăng ký và lưu nhật ký kiểm tra."
        confirmLabel="Xác nhận hoàn tác"
        cancelLabel="Đóng"
        tone="danger"
        requireReason
        reasonLabel="Lý do hoàn tác (1–300 ký tự, bắt buộc)"
        reasonPlaceholder="Ví dụ: Quét nhầm mã của bạn đi cùng"
        busy={actionBusy !== null}
        onCancel={() => setUndoTarget(null)}
        onConfirm={async (reason) => {
          if (!undoTarget) return;
          const ok = await runAction(
            `/api/btc/events/${event.eventCode}/undo-check-in`,
            {
              registrationId: undoTarget.registrationId,
              expectedVersion: undoTarget.version ?? 1,
              requestKey: crypto.randomUUID(),
              reason,
            },
            `Đã hoàn tác check-in của ${undoTarget.displayCode}.`,
            undoTarget.displayCode,
          );
          if (ok) setUndoTarget(null);
        }}
      />
    </section>
  );
}

export function BtcRegistrationsView() {
  return <RegistrationList event={useWorkspace().event} />;
}

function isTeam(value: unknown): value is BtcTeam {
  return (
    !!value &&
    typeof value === "object" &&
    Array.isArray((value as BtcTeam).team) &&
    (value as BtcTeam).team.every(
      (member: BtcTeamMember) =>
        !!member &&
        typeof member.displayName === "string" &&
        typeof member.email === "string" &&
        isBtcRole(member.role) &&
        Array.isArray(member.permissions) &&
        member.permissions.every(isBtcPermission),
    )
  );
}

function TeamList({ event, principal }: { event: BtcEventDetail; principal: BtcPrincipal }) {
  const { data, failure, reload } = useBtcResource(`/api/btc/events/${encodeURIComponent(event.eventCode)}/team`, isTeam);
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [perms, setPerms] = useState<BtcPermission[]>(["read", "check_in"]);
  const [preset, setPreset] = useState<string>("door_staff");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if (failure) return <FailureNotice failure={failure} />;
  if (!data) return <Checking leaving={false} text="Đang tải ban tổ chức…" />;

  const canManageTeam = event.permissions.includes("manage_team");
  const canManageUsers = hasGlobalCapability(principal.role, "manage_users");
  const describe = (permissions: BtcPermission[]) =>
    permissions.length === BTC_PERMISSIONS.length ? ["Toàn quyền với sự kiện"] : permissions.map((item) => permissionLabels[item]);

  async function saveMember(action: "upsert" | "remove", targetEmail: string, targetPerms: BtcPermission[]) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/team`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email: targetEmail, permissions: targetPerms }),
      });
      const body = await res.json();
      if (!res.ok) {
        setErr(body?.fieldErrors?.email || body?.fieldErrors?.memberships || body?.message || "Chưa cập nhật được ban tổ chức.");
      } else {
        setMsg(action === "remove" ? `Đã gỡ ${targetEmail} khỏi sự kiện.` : `Đã cập nhật phân công cho ${targetEmail}.`);
        setAdding(false);
        setEmail("");
        await reload();
      }
    } catch {
      setErr("Mất kết nối máy chủ. Thử lại sau.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="btc-team-title">
      <div className="btc-section-row">
        <h2 id="btc-team-title" className="btc-section-title">
          Ban tổ chức <span>{data.team.length}</span>
        </h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {canManageTeam && (
            <button
              type="button"
              className="button primary sm"
              onClick={() => {
                setEmail(data.assignableUsers?.[0]?.email ?? "");
                setAdding((v) => !v);
                setErr("");
              }}
            >
              {adding ? "Đóng form" : "+ Phân công vào sự kiện"}
            </button>
          )}
          {canManageUsers && (
            <Link className="button secondary sm" href="/btc/users">
              Phân công người dùng
            </Link>
          )}
        </div>
      </div>

      {msg && (
        <p className="notice success" role="status">
          {msg}
        </p>
      )}
      {err && (
        <p className="notice danger" role="alert">
          {err}
        </p>
      )}

      {adding && canManageTeam && (
        <div className="btc-card" style={{ marginBottom: 16 }}>
          <h3>Phân công cộng tác viên cho sự kiện</h3>
          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="team-email">Chọn tài khoản hoặc nhập email</label>
              {data.assignableUsers && data.assignableUsers.length > 0 ? (
                <select id="team-email" value={email} onChange={(e) => setEmail(e.target.value)}>
                  {data.assignableUsers.map((u) => (
                    <option key={u.id} value={u.email}>
                      {u.displayName} — {u.email}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="team-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ctv@example.com"
                />
              )}
            </div>
            <div className="field">
              <label htmlFor="team-preset">Mẫu vai trò nhanh</label>
              <select
                id="team-preset"
                value={preset}
                onChange={(e) => {
                  const id = e.target.value;
                  setPreset(id);
                  const found = PERMISSION_PRESETS.find((p) => p.id === id);
                  if (found) setPerms(found.permissions);
                }}
              >
                {PERMISSION_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
                <option value="custom">Tùy chỉnh</option>
              </select>
            </div>
          </div>
          <div className="btc-assign-perms" style={{ paddingLeft: 0 }}>
            {BTC_PERMISSIONS.map((perm) => (
              <label key={perm} className="btc-chip">
                <input
                  type="checkbox"
                  checked={perms.includes(perm)}
                  disabled={perm === "read" || busy}
                  onChange={(e) => {
                    setPreset("custom");
                    setPerms(togglePermissionWithDependencies(perms, perm, e.target.checked));
                  }}
                />
                {permissionLabels[perm]}
              </label>
            ))}
          </div>
          <div className="actions" style={{ marginBottom: 0 }}>
            <button type="button" className="button primary sm" disabled={busy || !email} onClick={() => void saveMember("upsert", email, perms)}>
              Lưu phân công
            </button>
          </div>
        </div>
      )}

      <ul className="btc-team">
        {data.team.map((member) => (
          <li key={member.email}>
            <span className="btc-avatar" aria-hidden="true">
              {initials(member.displayName)}
            </span>
            <div>
              <strong>
                {member.displayName}
                {member.email === principal.email && <small> (bạn)</small>}
              </strong>
              <span>{member.email}</span>
            </div>
            <span className={`btc-role ${member.role}`}>{roleBadgeLabel(member.role)}</span>
            <ul className="btc-team-perms" aria-label={`Quyền của ${member.displayName}`}>
              {describe(member.permissions).map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
            <div>
              {canManageTeam && member.removable && member.email !== principal.email && (
                <button
                  type="button"
                  className="button secondary sm"
                  disabled={busy}
                  onClick={() => void saveMember("remove", member.email, [])}
                >
                  Gỡ
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="helper">
        Ban tổ chức (Quản trị) quản lý mọi sự kiện. Trưởng ban và Cộng tác viên thao tác theo đúng quyền được phân công trên từng sự kiện.
      </p>
    </section>
  );
}

export function BtcTeamView() {
  const { event, principal } = useWorkspace();
  return <TeamList event={event} principal={principal} />;
}

const GUEST_STATUS_LABEL: Record<GuestStatus, string> = {
  invited: "Đã mời",
  confirmed: "Đã xác nhận",
  declined: "Từ chối",
};

export function BtcGuestsView() {
  const { event, reloadWorkspace } = useWorkspace();
  const canEdit = event.permissions.includes("edit_event");
  const guests = event.guests ?? [];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [org, setOrg] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<GuestRole>("Diễn giả");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function saveGuests(next: EventGuest[], noticeText: string) {
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guests: next }),
      });
      if (res.ok) {
        setMsg(noticeText);
        await reloadWorkspace();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="btc-card">
      <div className="btc-section-row">
        <div>
          <h2 style={{ margin: 0 }}>Diễn giả & khách mời ({guests.length})</h2>
          <p className="helper" style={{ margin: 0 }}>
            Khách mời có trạng thái “Đã xác nhận” hoặc “Đã mời” sẽ hiển thị trên trang công khai.
          </p>
        </div>
        {canEdit && (
          <button type="button" className="button primary sm" onClick={() => setAdding((v) => !v)}>
            {adding ? "Đóng" : "+ Mời khách"}
          </button>
        )}
      </div>

      {msg && (
        <p className="notice success" role="status">
          {msg}
        </p>
      )}

      {adding && canEdit && (
        <form
          className="btc-card"
          style={{ marginBottom: 16, background: "var(--background)" }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const next: EventGuest[] = [
              ...guests,
              { id: `g-${Date.now()}`, name: name.trim(), title: title.trim(), org: org.trim(), role, status: "invited", ...(email.trim() ? { email: email.trim() } : {}) },
            ];
            setName("");
            setTitle("");
            setOrg("");
            setEmail("");
            setAdding(false);
            void saveGuests(next, "Đã thêm khách mời.");
          }}
        >
          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="guest-name">Họ tên</label>
              <input id="guest-name" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="guest-role">Vai trò</label>
              <select id="guest-role" value={role} onChange={(e) => setRole(e.target.value as GuestRole)}>
                {["Diễn giả", "Khách mời", "MC", "Giám khảo"].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="guest-title">Chức danh</label>
              <input id="guest-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="guest-org">Đơn vị</label>
              <input id="guest-org" value={org} onChange={(e) => setOrg(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="guest-email">Email</label>
            <input id="guest-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button className="button primary sm" disabled={busy}>
            Lưu khách mời
          </button>
        </form>
      )}

      {guests.length ? (
        <div className="btc-table-wrap" style={{ boxShadow: "none" }}>
          <table className="btc-table">
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Chức danh / Đơn vị</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                {canEdit && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {guests.map((g) => (
                <tr key={g.id}>
                  <td>
                    <strong>{g.name}</strong>
                    {g.email && <span>{g.email}</span>}
                  </td>
                  <td>
                    <strong>{g.title || "—"}</strong>
                    <span>{g.org}</span>
                  </td>
                  <td>
                    <span className="poster-tag orange">{g.role}</span>
                  </td>
                  <td>
                    {canEdit ? (
                      <select
                        aria-label={`Trạng thái của ${g.name}`}
                        value={g.status}
                        disabled={busy}
                        onChange={(e) =>
                          void saveGuests(
                            guests.map((x) => (x.id === g.id ? { ...x, status: e.target.value as GuestStatus } : x)),
                            `Đã cập nhật trạng thái của ${g.name}.`,
                          )
                        }
                      >
                        {(Object.keys(GUEST_STATUS_LABEL) as GuestStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {GUEST_STATUS_LABEL[s]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      GUEST_STATUS_LABEL[g.status]
                    )}
                  </td>
                  {canEdit && (
                    <td>
                      <button
                        type="button"
                        className="button secondary sm"
                        disabled={busy}
                        onClick={() => void saveGuests(guests.filter((x) => x.id !== g.id), `Đã xóa ${g.name}.`)}
                      >
                        Xóa
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="btc-empty">
          <h3>Chưa có diễn giả hoặc khách mời</h3>
          <p>Thêm khách mời để hiển thị trên trang giới thiệu sự kiện.</p>
        </div>
      )}
    </section>
  );
}

export function BtcSettingsView() {
  const router = useRouter();
  const { event, principal, reloadWorkspace } = useWorkspace();
  const canEdit = event.permissions.includes("edit_event");
  const canCreate = hasGlobalCapability(principal.role, "create_event");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [broadcastSubject, setBroadcastSubject] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  async function sendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (sendingBroadcast) return;
    setSendingBroadcast(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: broadcastSubject, body: broadcastBody }),
      });
      const body = await res.json();
      if (!res.ok) {
        setErr(body?.fieldErrors?.subject || body?.fieldErrors?.body || body?.message || "Chưa gửi được thông báo.");
      } else {
        setMsg(
          `Đã gửi thông báo email tới ${body.data.sentCount}/${body.data.totalRecipients} người đăng ký${body.data.failedCount ? ` (${body.data.failedCount} thất bại)` : ""}.`,
        );
        setBroadcastSubject("");
        setBroadcastBody("");
      }
    } catch {
      setErr("Mất kết nối máy chủ.");
    } finally {
      setSendingBroadcast(false);
    }
  }

  async function patch(payload: Record<string, unknown>, successText: string) {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) setErr(body?.message || "Chưa lưu được thay đổi.");
      else {
        setMsg(successText);
        await reloadWorkspace();
      }
    } catch {
      setErr("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/duplicate`, { method: "POST" });
      const body = await res.json();
      if (res.ok && body?.data?.eventCode) {
        router.push(`/btc/events/${body.data.eventCode}`);
      } else {
        setErr(body?.message || "Không nhân bản được sự kiện.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!canEdit) {
    return (
      <div className="notice warning">
        <h2>Chỉ người có quyền Sửa sự kiện được thay đổi cài đặt</h2>
        <p>Liên hệ Ban tổ chức nếu bạn cần chỉnh sửa cấu hình sự kiện này.</p>
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 760 }}>
      {msg && (
        <p className="notice success" role="status">
          {msg}
        </p>
      )}
      {err && (
        <p className="notice danger" role="alert">
          {err}
        </p>
      )}

      <section className="btc-card">
        <h2>Hiển thị & đăng ký</h2>
        <div className="btc-setting">
          <div>
            <strong>Công bố sự kiện</strong>
            <p>Hiện trên trang khám phá công khai.</p>
          </div>
          <button
            type="button"
            className={`button sm ${event.published !== false ? "primary" : "secondary"}`}
            disabled={busy}
            onClick={() => void patch({ published: event.published === false }, event.published === false ? "Đã công bố sự kiện." : "Đã chuyển về bản nháp.")}
          >
            {event.published !== false ? "Đang công bố" : "Đang nháp"}
          </button>
        </div>

        <div className="btc-setting">
          <div>
            <strong>Nhận đăng ký</strong>
            <p>Tắt để tạm ngừng nhận hồ sơ mới, người đã đăng ký vẫn giữ chỗ.</p>
          </div>
          <button
            type="button"
            className={`button sm ${event.acceptingRegistrations ? "primary" : "secondary"}`}
            disabled={busy || Boolean(event.cancelled)}
            onClick={() =>
              void patch(
                { acceptingRegistrations: !event.acceptingRegistrations },
                event.acceptingRegistrations ? "Đã ngừng nhận đăng ký." : "Đã mở nhận đăng ký.",
              )
            }
          >
            {event.acceptingRegistrations ? "Đang mở" : "Đang đóng"}
          </button>
        </div>

        <div className="btc-setting">
          <div>
            <strong>Chế độ duyệt hồ sơ</strong>
            <p>Khi bật, người đăng ký mới vào trạng thái Chờ duyệt thay vì giữ chỗ ngay.</p>
          </div>
          <button
            type="button"
            className={`button sm ${event.requireApproval ? "primary" : "secondary"}`}
            disabled={busy}
            onClick={() => void patch({ requireApproval: !event.requireApproval }, "Đã cập nhật chế độ duyệt.")}
          >
            {event.requireApproval ? "Đang bật duyệt" : "Xác nhận ngay"}
          </button>
        </div>

        <div className="btc-setting">
          <div>
            <strong>Hàng chờ tự động</strong>
            <p>Khi đủ sức chứa, hồ sơ mới vào hàng chờ và tự đôn khi có người hủy.</p>
          </div>
          <button
            type="button"
            className={`button sm ${event.waitlistEnabled ? "primary" : "secondary"}`}
            disabled={busy}
            onClick={() => void patch({ waitlistEnabled: !event.waitlistEnabled }, "Đã cập nhật hàng chờ.")}
          >
            {event.waitlistEnabled ? "Đang bật" : "Đang tắt"}
          </button>
        </div>

        {canCreate && (
          <div className="btc-setting">
            <div>
              <strong>Nhân bản sự kiện</strong>
              <p>Tạo bản nháp mới với cùng nội dung, khách mời và lịch trình.</p>
            </div>
            <button type="button" className="button secondary sm" disabled={busy} onClick={() => void duplicate()}>
              Nhân bản
            </button>
          </div>
        )}
      </section>

      <section className="btc-card">
        <h2>Gửi email thông báo hàng loạt (Email thật)</h2>
        <p className="helper">
          Gửi thông báo nhắc lịch, thay đổi phòng học hoặc tài liệu tới tất cả người đã đăng ký (và đã check-in) của sự kiện này.
        </p>
        <form onSubmit={sendBroadcast} noValidate>
          <div className="field">
            <label htmlFor="bc-subject">Tiêu đề email *</label>
            <input
              id="bc-subject"
              required
              value={broadcastSubject}
              onChange={(e) => setBroadcastSubject(e.target.value)}
              placeholder="VD: Nhắc lịch tham dự & hướng dẫn gửi xe"
              disabled={sendingBroadcast}
            />
          </div>
          <div className="field">
            <label htmlFor="bc-body">Nội dung thông báo *</label>
            <textarea
              id="bc-body"
              required
              rows={4}
              value={broadcastBody}
              onChange={(e) => setBroadcastBody(e.target.value)}
              placeholder="Chào các bạn, sự kiện sẽ bắt đầu lúc 18:00 tại Hội trường A. Nhớ mang theo mã vé QR để check-in nhanh nhé!"
              disabled={sendingBroadcast}
            />
          </div>
          <button className="button primary sm" disabled={sendingBroadcast}>
            {sendingBroadcast ? "Đang gửi email…" : "Gửi tới người đăng ký"}
          </button>
        </form>
      </section>

      <section className="btc-card">
        <h2>Nhắc lịch tham dự tự động (In-app + Email)</h2>
        <p className="helper">
          Gửi thông báo nhắc lịch tới toàn bộ người đang ở trạng thái Đã đăng ký (nhắc thời gian, địa điểm và mã QR check-in).
        </p>
        <button
          type="button"
          className="button primary sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setMsg("");
            setErr("");
            try {
              const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/remind`, { method: "POST" });
              const body = await res.json();
              if (!res.ok) setErr(body?.message || "Chưa gửi được nhắc lịch.");
              else {
                setMsg(
                  `Đã gửi ${body.data.inAppCount} thông báo trong app và ${body.data.emailSentCount}/${body.data.totalEmails} email nhắc lịch.`,
                );
              }
            } finally {
              setBusy(false);
            }
          }}
        >
          <BellIcon size={15} /> Gửi nhắc lịch ngay
        </button>
      </section>

      <section className="btc-card" style={{ borderColor: "var(--danger)" }}>
        <h2 style={{ color: "var(--danger)" }}>Vùng nguy hiểm</h2>
        <div className="btc-setting">
          <div>
            <strong>Hủy sự kiện</strong>
            <p>Giữ toàn bộ dữ liệu đăng ký để đối chiếu, đồng thời đóng nhận đăng ký mới.</p>
          </div>
          <button
            type="button"
            className="button danger-action sm"
            disabled={busy || Boolean(event.cancelled)}
            onClick={() => setConfirmCancelOpen(true)}
          >
            {event.cancelled ? "Đã hủy" : "Hủy sự kiện"}
          </button>
        </div>
        {(event.published === false || event.approvalStatus === "draft" || event.approvalStatus === "rejected") && (
          <div className="btc-setting">
            <div>
              <strong>Xóa sự kiện nháp</strong>
              <p>Chỉ xóa được khi sự kiện đang ở trạng thái nháp / yêu cầu sửa và có 0 lượt đăng ký.</p>
            </div>
            <button
              type="button"
              className="button danger-action sm"
              disabled={busy}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              Xóa nháp
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Hủy sự kiện này?"
        description={`Sự kiện “${event.name}” sẽ ngừng nhận đăng ký mới và hiển thị trạng thái Đã hủy. Dữ liệu người đã đăng ký vẫn được giữ lại để đối chiếu.`}
        confirmLabel="Xác nhận hủy sự kiện"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={async () => {
          setConfirmCancelOpen(false);
          await patch({ cancelled: true, acceptingRegistrations: false }, "Đã đánh dấu hủy sự kiện.");
        }}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Xóa sự kiện nháp?"
        description={`Bạn sắp xóa vĩnh viễn sự kiện nháp “${event.name}”. Hành động này không thể hoàn tác.`}
        confirmLabel="Xóa vĩnh viễn"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setBusy(true);
          setErr("");
          try {
            const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}`, { method: "DELETE" });
            const body = await res.json();
            if (!res.ok) {
              setErr(body?.message || "Không xóa được sự kiện.");
              setConfirmDeleteOpen(false);
            } else {
              router.push("/btc/events");
            }
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
