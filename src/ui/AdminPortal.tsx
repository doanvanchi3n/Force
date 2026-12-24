"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { AdminEventReviewItem, AdminMaterialModerationItem, AdminPortalData, BtcRole, BtcUser } from "../contracts/btc-access";
import type { ClubSummary } from "../contracts/registration";
import { MATERIAL_ACCESS_LABELS, MATERIAL_CATEGORY_LABELS } from "../domain/materials";
import { ROLE_DEFINITIONS } from "../domain/rbac";
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BarChartIcon,
  BuildingIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  GlobeIcon,
  InboxIcon,
  LockIcon,
  MapPinIcon,
  PlusIcon,
  RefreshIcon,
  ScrollTextIcon,
  ShieldIcon,
  StarIcon,
  UsersIcon,
} from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { avatarInitials } from "./PosterUi";
import { ConfirmDialog, EmptyState, LoadingSkeleton, PaginationBar, SearchInput } from "./UiPrimitives";

type AdminTab = "overview" | "users" | "clubs" | "events" | "content" | "audit";

const CLUB_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Chờ duyệt", cls: "warning" },
  active: { label: "Đang hoạt động", cls: "success" },
  suspended: { label: "Đã tạm khóa", cls: "danger" },
};

const EVENT_APPROVAL_BADGE: Record<string, { label: string; cls: string }> = {
  pending_review: { label: "Chờ Admin duyệt", cls: "warning" },
  approved: { label: "Đã công bố", cls: "success" },
  rejected: { label: "Yêu cầu chỉnh sửa", cls: "danger" },
  draft: { label: "Bản nháp", cls: "neutral" },
};

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function AdminPortal() {
  const router = useRouter();
  const [data, setData] = useState<AdminPortalData | null>(null);
  const [users, setUsers] = useState<BtcUser[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<string>("all");
  const [state, setState] = useState<"loading" | "ready" | "unauth" | "forbidden" | "error">("loading");
  const [tab, setTab] = useState<AdminTab>("overview");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busyKey, setBusyKey] = useState("");

  // Test email state
  const [testEmail, setTestEmail] = useState("");
  // Reject note per event
  const [rejectNotes, setRejectNotes] = useState<Record<string, string>>({});
  // Quick create club
  const [clubName, setClubName] = useState("");
  const [clubCat, setClubCat] = useState("Công nghệ");
  const [clubEmail, setClubEmail] = useState("");
  const [clubTagline, setClubTagline] = useState("");
  // Category create
  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState("📅");
  // System announcement
  const [annTitle, setAnnTitle] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annTarget, setAnnTarget] = useState<"all" | "participant" | "club">("all");
  // Audit filter & pagination
  const [auditFilter, setAuditFilter] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [eventSearch, setEventSearch] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState<"all" | "pending_review" | "approved" | "rejected">("all");
  const [eventPage, setEventPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  // Confirmation dialogs (replaces window.prompt / native confirms)
  const [clubRejectTarget, setClubRejectTarget] = useState<ClubSummary | null>(null);
  const [clubSuspendTarget, setClubSuspendTarget] = useState<ClubSummary | null>(null);
  const [userLockTarget, setUserLockTarget] = useState<BtcUser | null>(null);
  const [eventHideTarget, setEventHideTarget] = useState<AdminEventReviewItem | null>(null);
  const [materialHideTarget, setMaterialHideTarget] = useState<AdminMaterialModerationItem | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        setState("unauth");
        return;
      }
      if (res.status === 403) {
        setState("forbidden");
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        setState("error");
        setError(body?.message || "Không tải được dữ liệu quản trị.");
        return;
      }
      setData(body.data as AdminPortalData);
      setState("ready");
      void fetch("/api/btc/users", { cache: "no-store" })
        .then((ur) => (ur.ok ? ur.json() : null))
        .then((ub) => {
          if (Array.isArray(ub?.data?.users)) setUsers(ub.data.users as BtcUser[]);
        })
        .catch(() => undefined);
    } catch {
      setState("error");
      setError("Mất kết nối máy chủ.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/overview", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setState("unauth");
          return;
        }
        if (res.status === 403) {
          setState("forbidden");
          return;
        }
        const body = await res.json();
        if (!active) return;
        if (!res.ok) {
          setState("error");
          setError(body?.message || "Không tải được dữ liệu quản trị.");
          return;
        }
        setData(body.data as AdminPortalData);
        setState("ready");
        void fetch("/api/btc/users", { cache: "no-store" })
          .then((ur) => (ur.ok ? ur.json() : null))
          .then((ub) => {
            if (active && Array.isArray(ub?.data?.users)) setUsers(ub.data.users as BtcUser[]);
          })
          .catch(() => undefined);
      })
      .catch(() => {
        if (!active) return;
        setState("error");
        setError("Mất kết nối máy chủ.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => undefined);
    router.push("/login");
    router.refresh();
  }

  async function sendTestEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!testEmail.trim() || busyKey) return;
    setBusyKey("test-email");
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmail.trim() }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.email || body?.message || "Gửi thử email thất bại.");
      } else {
        setNotice(`Đã gửi email kiểm tra thành công tới ${testEmail.trim()} qua kênh ${body.data.label}!`);
      }
    } finally {
      setBusyKey("");
    }
  }

  async function toggleUserDisabled(u: BtcUser) {
    setBusyKey(`u-${u.id}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/btc/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: u.displayName,
          role: u.role,
          disabled: !u.disabled,
          memberships: u.memberships.map((m) => ({ eventCode: m.eventCode, permissions: m.permissions })),
          clubMemberships: (u.clubMemberships ?? []).map((c) => ({ clubSlug: c.clubSlug, clubRole: c.clubRole })),
        }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Không cập nhật được tài khoản.");
      else {
        setNotice(`${u.disabled ? "Đã mở khóa" : "Đã khóa"} tài khoản ${u.email}.`);
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function changeUserRole(u: BtcUser, nextRole: BtcRole) {
    setBusyKey(`ur-${u.id}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/btc/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: u.displayName,
          role: nextRole,
          disabled: u.disabled,
          memberships: nextRole === "admin" ? [] : u.memberships.map((m) => ({ eventCode: m.eventCode, permissions: m.permissions })),
          clubMemberships: nextRole === "admin" ? [] : (u.clubMemberships ?? []).map((c) => ({ clubSlug: c.clubSlug, clubRole: c.clubRole })),
        }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Không đổi được vai trò.");
      else {
        setNotice(`Đã đổi vai trò của ${u.email} sang ${ROLE_DEFINITIONS[nextRole].label}.`);
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function handleClubAction(
    club: ClubSummary,
    action: "approve" | "reject" | "suspend" | "activate" | "toggle_verify",
    reasonNote?: string,
  ) {
    if (busyKey) return;
    const note = reasonNote?.trim() || undefined;
    if (action === "reject" && !note) return;
    setBusyKey(`club-${club.slug}-${action}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/clubs/${encodeURIComponent(club.slug)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(note ? { note } : {}) }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Thao tác trên CLB thất bại.");
      } else {
        const msgMap = {
          approve: `Đã phê duyệt CLB “${club.name}” và cấp quyền Chủ nhiệm CLB cho người đề xuất.`,
          reject: `Đã từ chối đề xuất CLB “${club.name}” và gửi thông báo tới người đề xuất.`,
          suspend: `Đã tạm khóa CLB “${club.name}”.`,
          activate: `Đã kích hoạt lại CLB “${club.name}”.`,
          toggle_verify: `Đã cập nhật trạng thái xác minh cho CLB “${club.name}”.`,
        };
        setNotice(msgMap[action]);
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function handleEventReview(ev: AdminEventReviewItem, decision: "approve" | "reject") {
    if (busyKey) return;
    const note = (rejectNotes[ev.eventCode] ?? "").trim();
    if (decision === "reject" && !note) {
      setError(`Vui lòng nhập lý do cần chỉnh sửa cho sự kiện “${ev.name}”.`);
      return;
    }
    setBusyKey(`ev-${ev.eventCode}-${decision}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(ev.eventCode)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, note: note || undefined }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.reason || body?.message || "Không cập nhật được kiểm duyệt sự kiện.");
      } else {
        setNotice(
          decision === "approve"
            ? `Đã duyệt & công bố sự kiện “${ev.name}” lên trang chủ.`
            : `Đã gửi yêu cầu chỉnh sửa cho sự kiện “${ev.name}”.`,
        );
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function moderateEvent(ev: AdminEventReviewItem, action: "featured" | "hidden", value: boolean) {
    setBusyKey(`mod-${ev.eventCode}-${action}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(ev.eventCode)}/moderate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, value, reason: rejectNotes[ev.eventCode] ?? "" }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Không cập nhật được trạng thái sự kiện.");
      else {
        setNotice(
          action === "featured"
            ? `${value ? "Đã gắn" : "Đã gỡ"} nổi bật sự kiện “${ev.name}”.`
            : `${value ? "Đã ẩn vi phạm" : "Đã hiện lại"} sự kiện “${ev.name}”.`,
        );
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function resolveReport(id: string, status: "resolved" | "dismissed", hideEvent = false) {
    setBusyKey(`rep-${id}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, hideEvent }),
      });
      if (!res.ok) setError("Chưa xử lý được báo cáo.");
      else {
        setNotice(`Đã ${status === "dismissed" ? "bỏ qua" : hideEvent ? "ẩn sự kiện & đóng" : "xử lý"} báo cáo #${id}.`);
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function toggleMaterialHidden(item: AdminMaterialModerationItem, hidden: boolean, note?: string) {
    setBusyKey(`mat-${item.id}`);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/materials/${encodeURIComponent(item.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden, ...(note ? { note } : {}) }),
      });
      if (!res.ok) setError("Chưa cập nhật được trạng thái tài liệu.");
      else {
        setNotice(`${hidden ? "Đã ẩn" : "Đã hiện lại"} tài liệu “${item.title}”.`);
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function toggleFeedback(id: string, hidden: boolean) {
    setBusyKey(`fb-${id}`);
    try {
      const res = await fetch(`/api/admin/feedbacks/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hidden }),
      });
      if (res.ok) {
        setNotice(`${hidden ? "Đã ẩn" : "Đã hiện lại"} đánh giá #${id}.`);
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    setBusyKey("add-cat");
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName, icon: catIcon }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Chưa thêm được danh mục.");
      else {
        setCatName("");
        setNotice("Đã thêm danh mục sự kiện mới.");
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function toggleCategory(id: string, active: boolean) {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, active }),
    });
    await load();
  }

  async function sendAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    setBusyKey("ann");
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: annTitle, message: annMessage, targetRole: annTarget }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Chưa gửi được thông báo.");
      else {
        setNotice(`Đã gửi thông báo hệ thống tới ${body.data.sentCount} tài khoản!`);
        setAnnTitle("");
        setAnnMessage("");
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  async function createClub(e: React.FormEvent) {
    e.preventDefault();
    if (busyKey) return;
    setBusyKey("create-club");
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/btc/clubs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: clubName,
          category: clubCat,
          contactEmail: clubEmail,
          tagline: clubTagline,
          description: clubTagline,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.name || body?.fieldErrors?.slug || body?.message || "Chưa tạo được CLB.");
      } else {
        setNotice(`Đã tạo CLB mới (${body.data.slug}).`);
        setClubName("");
        setClubTagline("");
        setClubEmail("");
        await load();
      }
    } finally {
      setBusyKey("");
    }
  }

  if (state === "loading") {
    return (
      <main style={{ padding: "32px 24px" }}>
        <LoadingSkeleton variant="cards" />
      </main>
    );
  }

  if (state === "unauth") {
    return (
      <main style={{ padding: 32 }}>
        <div className="login-center">
          <div className="login-card" style={{ textAlign: "center" }}>
            <p className="eyebrow">Cổng Quản trị viên (Admin)</p>
            <PageHeading>Yêu cầu đăng nhập Quản trị</PageHeading>
            <p className="helper">
              Trang quản trị hệ thống dành riêng cho Quản trị viên nhà trường / Đoàn hội.
            </p>
            <Link className="button primary" href="/login?next=/admin">
              Đăng nhập bằng Email & Mật khẩu
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (state === "forbidden") {
    return (
      <main style={{ padding: 32 }}>
        <div className="panel narrow" style={{ textAlign: "center" }}>
          <p className="eyebrow">403 · Không đủ quyền</p>
          <PageHeading>Chỉ Quản trị viên hệ thống được vào mục này</PageHeading>
          <p>
            Tài khoản hiện tại không có vai trò <strong>Quản trị viên (Admin)</strong>.
          </p>
          <div className="actions" style={{ justifyContent: "center" }}>
            <Link className="button primary" href="/btc">Khu Câu lạc bộ</Link>
            <Link className="button secondary" href="/me">Trang cá nhân</Link>
            <Link className="button secondary" href="/">Trang chủ</Link>
          </div>
        </div>
      </main>
    );
  }

  if (state === "error" || !data) {
    return (
      <main style={{ padding: 32 }}>
        <div className="panel narrow">
          <PageHeading>Chưa tải được Cổng Quản trị</PageHeading>
          <p>{error || "Có lỗi khi kết nối máy chủ."}</p>
          <button type="button" className="button primary" onClick={() => void load()}>Thử lại</button>
        </div>
      </main>
    );
  }

  const maxGrowth = Math.max(1, ...(data.growthSeries ?? []).map((g) => Math.max(g.users, g.registrations)));
  const filteredUsers = users
    .filter((u) => userRoleFilter === "all" || u.role === userRoleFilter)
    .filter((u) => !userSearch.trim() || `${u.displayName} ${u.email}`.toLowerCase().includes(userSearch.trim().toLowerCase()));
  const USER_PAGE_SIZE = 15;
  const safeUserPage = Math.min(userPage, Math.max(1, Math.ceil(filteredUsers.length / USER_PAGE_SIZE)));
  const pagedUsers = filteredUsers.slice((safeUserPage - 1) * USER_PAGE_SIZE, safeUserPage * USER_PAGE_SIZE);

  const filteredEvents = data.events
    .filter((ev) => eventStatusFilter === "all" || ev.approvalStatus === eventStatusFilter)
    .filter((ev) => !eventSearch.trim() || `${ev.name} ${ev.location} ${ev.clubName ?? ""} ${ev.creatorEmail ?? ""}`.toLowerCase().includes(eventSearch.trim().toLowerCase()));
  const EVENT_PAGE_SIZE = 10;
  const safeEventPage = Math.min(eventPage, Math.max(1, Math.ceil(filteredEvents.length / EVENT_PAGE_SIZE)));
  const pagedEvents = filteredEvents.slice((safeEventPage - 1) * EVENT_PAGE_SIZE, safeEventPage * EVENT_PAGE_SIZE);

  const filteredLogs = data.auditLogs.filter(
    (l) => !auditFilter.trim() || `${l.action} ${l.actorEmail} ${l.summary}`.toLowerCase().includes(auditFilter.trim().toLowerCase()),
  );
  const AUDIT_PAGE_SIZE = 20;
  const safeAuditPage = Math.min(auditPage, Math.max(1, Math.ceil(filteredLogs.length / AUDIT_PAGE_SIZE)));
  const pagedLogs = filteredLogs.slice((safeAuditPage - 1) * AUDIT_PAGE_SIZE, safeAuditPage * AUDIT_PAGE_SIZE);

  return (
    <div className="btc-app theme-admin">
      <aside className="btc-sidebar" aria-label="Điều hướng Quản trị hệ thống">
        <Link className="btc-logo" href="/admin">
          <span className="btc-logo-mark" aria-hidden="true">F</span>
          <span className="btc-logo-text">For<em>ce</em></span>
        </Link>
        <span className="workspace-role-pill admin">
          <ShieldIcon size={13} /> Quản trị hệ thống
        </span>

        <nav>
          <ul>
            <li>
              <a href="#tong-quan" aria-current={tab === "overview" ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab("overview"); }}>
                <span className="btc-nav-icon" aria-hidden="true"><BarChartIcon size={17} /></span>
                Tổng quan & Phân tích
              </a>
            </li>
            <li>
              <a href="#users" aria-current={tab === "users" ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab("users"); }}>
                <span className="btc-nav-icon" aria-hidden="true"><UsersIcon size={17} /></span>
                Người dùng
                <span className="sidebar-count" style={{ background: "rgba(255,255,255,.16)" }}>{data.totals.totalUsers}</span>
              </a>
            </li>
            <li>
              <a href="#clb" aria-current={tab === "clubs" ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab("clubs"); }}>
                <span className="btc-nav-icon" aria-hidden="true"><BuildingIcon size={17} /></span>
                Duyệt CLB
                {data.totals.pendingClubs > 0 && <span className="sidebar-count">{data.totals.pendingClubs}</span>}
              </a>
            </li>
            <li>
              <a href="#su-kien" aria-current={tab === "events" ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab("events"); }}>
                <span className="btc-nav-icon" aria-hidden="true"><CheckCircleIcon size={17} /></span>
                Duyệt sự kiện
                {data.totals.pendingEvents > 0 && <span className="sidebar-count">{data.totals.pendingEvents}</span>}
              </a>
            </li>
            <li>
              <a href="#content" aria-current={tab === "content" ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab("content"); }}>
                <span className="btc-nav-icon" aria-hidden="true"><AlertTriangleIcon size={17} /></span>
                Nội dung & Vi phạm
                {(data.totals.openReports ?? 0) > 0 && <span className="sidebar-count">{data.totals.openReports}</span>}
              </a>
            </li>
            <li>
              <a href="#audit" aria-current={tab === "audit" ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab("audit"); }}>
                <span className="btc-nav-icon" aria-hidden="true"><ScrollTextIcon size={17} /></span>
                Nhật ký hệ thống
              </a>
            </li>
          </ul>

          <p className="btc-nav-group">Điều hướng nhanh</p>
          <ul>
            <li><Link href="/btc/users"><span className="btc-nav-icon" aria-hidden="true"><LockIcon size={17} /></span>Ma trận phân quyền RBAC</Link></li>
            <li><Link href="/btc"><span className="btc-nav-icon" aria-hidden="true"><CalendarIcon size={17} /></span>Không gian sự kiện BTC</Link></li>
            <li><Link href="/"><span className="btc-nav-icon" aria-hidden="true"><GlobeIcon size={17} /></span>Trang công khai</Link></li>
          </ul>
        </nav>

        <div className="btc-account">
          <span className="btc-avatar" aria-hidden="true">{avatarInitials(data.principal.displayName)}</span>
          <span className="btc-account-name">
            {data.principal.displayName}
            <small>Quản trị hệ thống</small>
          </span>
          <button type="button" className="btc-logout" onClick={() => void logout()}>Đăng xuất</button>
        </div>
      </aside>

      <main className="btc-main" id="main">
        <div className="btc-topbar">
          <ol className="btc-crumbs">
            <li><Link href="/admin">Quản trị hệ thống</Link></li>
            <li aria-current="page">
              {tab === "overview" ? "Tổng quan & Phân tích"
                : tab === "users" ? "Quản lý Người dùng"
                  : tab === "clubs" ? "Duyệt & Quản lý CLB"
                    : tab === "events" ? "Kiểm duyệt Sự kiện"
                      : tab === "content" ? "Nội dung, Danh mục & Vi phạm"
                        : "Nhật ký hệ thống"}
            </li>
          </ol>
          <button type="button" className="button secondary sm btc-reload" onClick={() => void load()}>
            <RefreshIcon size={14} /> Làm mới
          </button>
        </div>

        {notice && <div className="notice success" role="status"><p>{notice}</p></div>}
        {error && <div className="notice danger" role="alert"><p>{error}</p></div>}

        {tab === "overview" && (
          <>
            <div className="btc-hero">
              <p className="eyebrow">System Dashboard · Đa câu lạc bộ</p>
              <PageHeading>Trung tâm điều phối Force EMS</PageHeading>
              <p>Theo dõi tăng trưởng người dùng, hoạt động sự kiện, uy tín CLB và kiểm tra gửi email thật.</p>
            </div>

            <div className="admin-priority-bar" role="region" aria-label="Hạng mục ưu tiên cần xử lý">
              <button
                type="button"
                className={`admin-priority-item${data.totals.pendingClubs > 0 ? " has-items" : ""}`}
                onClick={() => setTab("clubs")}
              >
                <div>
                  <span>CLB chờ phê duyệt</span>
                  <strong>{data.totals.pendingClubs}</strong>
                </div>
                <ArrowRightIcon size={18} />
              </button>
              <button
                type="button"
                className={`admin-priority-item${data.totals.pendingEvents > 0 ? " has-items" : ""}`}
                onClick={() => {
                  setEventStatusFilter("pending_review");
                  setTab("events");
                }}
              >
                <div>
                  <span>Sự kiện chờ kiểm duyệt</span>
                  <strong>{data.totals.pendingEvents}</strong>
                </div>
                <ArrowRightIcon size={18} />
              </button>
              <button
                type="button"
                className={`admin-priority-item${(data.totals.openReports ?? 0) > 0 ? " has-items" : ""}`}
                onClick={() => setTab("content")}
              >
                <div>
                  <span>Báo cáo vi phạm đang mở</span>
                  <strong>{data.totals.openReports ?? 0}</strong>
                </div>
                <ArrowRightIcon size={18} />
              </button>
            </div>

            <ul className="btc-stats">
              <li className="btc-stat total">
                <strong>{data.totals.totalUsers}</strong>
                <span className="btc-stat-label">Người dùng</span>
                <span className="btc-stat-hint">Admin · CLB · Sinh viên</span>
              </li>
              <li className="btc-stat">
                <strong>{data.totals.totalClubs}</strong>
                <span className="btc-stat-label">Câu lạc bộ</span>
                <span className="btc-stat-hint">{data.totals.activeClubs} hoạt động · {data.totals.pendingClubs} chờ duyệt</span>
              </li>
              <li className="btc-stat">
                <strong>{data.totals.totalEvents ?? data.events.length}</strong>
                <span className="btc-stat-label">Sự kiện</span>
                <span className="btc-stat-hint">{data.totals.pendingEvents} chờ duyệt · {data.totals.liveEvents ?? 0} đang diễn ra</span>
              </li>
              <li className="btc-stat checked">
                <strong>{data.totals.totalRegistrations}</strong>
                <span className="btc-stat-label">Đăng ký / Check-in</span>
                <span className="btc-stat-hint">{data.totals.checkedIn} đã điểm danh · {data.totals.openReports ?? 0} báo cáo mở</span>
              </li>
            </ul>

            <div className="btc-dash">
              <section className="btc-card">
                <h2>Tăng trưởng đăng ký & người dùng (7 ngày qua)</h2>
                <div className="btc-chart">
                  {(data.growthSeries ?? []).map((g) => (
                    <div key={g.date} title={`${g.label}: ${g.registrations} ĐK, ${g.users} user mới`}>
                      <b>{g.registrations}</b>
                      <i className="solid-admin" style={{ height: `${Math.max(8, (g.registrations / maxGrowth) * 110)}px` }} />
                      <span>{g.label}</span>
                    </div>
                  ))}
                </div>
                <p className="helper" style={{ marginTop: 8 }}>Biểu đồ hiển thị lượt đăng ký sự kiện mới theo ngày (múi giờ Việt Nam).</p>
              </section>

              <section className="btc-card">
                <p className="btc-card-label">Kênh gửi Email thật</p>
                <h2>Trạng thái Mailer</h2>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
                  <span className={`badge ${data.mailer.realDelivery ? "success" : "warning"}`}>
                    {data.mailer.realDelivery ? <><CheckIcon size={12} /> Đang bật Email thật</> : "Mail cục bộ / Dev"}
                  </span>
                  <span className="helper" style={{ margin: 0 }}>{data.mailer.label}</span>
                </div>
                <form onSubmit={sendTestEmail}>
                  <div className="field" style={{ margin: "10px 0" }}>
                    <label htmlFor="admin-test-email">Gửi email kiểm tra tới địa chỉ thật</label>
                    <input id="admin-test-email" type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="tenban@gmail.com" required />
                  </div>
                  <button className="button primary sm" disabled={busyKey === "test-email"}>
                    {busyKey === "test-email" ? "Đang gửi…" : "Gửi email kiểm tra"}
                  </button>
                </form>
              </section>
            </div>

            <div className="btc-dash">
              <section className="btc-card">
                <h2>Top CLB hoạt động tích cực</h2>
                <ul className="btc-list">
                  {(data.topClubs ?? []).map((c) => (
                    <li key={c.slug}>
                      <div>
                        <strong>{c.name}</strong>
                        <span>{c.eventCount} sự kiện · {c.totalRegistrations} đăng ký</span>
                      </div>
                      <span className="badge warning">
                        {c.avgRating !== null ? <><StarIcon size={12} filled /> {c.avgRating}</> : "Chưa có sao"}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="btc-card">
                <h2>Top sự kiện nổi bật</h2>
                <ul className="btc-list">
                  {(data.topEvents ?? []).map((e) => (
                    <li key={e.eventCode}>
                      <div>
                        <strong><Link href={`/btc/events/${e.eventCode}`}>{e.name}</Link></strong>
                        <span>{e.activeCount} đăng ký · {e.checkedCount} check-in</span>
                      </div>
                      {e.featured && <span className="badge warning"><StarIcon size={12} filled /> Nổi bật</span>}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}

        {tab === "users" && (
          <>
            <div className="btc-hero btc-hero-row">
              <div>
                <p className="eyebrow">Quản trị tài khoản & RBAC</p>
                <PageHeading>Người dùng ({users.length})</PageHeading>
                <p>Tìm kiếm, khóa/mở khóa và đổi vai trò nhanh. Để gán CLB/quyền sự kiện chi tiết, mở Ma trận phân quyền.</p>
              </div>
              <Link className="button primary sm" href="/btc/users">
                Mở Ma trận RBAC chi tiết <ArrowRightIcon size={14} />
              </Link>
            </div>
            <div className="btc-toolbar">
              <SearchInput
                value={userSearch}
                onChange={(next) => {
                  setUserSearch(next);
                  setUserPage(1);
                }}
                placeholder="Tìm theo tên hoặc email…"
                ariaLabel="Tìm người dùng"
              />
              <select
                style={{ width: "auto" }}
                aria-label="Lọc vai trò"
                value={userRoleFilter}
                onChange={(e) => {
                  setUserRoleFilter(e.target.value);
                  setUserPage(1);
                }}
              >
                <option value="all">Mọi vai trò</option>
                <option value="admin">Admin</option>
                <option value="organizer">Chủ nhiệm CLB</option>
                <option value="member">Cộng tác viên</option>
                <option value="participant">Sinh viên</option>
              </select>
            </div>
            <div className="btc-table-wrap">
              <table className="btc-table">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>CLB / Sự kiện</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: "center", color: "var(--muted)", padding: 28 }}>
                        Không tìm thấy tài khoản phù hợp.
                      </td>
                    </tr>
                  ) : (
                    pagedUsers.map((u) => (
                      <tr key={u.id}>
                        <td><strong>{u.displayName}</strong><span>{u.email}</span></td>
                        <td>
                          <select
                            style={{ width: "auto", minHeight: 34, padding: "4px 8px" }}
                            value={u.role}
                            aria-label={`Vai trò của ${u.email}`}
                            disabled={u.email === data.principal.email || Boolean(busyKey)}
                            onChange={(e) => void changeUserRole(u, e.target.value as BtcRole)}
                          >
                            <option value="participant">Sinh viên</option>
                            <option value="member">Cộng tác viên</option>
                            <option value="organizer">Chủ nhiệm CLB</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td>
                          <span className={`badge ${u.disabled ? "danger" : "success"}`}>{u.disabled ? "Đã khóa" : "Hoạt động"}</span>
                        </td>
                        <td style={{ fontSize: ".8125rem", color: "var(--muted)" }}>
                          {u.role === "admin"
                            ? "Toàn hệ thống"
                            : (u.clubMemberships ?? []).map((c) => c.clubName).join(", ") || `${u.memberships.length} sự kiện`}
                        </td>
                        <td>
                          {u.email !== data.principal.email && (
                            <button
                              type="button"
                              className={`button sm ${u.disabled ? "primary" : "danger-action"}`}
                              disabled={Boolean(busyKey)}
                              onClick={() => (u.disabled ? void toggleUserDisabled(u) : setUserLockTarget(u))}
                            >
                              {u.disabled ? "Mở khóa" : "Khóa"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <PaginationBar page={safeUserPage} pageSize={USER_PAGE_SIZE} total={filteredUsers.length} onPageChange={setUserPage} />
            </div>
          </>
        )}

        {tab === "clubs" && (
          <>
            <div className="btc-hero">
              <p className="eyebrow">Quản trị Câu lạc bộ chủ quản</p>
              <PageHeading>Duyệt & Giám sát CLB ({data.clubs.length})</PageHeading>
              <p>CLB được cấp huy hiệu <strong>Xác minh</strong> tự công bố sự kiện ngay. CLB thường gửi sự kiện qua Admin kiểm duyệt.</p>
            </div>
            <div className="btc-table-wrap" style={{ marginBottom: 24 }}>
              <table className="btc-table">
                <thead>
                  <tr><th>Câu lạc bộ</th><th>Trạng thái</th><th>Xác minh</th><th>Thống kê</th><th>Thao tác</th></tr>
                </thead>
                <tbody>
                  {data.clubs.map((club) => {
                    const st = CLUB_STATUS_BADGE[club.status ?? "active"] ?? CLUB_STATUS_BADGE.active;
                    return (
                      <tr key={club.slug}>
                        <td><strong>{club.name}</strong><span>{club.category} · {club.contactEmail || "Chưa có email"}</span></td>
                        <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                        <td>
                          {club.verified ? (
                            <span className="badge success"><CheckIcon size={12} /> Tự công bố</span>
                          ) : (
                            <span className="badge neutral">Cần Admin duyệt SK</span>
                          )}
                        </td>
                        <td>{club.eventCount} sự kiện · {club.followerCount} theo dõi</td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            {club.status === "pending" && (
                              <>
                                <button type="button" className="button primary sm" disabled={Boolean(busyKey)} onClick={() => void handleClubAction(club, "approve")}>Duyệt CLB</button>
                                <button type="button" className="button danger-action sm" disabled={Boolean(busyKey)} onClick={() => setClubRejectTarget(club)}>Từ chối</button>
                              </>
                            )}
                            {club.status === "active" && (
                              <>
                                <button type="button" className="button secondary sm" disabled={Boolean(busyKey)} onClick={() => void handleClubAction(club, "toggle_verify")}>
                                  {club.verified ? "Gỡ xác minh" : <><CheckIcon size={13} /> Xác minh</>}
                                </button>
                                <button type="button" className="button danger-action sm" disabled={Boolean(busyKey)} onClick={() => setClubSuspendTarget(club)}>Tạm khóa</button>
                              </>
                            )}
                            {club.status === "suspended" && <button type="button" className="button primary sm" disabled={Boolean(busyKey)} onClick={() => void handleClubAction(club, "activate")}>Mở khóa lại</button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <section className="btc-card" style={{ maxWidth: 680 }}>
              <h2>Tạo câu lạc bộ chính thức mới</h2>
              <form onSubmit={createClub}>
                <div className="btc-form-row">
                  <div className="field"><label htmlFor="ac-name">Tên CLB *</label><input id="ac-name" required value={clubName} onChange={(e) => setClubName(e.target.value)} /></div>
                  <div className="field"><label htmlFor="ac-cat">Lĩnh vực</label><input id="ac-cat" value={clubCat} onChange={(e) => setClubCat(e.target.value)} /></div>
                </div>
                <div className="btc-form-row">
                  <div className="field"><label htmlFor="ac-email">Email liên hệ</label><input id="ac-email" type="email" value={clubEmail} onChange={(e) => setClubEmail(e.target.value)} /></div>
                  <div className="field"><label htmlFor="ac-tag">Mô tả ngắn</label><input id="ac-tag" value={clubTagline} onChange={(e) => setClubTagline(e.target.value)} /></div>
                </div>
                <button className="button primary sm" disabled={busyKey === "create-club"}>
                  <PlusIcon size={14} /> {busyKey === "create-club" ? "Đang tạo…" : "Tạo CLB đã xác minh"}
                </button>
              </form>
            </section>
          </>
        )}

        {tab === "events" && (
          <>
            <div className="btc-hero">
              <p className="eyebrow">Kiểm duyệt nội dung & chống trùng lịch</p>
              <PageHeading>Kiểm duyệt Sự kiện ({data.events.length})</PageHeading>
              <p>Phê duyệt, từ chối kèm lý do, gắn sao nổi bật lên trang chủ hoặc ẩn sự kiện vi phạm.</p>
            </div>
            <div className="btc-toolbar">
              <SearchInput
                value={eventSearch}
                onChange={(next) => {
                  setEventSearch(next);
                  setEventPage(1);
                }}
                placeholder="Tìm theo tên sự kiện, CLB, địa điểm…"
                ariaLabel="Tìm sự kiện cần kiểm duyệt"
              />
              <div className="btc-filter" role="group" aria-label="Lọc theo trạng thái duyệt">
                {(
                  [
                    ["all", "Tất cả"],
                    ["pending_review", "Chờ duyệt"],
                    ["approved", "Đã công bố"],
                    ["rejected", "Yêu cầu sửa"],
                  ] as const
                ).map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    className="btc-filter-chip"
                    aria-pressed={eventStatusFilter === v}
                    onClick={() => {
                      setEventStatusFilter(v);
                      setEventPage(1);
                    }}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {pagedEvents.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon size={24} />}
                title="Không có sự kiện phù hợp"
                description="Thử đổi bộ lọc trạng thái duyệt hoặc từ khóa tìm kiếm."
              />
            ) : (
              <div style={{ display: "grid", gap: 14 }}>
                {pagedEvents.map((ev) => {
                  const st = EVENT_APPROVAL_BADGE[ev.approvalStatus] ?? EVENT_APPROVAL_BADGE.approved;
                  return (
                    <article key={ev.eventCode} className="btc-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                        <div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                            <span className={`badge ${st.cls}`}>{st.label}</span>
                            <span className="badge neutral">{ev.clubName || "Chưa gắn CLB"}</span>
                            {ev.featured && <span className="badge warning"><StarIcon size={12} filled /> Nổi bật</span>}
                            {ev.hiddenByAdmin && <span className="badge danger">Đã ẩn vi phạm</span>}
                            {ev.visibility === "unlisted" && <span className="badge neutral">Riêng tư (Unlisted)</span>}
                            {ev.cancelled && <span className="badge danger">Đã hủy</span>}
                          </div>
                          <h3 style={{ margin: "0 0 4px" }}><Link href={`/btc/events/${ev.eventCode}`}>{ev.name}</Link></h3>
                          <p className="helper" style={{ margin: 0, display: "flex", flexWrap: "wrap", gap: "4px 14px", alignItems: "center" }}>
                            <span className="icon-inline"><ClockIcon size={13} /> {fmtDate(ev.startsAt)} – {fmtDate(ev.endsAt)}</span>
                            <span className="icon-inline"><MapPinIcon size={13} /> {ev.location}</span>
                            {ev.creatorEmail && <span>Người tạo: {ev.creatorEmail}</span>}
                          </p>
                        </div>
                        <Link className="button secondary sm" href={`/btc/events/${ev.eventCode}`}>
                          Chi tiết <ArrowRightIcon size={14} />
                        </Link>
                      </div>
                      {ev.conflicts.length > 0 && (
                        <div className="admin-conflict-box" role="alert">
                          <span className="icon-inline" style={{ fontWeight: 700 }}>
                            <AlertTriangleIcon size={15} /> Cảnh báo trùng địa điểm & thời gian:
                          </span>{" "}
                          trùng “{ev.location}” với {ev.conflicts.map((c) => `“${c.name}” (${fmtDate(c.startsAt)})`).join(", ")}.
                        </div>
                      )}
                      {ev.approvalNote && <p className="helper" style={{ marginTop: 8 }}><strong>Ghi chú gần nhất:</strong> {ev.approvalNote}</p>}
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
                        <input
                          style={{ flex: "1 1 240px", minHeight: 38 }}
                          placeholder="Ghi chú duyệt hoặc lý do yêu cầu sửa / ẩn…"
                          value={rejectNotes[ev.eventCode] ?? ""}
                          onChange={(e) => setRejectNotes((prev) => ({ ...prev, [ev.eventCode]: e.target.value }))}
                        />
                        {ev.approvalStatus !== "approved" && (
                          <button type="button" className="button primary sm" disabled={Boolean(busyKey)} onClick={() => void handleEventReview(ev, "approve")}>
                            <CheckIcon size={14} /> Duyệt & Công bố
                          </button>
                        )}
                        {ev.approvalStatus !== "rejected" && (
                          <button type="button" className="button danger-action sm" disabled={Boolean(busyKey)} onClick={() => void handleEventReview(ev, "reject")}>Yêu cầu sửa</button>
                        )}
                        <button type="button" className="button secondary sm" disabled={Boolean(busyKey)} onClick={() => void moderateEvent(ev, "featured", !ev.featured)}>
                          <StarIcon size={14} filled={Boolean(ev.featured)} /> {ev.featured ? "Bỏ nổi bật" : "Gắn nổi bật"}
                        </button>
                        <button
                          type="button"
                          className="button secondary sm"
                          disabled={Boolean(busyKey)}
                          onClick={() => (ev.hiddenByAdmin ? void moderateEvent(ev, "hidden", false) : setEventHideTarget(ev))}
                        >
                          {ev.hiddenByAdmin ? "Hiện lại" : "Ẩn vi phạm"}
                        </button>
                      </div>
                    </article>
                  );
                })}
                <div className="btc-card" style={{ padding: 0, overflow: "hidden" }}>
                  <PaginationBar page={safeEventPage} pageSize={EVENT_PAGE_SIZE} total={filteredEvents.length} onPageChange={setEventPage} />
                </div>
              </div>
            )}
          </>
        )}

        {tab === "content" && (
          <div style={{ display: "grid", gap: 20 }}>
            <section className="btc-card">
              <h2>Báo cáo sự kiện vi phạm ({data.reports?.length ?? 0})</h2>
              {!(data.reports && data.reports.length) ? (
                <EmptyState
                  icon={<InboxIcon size={22} />}
                  title="Chưa có báo cáo vi phạm nào"
                  description="Khi người dùng báo cáo sự kiện, hồ sơ sẽ hiển thị tại đây để bạn xử lý."
                />
              ) : (
                <div className="btc-table-wrap" style={{ boxShadow: "none" }}>
                  <table className="btc-table">
                    <thead><tr><th>Sự kiện</th><th>Người báo cáo</th><th>Lý do</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                    <tbody>
                      {data.reports.map((r) => (
                        <tr key={r.id}>
                          <td><strong>{r.eventName}</strong></td>
                          <td>{r.reporterEmail || "Ẩn danh"}</td>
                          <td>{r.reason}</td>
                          <td><span className={`badge ${r.status === "open" ? "warning" : "neutral"}`}>{r.status === "open" ? "Chờ xử lý" : r.status === "resolved" ? "Đã xử lý" : "Đã bỏ qua"}</span></td>
                          <td>
                            {r.status === "open" && (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <button type="button" className="button danger-action sm" disabled={Boolean(busyKey)} onClick={() => void resolveReport(r.id, "resolved", true)}>Ẩn sự kiện</button>
                                <button type="button" className="button secondary sm" disabled={Boolean(busyKey)} onClick={() => void resolveReport(r.id, "dismissed", false)}>Bỏ qua</button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="btc-dash">
              <section className="btc-card">
                <h2>Quản lý danh mục sự kiện</h2>
                <ul className="btc-list" style={{ marginBottom: 14 }}>
                  {(data.categories ?? []).map((c) => (
                    <li key={c.id}>
                      <span>{c.icon}</span>
                      <div><strong>{c.name}</strong><span>{c.slug}</span></div>
                      <button type="button" className={`button sm ${c.active ? "secondary" : "primary"}`} onClick={() => void toggleCategory(c.id, !c.active)}>
                        {c.active ? "Đang bật" : "Đã tắt"}
                      </button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={addCategory} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input style={{ width: 64 }} value={catIcon} onChange={(e) => setCatIcon(e.target.value)} aria-label="Biểu tượng" />
                  <input style={{ flex: 1 }} value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Tên danh mục mới…" required />
                  <button type="submit" className="button primary sm" disabled={busyKey === "add-cat"}>
                    <PlusIcon size={14} /> Thêm
                  </button>
                </form>
              </section>

              <section className="btc-card">
                <h2>Gửi thông báo toàn hệ thống</h2>
                <form onSubmit={sendAnnouncement} style={{ display: "grid", gap: 10 }}>
                  <select value={annTarget} onChange={(e) => setAnnTarget(e.target.value as "all" | "participant" | "club")}>
                    <option value="all">Tất cả người dùng</option>
                    <option value="participant">Chỉ Sinh viên</option>
                    <option value="club">Chỉ Ban chủ nhiệm & CTV CLB</option>
                  </select>
                  <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Tiêu đề thông báo…" required />
                  <textarea rows={3} value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} placeholder="Nội dung gửi tới chuông thông báo người dùng…" required />
                  <button type="submit" className="button primary sm" disabled={busyKey === "ann"}>Gửi thông báo</button>
                </form>
              </section>
            </div>

            <section className="btc-card">
              <h2>Giám sát tài liệu sự kiện ({data.materials?.length ?? 0})</h2>
              {!(data.materials && data.materials.length) ? (
                <EmptyState
                  icon={<InboxIcon size={22} />}
                  title="Chưa có tài liệu nào"
                  description="Tài liệu do các CLB đăng tải sẽ hiển thị tại đây để Admin giám sát vi phạm."
                />
              ) : (
                <div className="btc-table-wrap" style={{ boxShadow: "none" }}>
                  <table className="btc-table">
                    <thead><tr><th>Tài liệu</th><th>Sự kiện / CLB</th><th>Quyền</th><th>Lượt tải</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                    <tbody>
                      {data.materials.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <strong>{m.title}</strong>
                            <span>{MATERIAL_CATEGORY_LABELS[m.category]} · {m.sourceType === "file" ? m.fileName ?? "Tệp" : "Liên kết"}</span>
                          </td>
                          <td>
                            <strong><Link href={`/btc/events/${m.eventCode}`}>{m.eventName}</Link></strong>
                            <span>{m.clubName || "—"}</span>
                          </td>
                          <td><span className="badge neutral">{MATERIAL_ACCESS_LABELS[m.accessLevel]}</span></td>
                          <td className="btc-code">{m.downloadCount}</td>
                          <td>
                            <span className={`badge ${m.hiddenByAdmin ? "danger" : m.published ? "success" : "neutral"}`}>
                              {m.hiddenByAdmin ? "Đã ẩn vi phạm" : m.published ? "Đang mở" : "CLB đang ẩn"}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`button sm ${m.hiddenByAdmin ? "primary" : "danger-action"}`}
                              disabled={Boolean(busyKey)}
                              onClick={() => (m.hiddenByAdmin ? void toggleMaterialHidden(m, false) : setMaterialHideTarget(m))}
                            >
                              {m.hiddenByAdmin ? "Hiện lại" : "Ẩn vi phạm"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="btc-card">
              <h2>Kiểm duyệt đánh giá gần đây ({data.recentFeedbacks?.length ?? 0})</h2>
              {!(data.recentFeedbacks && data.recentFeedbacks.length) ? (
                <EmptyState
                  icon={<StarIcon size={22} />}
                  title="Chưa có đánh giá nào"
                  description="Nhận xét từ sinh viên sau khi tham dự sự kiện sẽ xuất hiện tại đây."
                />
              ) : (
                <ul className="btc-list">
                  {data.recentFeedbacks.map((f) => (
                    <li key={f.id}>
                      <span className="badge warning"><StarIcon size={12} filled /> {f.rating}</span>
                      <div>
                        <strong>{f.authorName} · {f.eventName}</strong>
                        <span>{f.comment || "(Không có nhận xét)"}</span>
                      </div>
                      <button type="button" className="button secondary sm" onClick={() => void toggleFeedback(f.id, !f.hidden)}>
                        {f.hidden ? "Hiện lại" : "Ẩn"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {tab === "audit" && (
          <>
            <div className="btc-hero btc-hero-row">
              <div>
                <p className="eyebrow">Minh bạch & bảo mật</p>
                <PageHeading>Nhật ký hệ thống ({filteredLogs.length})</PageHeading>
                <p>Ghi nhận mọi thao tác duyệt CLB, duyệt sự kiện, phân quyền, báo cáo vi phạm và thông báo.</p>
              </div>
              <SearchInput
                value={auditFilter}
                onChange={(next) => {
                  setAuditFilter(next);
                  setAuditPage(1);
                }}
                placeholder="Lọc theo hành động / email…"
                ariaLabel="Lọc nhật ký hệ thống"
              />
            </div>
            <div className="btc-table-wrap">
              <table className="btc-table">
                <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Nội dung</th></tr></thead>
                <tbody>
                  {pagedLogs.length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: "center", color: "var(--muted)", padding: 28 }}>Chưa có nhật ký nào phù hợp.</td></tr>
                  ) : (
                    pagedLogs.map((log) => (
                      <tr key={log.id}>
                        <td style={{ whiteSpace: "nowrap" }}>{fmtDate(log.occurredAt)}</td>
                        <td>{log.actorEmail}</td>
                        <td><span className="btc-code">{log.action}</span></td>
                        <td>{log.summary}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <PaginationBar page={safeAuditPage} pageSize={AUDIT_PAGE_SIZE} total={filteredLogs.length} onPageChange={setAuditPage} />
            </div>
          </>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(clubRejectTarget)}
        title={clubRejectTarget ? `Từ chối đề xuất CLB “${clubRejectTarget.name}”` : "Từ chối đề xuất CLB"}
        description="Hệ thống sẽ thông báo lý do từ chối tới người đề xuất để họ có thể chỉnh sửa và gửi lại."
        confirmLabel="Xác nhận từ chối"
        tone="danger"
        requireReason
        reasonLabel="Lý do từ chối (bắt buộc)"
        reasonPlaceholder="Ví dụ: Hồ sơ thiếu mô tả hoạt động định kỳ…"
        busy={Boolean(busyKey)}
        onCancel={() => setClubRejectTarget(null)}
        onConfirm={async (reason) => {
          if (!clubRejectTarget) return;
          const target = clubRejectTarget;
          setClubRejectTarget(null);
          await handleClubAction(target, "reject", reason);
        }}
      />

      <ConfirmDialog
        open={Boolean(clubSuspendTarget)}
        title={clubSuspendTarget ? `Tạm khóa CLB “${clubSuspendTarget.name}”?` : "Tạm khóa CLB"}
        description="CLB tạm khóa sẽ không thể tạo hoặc công bố sự kiện mới cho tới khi được mở khóa lại."
        confirmLabel="Tạm khóa CLB"
        tone="danger"
        busy={Boolean(busyKey)}
        onCancel={() => setClubSuspendTarget(null)}
        onConfirm={async () => {
          if (!clubSuspendTarget) return;
          const target = clubSuspendTarget;
          setClubSuspendTarget(null);
          await handleClubAction(target, "suspend");
        }}
      />

      <ConfirmDialog
        open={Boolean(userLockTarget)}
        title={userLockTarget ? `Khóa tài khoản ${userLockTarget.displayName}?` : "Khóa tài khoản"}
        description={userLockTarget ? `Tài khoản ${userLockTarget.email} sẽ không thể đăng nhập và phiên hiện tại sẽ bị chặn.` : ""}
        confirmLabel="Khóa tài khoản"
        tone="danger"
        busy={Boolean(busyKey)}
        onCancel={() => setUserLockTarget(null)}
        onConfirm={async () => {
          if (!userLockTarget) return;
          const target = userLockTarget;
          setUserLockTarget(null);
          await toggleUserDisabled(target);
        }}
      />

      <ConfirmDialog
        open={Boolean(materialHideTarget)}
        title={materialHideTarget ? `Ẩn tài liệu “${materialHideTarget.title}”?` : "Ẩn tài liệu"}
        description="Tài liệu sẽ bị chặn tải/xem đối với người tham gia ngay lập tức và lưu vào nhật ký hệ thống."
        confirmLabel="Ẩn tài liệu"
        tone="danger"
        requireReason
        reasonLabel="Lý do ẩn (bắt buộc)"
        reasonPlaceholder="Ví dụ: Nội dung vi phạm bản quyền hoặc chứa mã độc…"
        busy={Boolean(busyKey)}
        onCancel={() => setMaterialHideTarget(null)}
        onConfirm={async (reason) => {
          if (!materialHideTarget) return;
          const target = materialHideTarget;
          setMaterialHideTarget(null);
          await toggleMaterialHidden(target, true, reason);
        }}
      />

      <ConfirmDialog
        open={Boolean(eventHideTarget)}
        title={eventHideTarget ? `Ẩn sự kiện vi phạm “${eventHideTarget.name}”?` : "Ẩn sự kiện"}
        description="Sự kiện sẽ bị gỡ khỏi trang khám phá công khai ngay lập tức."
        confirmLabel="Ẩn sự kiện"
        tone="danger"
        busy={Boolean(busyKey)}
        onCancel={() => setEventHideTarget(null)}
        onConfirm={async () => {
          if (!eventHideTarget) return;
          const target = eventHideTarget;
          setEventHideTarget(null);
          await moderateEvent(target, "hidden", true);
        }}
      />
    </div>
  );
}
