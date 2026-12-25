"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CertificateDto, MyRegistrationItem, UserProfile } from "../contracts/btc-access";
import type { EventDto } from "../contracts/registration";
import { ROLE_DEFINITIONS } from "../domain/rbac";
import {
  AwardIcon,
  BuildingIcon,
  ClockIcon,
  FileTextIcon,
  HeartIcon,
  InboxIcon,
  LogOutIcon,
  MapPinIcon,
  PlusIcon,
  PrinterIcon,
  ShieldIcon,
  StarIcon,
  TicketIcon,
  XIcon,
} from "./Icons";
import { MaterialListPanel } from "./MaterialListPanel";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { avatarInitials, PosterCover, QrCodeSvg, RegistrationStatusBadge } from "./PosterUi";
import { EmptyState, LoadingSkeleton } from "./UiPrimitives";

type Tab = "upcoming" | "attended" | "missed" | "cancelled" | "favorites";
const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Sắp tới" },
  { id: "attended", label: "Đã tham dự" },
  { id: "missed", label: "Đã qua, chưa check-in" },
  { id: "cancelled", label: "Đã hủy" },
  { id: "favorites", label: "Yêu thích" },
];
const ALL_INTERESTS = ["Hội thảo", "Workshop", "Giao lưu", "Cuộc thi", "Tình nguyện", "Thể thao", "Công nghệ"];

function fmtRange(item: Pick<MyRegistrationItem, "startsAt" | "endsAt" | "timezone">) {
  const f = new Intl.DateTimeFormat("vi-VN", {
    timeZone: item.timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${f.format(new Date(item.startsAt))} – ${new Intl.DateTimeFormat("vi-VN", {
    timeZone: item.timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(item.endsAt))}`;
}

export function MyEventsView() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [items, setItems] = useState<MyRegistrationItem[]>([]);
  const [favorites, setFavorites] = useState<EventDto[]>([]);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [now] = useState(() => Date.now());
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Dialogs
  const [ticket, setTicket] = useState<MyRegistrationItem | null>(null);
  const [ticketMailMsg, setTicketMailMsg] = useState("");
  const [ticketMailBusy, setTicketMailBusy] = useState(false);
  const [materialsEvent, setMaterialsEvent] = useState<MyRegistrationItem | null>(null);
  const [cert, setCert] = useState<CertificateDto | null>(null);
  const [cancelling, setCancelling] = useState<MyRegistrationItem | null>(null);
  const [feedbackItem, setFeedbackItem] = useState<MyRegistrationItem | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [pwError, setPwError] = useState("");
  const [editInterests, setEditInterests] = useState<string[]>([]);
  const [editHideEmail, setEditHideEmail] = useState(false);
  const [busy, setBusy] = useState(false);

  const ticketRef = useRef<HTMLDialogElement>(null);
  const materialsRef = useRef<HTMLDialogElement>(null);
  const certRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLDialogElement>(null);
  const feedbackRef = useRef<HTMLDialogElement>(null);
  const editRef = useRef<HTMLDialogElement>(null);
  const pwRef = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/me/registrations", { cache: "no-store" });
      if (res.status === 401) {
        setProfile(null);
        setItems([]);
        return;
      }
      const body = await res.json();
      if (res.ok && body?.data) {
        setProfile(body.data.profile as UserProfile);
        setItems((body.data.registrations ?? []) as MyRegistrationItem[]);
      }
    } catch {
      setError("Chưa tải được dữ liệu cá nhân.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/me/registrations", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setProfile(null);
          setItems([]);
          return;
        }
        const body = await res.json();
        if (!active) return;
        if (res.ok && body?.data) {
          const p = body.data.profile as UserProfile;
          setProfile(p);
          setItems((body.data.registrations ?? []) as MyRegistrationItem[]);
          setEditInterests(p.interests ?? []);
          setEditHideEmail(Boolean(p.privacyHideEmail));
          void fetch("/api/me/favorites", { cache: "no-store" })
            .then((fr) => (fr.ok ? fr.json() : null))
            .then((fb) => {
              if (active && Array.isArray(fb?.data?.events)) setFavorites(fb.data.events as EventDto[]);
            })
            .catch(() => undefined);
        }
      })
      .catch(() => {
        if (active) setError("Chưa tải được dữ liệu cá nhân.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (ticket && ticketRef.current && !ticketRef.current.open) ticketRef.current.showModal();
    if (!ticket && ticketRef.current?.open) ticketRef.current.close();
  }, [ticket]);

  useEffect(() => {
    if (materialsEvent && materialsRef.current && !materialsRef.current.open) materialsRef.current.showModal();
    if (!materialsEvent && materialsRef.current?.open) materialsRef.current.close();
  }, [materialsEvent]);

  useEffect(() => {
    if (cert && certRef.current && !certRef.current.open) certRef.current.showModal();
    if (!cert && certRef.current?.open) certRef.current.close();
  }, [cert]);

  useEffect(() => {
    if (cancelling && cancelRef.current && !cancelRef.current.open) cancelRef.current.showModal();
    if (!cancelling && cancelRef.current?.open) cancelRef.current.close();
  }, [cancelling]);

  useEffect(() => {
    if (feedbackItem && feedbackRef.current && !feedbackRef.current.open) feedbackRef.current.showModal();
    if (!feedbackItem && feedbackRef.current?.open) feedbackRef.current.close();
  }, [feedbackItem]);

  useEffect(() => {
    if (editing && editRef.current && !editRef.current.open) editRef.current.showModal();
    if (!editing && editRef.current?.open) editRef.current.close();
  }, [editing]);

  useEffect(() => {
    if (changingPw && pwRef.current && !pwRef.current.open) pwRef.current.showModal();
    if (!changingPw && pwRef.current?.open) pwRef.current.close();
  }, [changingPw]);

  async function logout() {
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => undefined);
    router.push("/");
    router.refresh();
  }

  async function confirmCancel() {
    if (!cancelling || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `/api/me/registrations/${encodeURIComponent(cancelling.eventCode)}/${encodeURIComponent(cancelling.registrationId)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedVersion: cancelling.version,
            requestKey: `me-cancel-${cancelling.registrationId}-${cancelling.version}`,
          }),
        },
      );
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Chưa hủy được đăng ký.");
      } else {
        setNotice(`Đã hủy đăng ký sự kiện “${cancelling.eventName}”.`);
        setCancelling(null);
        await load();
      }
    } catch {
      setError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackItem || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `/api/me/registrations/${encodeURIComponent(feedbackItem.eventCode)}/${encodeURIComponent(feedbackItem.registrationId)}/feedback`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating, comment }),
        },
      );
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Chưa gửi được đánh giá.");
      } else {
        setNotice(`Cảm ơn bạn đã đánh giá ${rating} sao cho “${feedbackItem.eventName}”!`);
        setFeedbackItem(null);
        await load();
      }
    } catch {
      setError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: String(fd.get("displayName") ?? ""),
          phone: String(fd.get("phone") ?? ""),
          studentId: String(fd.get("studentId") ?? ""),
          faculty: String(fd.get("faculty") ?? ""),
          privacyHideEmail: editHideEmail,
          interests: editInterests,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Chưa lưu được hồ sơ.");
      } else {
        setProfile(body.data.profile as UserProfile);
        setEditing(false);
        setNotice("Đã cập nhật hồ sơ cá nhân.");
      }
    } catch {
      setError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const currentPassword = String(fd.get("currentPassword") ?? "");
    const newPassword = String(fd.get("newPassword") ?? "");
    const confirmPassword = String(fd.get("confirmPassword") ?? "");
    if (newPassword !== confirmPassword) {
      setPwError("Mật khẩu nhập lại không khớp.");
      return;
    }
    setBusy(true);
    setPwError("");
    setNotice("");
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const body = await res.json();
      if (!res.ok) {
        setPwError(
          body?.fieldErrors?.currentPassword ||
            body?.fieldErrors?.newPassword ||
            body?.fieldErrors?.confirmPassword ||
            body?.message ||
            "Chưa đổi được mật khẩu.",
        );
      } else {
        setProfile((prev) => (prev ? { ...prev, hasPassword: true } : prev));
        setChangingPw(false);
        setNotice("Đã cập nhật mật khẩu thành công.");
        e.currentTarget.reset();
      }
    } catch {
      setPwError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <LoadingSkeleton variant="profile" />;
  }

  if (!profile) {
    return (
      <div className="login-center">
        <div className="login-card" style={{ textAlign: "center" }}>
          <span className="empty-state-ic" style={{ margin: "0 auto 12px" }} aria-hidden="true">
            <TicketIcon size={24} />
          </span>
          <PageHeading>Đăng nhập để xem sự kiện của bạn</PageHeading>
          <p className="helper">
            Theo dõi mọi sự kiện bạn đã đăng ký bằng email, xem vé QR check-in, hủy chỗ và gửi đánh giá sau sự kiện.
          </p>
          <div className="actions" style={{ justifyContent: "center" }}>
            <Link className="button primary" href="/login?next=/me">
              Đăng nhập để tiếp tục
            </Link>
            <Link className="button secondary" href="/">
              Khám phá sự kiện
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function resendTicketEmail(item: MyRegistrationItem) {
    if (ticketMailBusy) return;
    setTicketMailBusy(true);
    setTicketMailMsg("");
    try {
      const res = await fetch(
        `/api/me/registrations/${encodeURIComponent(item.eventCode)}/${encodeURIComponent(item.registrationId)}/resend-ticket`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) setTicketMailMsg(body?.message || "Chưa gửi lại được email vé.");
      else setTicketMailMsg(`Đã gửi lại vé điện tử tới ${body?.data?.to ?? "email của bạn"}!`);
    } catch {
      setTicketMailMsg("Mất kết nối máy chủ khi gửi lại email vé.");
    } finally {
      setTicketMailBusy(false);
    }
  }

  async function openCertificate(item: MyRegistrationItem) {
    setError("");
    const res = await fetch(
      `/api/me/registrations/${encodeURIComponent(item.eventCode)}/${encodeURIComponent(item.registrationId)}/certificate`,
      { cache: "no-store" },
    );
    const body = await res.json();
    if (!res.ok) setError(body?.message || "Chưa lấy được chứng nhận tham dự.");
    else if (body?.data) setCert(body.data as CertificateDto);
  }

  const groupOf = (item: MyRegistrationItem): Tab =>
    item.status === "cancelled" || item.status === "rejected"
      ? "cancelled"
      : item.status === "checked"
        ? "attended"
        : Date.parse(item.endsAt) < now
          ? "missed"
          : "upcoming";

  const count = (t: Tab) => (t === "favorites" ? favorites.length : items.filter((x) => groupOf(x) === t).length);
  const shown =
    tab === "favorites"
      ? []
      : items
          .filter((x) => groupOf(x) === tab)
          .sort((a, b) => (tab === "upcoming" ? a.startsAt.localeCompare(b.startsAt) : b.startsAt.localeCompare(a.startsAt)));

  return (
    <div className="profile-layout">
      <aside className="panel profile-card">
        <span className="avatar profile-avatar" aria-hidden="true">
          {avatarInitials(profile.displayName)}
        </span>
        <h2 style={{ marginBottom: 4 }}>{profile.displayName}</h2>
        <p className="helper" style={{ margin: "0 0 8px" }}>
          {profile.email}
        </p>
        <span className="badge">{ROLE_DEFINITIONS[profile.role]?.label ?? profile.role}</span>

        <div className="profile-stats">
          <div>
            <strong>{count("upcoming")}</strong>
            <span>Sắp tới</span>
          </div>
          <div>
            <strong>{count("attended")}</strong>
            <span>Đã tham dự</span>
          </div>
          <div>
            <strong>{count("cancelled")}</strong>
            <span>Đã hủy</span>
          </div>
        </div>

        <dl className="profile-dl">
          <div>
            <dt>Mã sinh viên</dt>
            <dd>{profile.studentId || "—"}</dd>
          </div>
          <div>
            <dt>Khoa / Ngành</dt>
            <dd>{profile.faculty || "—"}</dd>
          </div>
          <div>
            <dt>Điện thoại</dt>
            <dd>{profile.phone || "—"}</dd>
          </div>
          <div>
            <dt>CLB phụ trách</dt>
            <dd>
              {profile.clubs.length
                ? profile.clubs.map((c) => c.clubName).join(", ")
                : "Chưa có"}
            </dd>
          </div>
        </dl>

        <div className="profile-actions-primary">
          <button type="button" className="button secondary sm" onClick={() => setEditing(true)}>
            Sửa hồ sơ
          </button>
          <button
            type="button"
            className="button secondary sm"
            onClick={() => {
              setPwError("");
              setChangingPw(true);
            }}
          >
            {profile.hasPassword === false ? "Đặt mật khẩu" : "Đổi mật khẩu"}
          </button>
          <Link className="button orange sm" href="/clubs/register">
            <PlusIcon size={15} /> Đề xuất mở CLB mới
          </Link>
        </div>
        <div className="profile-actions-secondary">
          {profile.role === "admin" && (
            <Link className="button primary sm" href="/admin">
              <ShieldIcon size={15} /> Cổng Quản trị viên
            </Link>
          )}
          {(profile.role === "organizer" || profile.role === "member" || profile.role === "admin" || profile.clubs.length > 0) && (
            <Link className="button secondary sm" href="/btc">
              <BuildingIcon size={15} /> Không gian CLB
            </Link>
          )}
          <button type="button" className="button secondary sm" onClick={() => void logout()}>
            <LogOutIcon size={15} /> Đăng xuất
          </button>
        </div>
      </aside>

      <section className="panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div>
            <PageHeading>Sự kiện của tôi</PageHeading>
            <p className="helper" style={{ marginTop: -12 }}>
              Mọi sự kiện bạn đã đăng ký với email <strong>{profile.email}</strong>, kèm mã vé QR và đánh giá.
            </p>
          </div>
          <Link className="button primary sm" href="/">
            Tìm thêm sự kiện
          </Link>
        </div>

        {notice && (
          <div className="notice success" role="status">
            <p>{notice}</p>
          </div>
        )}
        {error && (
          <div className="notice danger" role="alert">
            <p>{error}</p>
          </div>
        )}

        <div className="poster-tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label}
              <span className="tab-count">{count(t.id)}</span>
            </button>
          ))}
        </div>

        {tab === "favorites" ? (
          favorites.length > 0 ? (
            <div className="my-list">
              {favorites.map((ev) => (
                <article className="my-item" key={ev.publicCode}>
                  <PosterCover
                    tone={ev.coverTone ?? 0}
                    category={ev.category ?? "Hội thảo"}
                    eventCode={ev.publicCode}
                    title={ev.name}
                    size="sm"
                  />
                  <div>
                    <h3>
                      <Link href={`/events/${ev.publicCode}`}>{ev.name}</Link>
                    </h3>
                    <p className="helper" style={{ margin: 0 }}>
                      {ev.category} · {ev.location}
                    </p>
                  </div>
                  <div className="my-actions">
                    <Link className="button primary sm" href={`/events/${ev.publicCode}`}>
                      Xem & Đăng ký
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<HeartIcon size={22} />}
              title="Chưa có sự kiện yêu thích"
              description="Bấm nút Yêu thích tại trang chi tiết sự kiện để lưu lại theo dõi."
              action={<Link className="button primary sm" href="/">Khám phá sự kiện</Link>}
            />
          )
        ) : shown.length > 0 ? (
          <div className="my-list">
            {shown.map((item) => (
              <article className="my-item" key={`${item.eventCode}-${item.registrationId}`}>
                <PosterCover
                  tone={item.coverTone}
                  category={item.category}
                  eventCode={item.eventCode}
                  title={item.eventName}
                  size="sm"
                />
                <div>
                  <h3>
                    <Link href={`/events/${item.eventCode}`}>{item.eventName}</Link>
                  </h3>
                  <p className="helper icon-inline" style={{ margin: 0 }}>
                    <ClockIcon size={13} /> {fmtRange(item)}
                  </p>
                  <p className="helper icon-inline" style={{ margin: "2px 0 8px", display: "flex" }}>
                    <MapPinIcon size={13} /> {item.location}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    <RegistrationStatusBadge status={item.status} />
                    <span className="btc-code">{item.displayCode}</span>
                    {item.waitlistPosition && item.status === "waitlisted" && (
                      <span className="helper" style={{ margin: 0 }}>
                        Hàng chờ #{item.waitlistPosition}
                      </span>
                    )}
                    {item.teamName && (
                      <span className="helper" style={{ margin: 0 }}>
                        Đội: {item.teamName}
                      </span>
                    )}
                    {item.feedbackRating && (
                      <span className="badge warning">
                        <StarIcon size={12} filled /> {item.feedbackRating}/5
                      </span>
                    )}
                  </div>
                </div>
                <div className="my-actions">
                  {(item.status === "registered" || item.status === "checked") && (
                    <button
                      type="button"
                      className="button primary sm"
                      onClick={() => {
                        setTicketMailMsg("");
                        setTicket(item);
                      }}
                    >
                      Xem vé QR
                    </button>
                  )}
                  {(item.status === "pending_approval" || item.status === "waitlisted") && (
                    <span className="helper" style={{ margin: 0, textAlign: "right", maxWidth: 160 }}>
                      Vé QR cấp sau khi duyệt / có chỗ
                    </span>
                  )}
                  {(item.status === "registered" || item.status === "checked" || (item.materialCount ?? 0) > 0) && (
                    <button type="button" className="button secondary sm" onClick={() => setMaterialsEvent(item)}>
                      <FileTextIcon size={14} /> Tài liệu{item.materialCount ? ` (${item.materialCount})` : ""}
                    </button>
                  )}
                  {(item.category === "Cuộc thi" || item.category === "Thể thao") && (
                    <Link className="button secondary sm" href={`/events/${item.eventCode}#competition`}>
                      <AwardIcon size={14} /> Cuộc thi / Kết quả
                    </Link>
                  )}
                  {tab === "upcoming" && item.status !== "checked" && (
                    <button type="button" className="button secondary sm" onClick={() => setCancelling(item)}>
                      Hủy chỗ
                    </button>
                  )}
                  {tab === "attended" && (
                    <>
                      {item.certificateEnabled !== false && (
                        <button type="button" className="button primary sm" onClick={() => void openCertificate(item)}>
                          <AwardIcon size={14} /> Chứng nhận
                        </button>
                      )}
                      <button
                        type="button"
                        className="button secondary sm"
                        onClick={() => {
                          setRating(item.feedbackRating ?? 5);
                          setComment(item.feedbackComment ?? "");
                          setFeedbackItem(item);
                        }}
                      >
                        <StarIcon size={14} filled={Boolean(item.feedbackRating)} />{" "}
                        {item.feedbackRating ? "Sửa đánh giá" : "Đánh giá"}
                      </button>
                    </>
                  )}
                  {tab === "cancelled" && (
                    <Link className="button secondary sm" href={`/events/${item.eventCode}`}>
                      Xem sự kiện
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<InboxIcon size={22} />}
            title="Chưa có sự kiện nào ở mục này"
            description="Hãy khám phá các hội thảo, workshop và cuộc thi đang mở trên trang chủ."
            action={<Link className="button primary sm" href="/">Khám phá sự kiện</Link>}
          />
        )}
      </section>

      {/* Dialog Vé điện tử & QR */}
      <dialog ref={ticketRef} className="confirm-dialog" onClose={() => setTicket(null)}>
        {ticket && (
          <div style={{ textAlign: "center" }}>
            <div className="dialog-head" style={{ justifyContent: "space-between", alignItems: "center" }}>
              <p className="eyebrow" style={{ margin: 0 }}>
                {ticket.clubName || ticket.organizerName || "Ban tổ chức Force"}
              </p>
              <button type="button" className="btn-icon-only" aria-label="Đóng vé" onClick={() => setTicket(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <h2 style={{ marginBottom: 6 }}>{ticket.eventName}</h2>
            <div style={{ marginBottom: 8 }}>
              <RegistrationStatusBadge status={ticket.status} />
            </div>
            <p className="helper" style={{ marginBottom: 4 }}>
              {fmtRange(ticket)}
            </p>
            <p className="helper" style={{ marginTop: 0 }}>
              {ticket.location}
            </p>
            <QrCodeSvg eventCode={ticket.eventCode} displayCode={ticket.displayCode} size={184} />
            <p className="display-code" style={{ margin: "8px 0 4px" }}>
              {ticket.displayCode}
            </p>
            <p className="helper" style={{ marginBottom: 8 }}>
              Người tham gia: <strong>{ticket.attendeeName || profile.displayName}</strong>
            </p>
            {ticket.onlineUrl && (
              <div className="notice info" style={{ textAlign: "left" }}>
                <strong>Link phòng họp trực tuyến</strong>
                <p>
                  <a href={ticket.onlineUrl} target="_blank" rel="noreferrer">
                    {ticket.onlineUrl}
                  </a>
                </p>
              </div>
            )}
            {ticket.ticketEmailStatus === "sent" && !ticketMailMsg && (
              <p className="helper" style={{ margin: "6px 0" }}>
                Đã gửi vé kèm QR &amp; PDF về email{ticket.ticketEmailSentAt ? ` lúc ${new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: ticket.timezone }).format(new Date(ticket.ticketEmailSentAt))}` : ""}.
              </p>
            )}
            {ticket.ticketEmailStatus === "failed" && !ticketMailMsg && (
              <p className="notice warning" role="status" style={{ textAlign: "left", margin: "8px 0" }}>
                Lần gửi email gần nhất chưa thành công. Bạn vẫn dùng được mã QR ở trên hoặc bấm gửi lại vé.
              </p>
            )}
            {ticketMailMsg && (
              <p className="notice info" role="status" style={{ textAlign: "left", margin: "10px 0" }}>
                {ticketMailMsg}
              </p>
            )}
            <div className="actions" style={{ justifyContent: "center" }}>
              <button
                type="button"
                className="button secondary sm"
                disabled={ticketMailBusy}
                onClick={() => void resendTicketEmail(ticket)}
              >
                {ticketMailBusy ? "Đang gửi…" : "Gửi lại vé qua email"}
              </button>
              <button type="button" className="button primary sm" onClick={() => setTicket(null)}>
                Đóng vé
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Dialog Tài liệu sự kiện */}
      <dialog
        ref={materialsRef}
        className="confirm-dialog"
        style={{ width: "min(760px, calc(100vw - 24px))", maxHeight: "88vh" }}
        onClose={() => setMaterialsEvent(null)}
      >
        {materialsEvent && (
          <div style={{ display: "grid", gap: 12 }}>
            <div className="dialog-head">
              <div>
                <p className="eyebrow" style={{ margin: "0 0 2px" }}>Tài liệu sự kiện</p>
                <h2 style={{ margin: 0 }}>{materialsEvent.eventName}</h2>
              </div>
              <button type="button" className="btn-icon-only" aria-label="Đóng tài liệu" onClick={() => setMaterialsEvent(null)}>
                <XIcon size={18} />
              </button>
            </div>
            <MaterialListPanel eventCode={materialsEvent.eventCode} compact />
          </div>
        )}
      </dialog>

      {/* Dialog Hủy đăng ký */}
      <dialog ref={cancelRef} className="confirm-dialog" onClose={() => setCancelling(null)}>
        {cancelling && (
          <div>
            <h2>Hủy đăng ký sự kiện?</h2>
            <p>
              Bạn sẽ hủy chỗ đã giữ tại <strong>{cancelling.eventName}</strong> ({cancelling.displayCode}). Nếu sự kiện có hàng chờ, chỗ sẽ được chuyển tự động cho người kế tiếp.
            </p>
            <div className="actions">
              <button type="button" className="button secondary" onClick={() => setCancelling(null)} disabled={busy}>
                Giữ đăng ký
              </button>
              <button type="button" className="button danger-action" onClick={() => void confirmCancel()} disabled={busy}>
                {busy ? "Đang hủy…" : "Xác nhận hủy"}
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Dialog Đánh giá sau sự kiện */}
      <dialog ref={feedbackRef} className="confirm-dialog" onClose={() => setFeedbackItem(null)}>
        {feedbackItem && (
          <form onSubmit={submitFeedback}>
            <p className="eyebrow">Góp ý cho câu lạc bộ</p>
            <h2>Đánh giá: {feedbackItem.eventName}</h2>
            <div className="star-picker" role="radiogroup" aria-label="Số sao đánh giá">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={star <= rating ? "active" : ""}
                  onClick={() => setRating(star)}
                  aria-label={`${star} sao`}
                >
                  <StarIcon size={20} filled={star <= rating} />
                </button>
              ))}
            </div>
            <div className="field">
              <label htmlFor="fb-comment">
                Nhận xét thêm <span>(không bắt buộc)</span>
              </label>
              <textarea
                id="fb-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Nội dung hữu ích, diễn giả nhiệt tình…"
                maxLength={500}
              />
            </div>
            <div className="actions">
              <button type="button" className="button secondary" onClick={() => setFeedbackItem(null)} disabled={busy}>
                Hủy
              </button>
              <button type="submit" className="button primary" disabled={busy}>
                {busy ? "Đang gửi…" : "Gửi đánh giá"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      {/* Dialog Sửa hồ sơ */}
      <dialog ref={editRef} className="confirm-dialog" onClose={() => setEditing(false)}>
        <form onSubmit={saveProfile}>
          <h2>Cập nhật hồ sơ cá nhân</h2>
          <div className="field">
            <label htmlFor="p-name">Họ và tên</label>
            <input id="p-name" name="displayName" required defaultValue={profile.displayName} />
          </div>
          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="p-sid">Mã sinh viên</label>
              <input id="p-sid" name="studentId" defaultValue={profile.studentId} placeholder="SV2026001" />
            </div>
            <div className="field">
              <label htmlFor="p-phone">Số điện thoại</label>
              <input id="p-phone" name="phone" defaultValue={profile.phone} placeholder="090..." />
            </div>
          </div>
          <div className="field">
            <label htmlFor="p-faculty">Khoa / Ngành</label>
            <input id="p-faculty" name="faculty" defaultValue={profile.faculty} placeholder="Công nghệ thông tin" />
          </div>
          <div className="field">
            <label>Sở thích (để gợi ý sự kiện phù hợp)</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {ALL_INTERESTS.map((tag) => (
                <label key={tag} className="btc-chip">
                  <input
                    type="checkbox"
                    checked={editInterests.includes(tag)}
                    onChange={(e) =>
                      setEditInterests((prev) => (e.target.checked ? [...prev, tag] : prev.filter((x) => x !== tag)))
                    }
                  />
                  {tag}
                </label>
              ))}
            </div>
          </div>
          <label className="checkbox-label">
            <input type="checkbox" checked={editHideEmail} onChange={(e) => setEditHideEmail(e.target.checked)} />
            Ẩn email cá nhân trên danh sách hiển thị công khai
          </label>
          <div className="actions">
            <button type="button" className="button secondary" onClick={() => setEditing(false)} disabled={busy}>
              Hủy
            </button>
            <button type="submit" className="button primary" disabled={busy}>
              {busy ? "Đang lưu…" : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </dialog>

      {/* Dialog Chứng nhận tham dự điện tử */}
      <dialog ref={certRef} className="confirm-dialog" style={{ width: "min(640px, calc(100vw - 24px))" }} onClose={() => setCert(null)}>
        {cert && (
          <div>
            <div className="cert-frame">
              <p className="eyebrow" style={{ margin: 0 }}>Giấy chứng nhận điện tử · Force EMS</p>
              <h2 style={{ margin: 0, fontSize: "1.4rem" }}>CHỨNG NHẬN THAM DỰ SỰ KIỆN</h2>
              <p className="helper" style={{ margin: 0 }}>Trân trọng chứng nhận bạn</p>
              <p className="cert-name">{cert.attendeeName}</p>
              <p style={{ margin: 0 }}>đã tham dự đầy đủ sự kiện</p>
              <strong style={{ fontSize: "1.15rem" }}>{cert.eventName}</strong>
              <p className="helper" style={{ margin: 0 }}>
                Đơn vị tổ chức: <strong>{cert.clubName}</strong><br />
                Ngày tổ chức: {cert.eventDate} · {cert.location}
              </p>
              <p className="helper" style={{ margin: "6px 0 0" }}>
                Mã xác thực: <span className="btc-code">{cert.certificateCode}</span> · Check-in: {cert.checkedAt}
              </p>
            </div>
            <div className="actions no-print" style={{ justifyContent: "center" }}>
              <button type="button" className="button primary" onClick={() => window.print()}>
                <PrinterIcon size={15} /> In / Lưu PDF
              </button>
              <button type="button" className="button secondary" onClick={() => setCert(null)}>
                Đóng
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Dialog Đổi / Đặt mật khẩu */}
      <dialog ref={pwRef} className="confirm-dialog" onClose={() => setChangingPw(false)}>
        <form onSubmit={savePassword}>
          <h2>{profile.hasPassword === false ? "Đặt mật khẩu đăng nhập" : "Đổi mật khẩu"}</h2>
          {profile.hasPassword !== false && (
            <div className="field">
              <label htmlFor="pw-current">Mật khẩu hiện tại</label>
              <input id="pw-current" name="currentPassword" type="password" autoComplete="current-password" required />
            </div>
          )}
          <div className="field">
            <label htmlFor="pw-new">Mật khẩu mới (tối thiểu 6 ký tự)</label>
            <input id="pw-new" name="newPassword" type="password" autoComplete="new-password" required minLength={6} />
          </div>
          <div className="field">
            <label htmlFor="pw-confirm">Nhập lại mật khẩu mới</label>
            <input id="pw-confirm" name="confirmPassword" type="password" autoComplete="new-password" required minLength={6} />
            {pwError && <p className="field-error">{pwError}</p>}
          </div>
          <div className="actions">
            <button type="button" className="button secondary" onClick={() => setChangingPw(false)} disabled={busy}>
              Hủy
            </button>
            <button type="submit" className="button primary" disabled={busy}>
              {busy ? "Đang lưu…" : "Lưu mật khẩu"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
