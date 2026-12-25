"use client";
import { useEffect, useState } from "react";
import type { EventDiscussionItem } from "../contracts/btc-access";
import type { EventDto } from "../contracts/registration";
import {
  BuildingIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  FileTextIcon,
  FlagIcon,
  HeartIcon,
  InboxIcon,
  MapPinIcon,
  MonitorIcon,
  PhoneIcon,
  PlusIcon,
  ShareIcon,
  StarIcon,
} from "./Icons";
import { AiEventSummaryCard } from "./AiEventSummaryCard";
import { CompetitionPublicPanel } from "./CompetitionPublicPanel";
import { MaterialListPanel } from "./MaterialListPanel";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { avatarInitials, EventPhasePill, FORMAT_LABELS, PosterCover, PosterSticker, RegistrationQrPoster } from "./PosterUi";
import { EmptyState } from "./UiPrimitives";

function googleCalendarUrl(event: EventDto) {
  const fmt = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.name,
    dates: `${fmt(event.startsAt)}/${fmt(event.endsAt)}`,
    location: event.location,
    details: event.summary || event.description.slice(0, 300),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function eventTime(event: EventDto) {
  const format = new Intl.DateTimeFormat("vi-VN", { timeZone: event.timezone, dateStyle: "full", timeStyle: "short" });
  return `${format.format(new Date(event.startsAt))} – ${format.format(new Date(event.endsAt))}`;
}

function downloadIcs(event: EventDto) {
  const fmt = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Force//Event Platform//VI",
    "BEGIN:VEVENT",
    `UID:${event.publicCode}@force.local`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${fmt(event.startsAt)}`,
    `DTEND:${fmt(event.endsAt)}`,
    `SUMMARY:${event.name.replace(/\n/g, " ")}`,
    `LOCATION:${event.location.replace(/\n/g, " ")}`,
    `DESCRIPTION:${(event.summary || event.description).replace(/\n/g, "\\n")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${event.publicCode}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function EventPanel({ event }: { event: EventDto }) {
  const [copied, setCopied] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [favMsg, setFavMsg] = useState("");
  const [discussions, setDiscussions] = useState<EventDiscussionItem[]>([]);
  const [question, setQuestion] = useState("");
  const [qaMsg, setQaMsg] = useState("");
  const [qaBusy, setQaBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportMsg, setReportMsg] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/events/${encodeURIComponent(event.publicCode)}/discussions`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (active && Array.isArray(b?.data?.discussions)) setDiscussions(b.data.discussions as EventDiscussionItem[]);
      })
      .catch(() => undefined);
    fetch("/api/me/favorites", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (active && Array.isArray(b?.data?.eventCodes)) {
          setFavorited((b.data.eventCodes as string[]).includes(event.publicCode));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [event.publicCode]);

  async function toggleFavorite() {
    setFavMsg("");
    const res = await fetch("/api/me/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventCode: event.publicCode }),
    });
    if (res.status === 401) {
      setFavMsg("Đăng nhập để lưu sự kiện yêu thích.");
      return;
    }
    const body = await res.json();
    if (res.ok && body?.data) {
      setFavorited(Boolean(body.data.favorited));
      setFavMsg(body.data.favorited ? "Đã thêm vào danh sách yêu thích." : "Đã bỏ khỏi danh sách yêu thích.");
    }
  }

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (qaBusy || question.trim().length < 3) return;
    setQaBusy(true);
    setQaMsg("");
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(event.publicCode)}/discussions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const body = await res.json();
      if (res.status === 401) {
        setQaMsg("Hãy đăng nhập để đặt câu hỏi cho Ban tổ chức.");
      } else if (!res.ok) {
        setQaMsg(body?.message || "Chưa gửi được câu hỏi.");
      } else if (body?.data) {
        setDiscussions((prev) => [body.data as EventDiscussionItem, ...prev]);
        setQuestion("");
        setQaMsg("Đã gửi câu hỏi tới Ban tổ chức!");
      }
    } finally {
      setQaBusy(false);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    setReportMsg("");
    const res = await fetch(`/api/events/${encodeURIComponent(event.publicCode)}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: reportReason }),
    });
    const body = await res.json();
    if (res.status === 401) setReportMsg("Hãy đăng nhập trước khi gửi báo cáo vi phạm.");
    else if (!res.ok) setReportMsg(body?.message || "Chưa gửi được báo cáo.");
    else {
      setReportMsg("Đã gửi báo cáo tới Quản trị viên hệ thống.");
      setReportReason("");
    }
  }

  const guests = (event.guests ?? []).filter((g) => g.status !== "declined");
  const agenda = event.agenda ?? [];
  const sessions = event.sessions ?? [];
  const materials = event.materials ?? [];
  const active = event.activeRegistrations ?? 0;
  const capacityPct = event.capacity ? Math.min(100, Math.round((active / event.capacity) * 100)) : null;

  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="poster-event">
      <nav className="breadcrumbs" aria-label="Vị trí">
        <Link href="/">Sự kiện</Link>
        <ChevronRightIcon size={14} />
        <span>{event.category ?? "Hội thảo"}</span>
        <ChevronRightIcon size={14} />
        <span aria-current="page">{event.name}</span>
      </nav>

      <section className="poster-detail-hero">
        <div className="poster-detail-hero-copy">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <EventPhasePill event={event} />
            <span className="poster-tag">{event.category ?? "Hội thảo"}</span>
            <span className="poster-tag ghost">{FORMAT_LABELS[event.format ?? "offline"]}</span>
            <span className="poster-tag ghost">{event.capacity ? `${event.capacity} chỗ` : "Mở tự do"}</span>
            {(event.tags ?? []).map((t) => (
              <span key={t} className="poster-tag ghost">
                #{t}
              </span>
            ))}
          </div>
          <PageHeading>{event.name}</PageHeading>
          {event.summary && <p>{event.summary}</p>}
          <p style={{ display: "grid", gap: 6 }}>
            <span className="icon-inline">
              <CalendarIcon size={15} />
              <strong style={{ color: "#fff" }}>{eventTime(event)}</strong>
            </span>
            <span className="icon-inline">
              <MapPinIcon size={15} />
              {event.location}
            </span>
          </p>
        </div>
        <div className="poster-detail-hero-art">
          <PosterCover
            tone={event.coverTone ?? 0}
            category={event.category ?? "Hội thảo"}
            eventCode={event.publicCode}
            title={event.name}
            size="lg"
          />
        </div>
        <PosterSticker tone="yellow" rotate={-10} className="poster-detail-s1">
          {event.format === "online" ? "XEM TẠI NHÀ" : "HẸN GẶP BẠN"}
        </PosterSticker>
        <PosterSticker tone="orange" rotate={10} className="poster-detail-s2">
          {event.capacity ? `${event.capacity} CHỖ` : "MỞ TỰ DO"}
        </PosterSticker>
      </section>

      <div className="poster-detail-body">
        <div className="poster-detail-main">
          <AiEventSummaryCard eventCode={event.publicCode} isCompetition={Boolean(event.competitionConfig?.enabled)} />

          <section className="panel">
            <h2>Giới thiệu</h2>
            <p style={{ whiteSpace: "pre-line" }}>{event.description}</p>
            {event.audience && (
              <>
                <h2 style={{ marginTop: 20 }}>Đối tượng tham gia</h2>
                <p>{event.audience}</p>
              </>
            )}
          </section>

          {guests.length > 0 && (
            <section className="panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <h2 style={{ margin: 0 }}>Diễn giả & khách mời</h2>
                <span className="helper" style={{ margin: 0 }}>
                  {guests.length} người
                </span>
              </div>
              <div className="poster-guests">
                {guests.map((g, i) => (
                  <div className="poster-guest" key={g.id}>
                    <span className={`avatar tone-${i % 4}`} aria-hidden="true">
                      {avatarInitials(g.name)}
                    </span>
                    <div>
                      <strong>{g.name}</strong>
                      <span>
                        {[g.title, g.org].filter(Boolean).join(" · ")}
                      </span>
                      <div style={{ marginTop: 4 }}>
                        <span className="poster-tag orange">{g.role}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {agenda.length > 0 && (
            <section className="panel">
              <h2>Lịch trình</h2>
              <ol className="poster-agenda">
                {agenda.map((a) => (
                  <li key={a.id}>
                    <time>
                      {a.start} – {a.end}
                    </time>
                    <div>
                      <strong>{a.title}</strong>
                      {a.note && <span>{a.note}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {sessions.length > 0 && (
            <section className="panel">
              <h2>Phiên check-in sự kiện</h2>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {sessions.map((s) => (
                  <li key={s.id} style={{ marginBottom: 6 }}>
                    <strong>{s.name}</strong>
                    {(s.startsAt || s.endsAt) && (
                      <span className="helper" style={{ marginLeft: 8 }}>
                        {[s.startsAt, s.endsAt].filter(Boolean).join(" – ")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(event.policyTitle || event.policyContent) && (
            <section className="panel policy-panel" id="chinh-sach">
              <div className="comp-head" style={{ marginBottom: 8 }}>
                <h2 className="icon-inline" style={{ margin: 0 }}>
                  <FileTextIcon size={19} /> {event.policyTitle || "Chính sách & Thể lệ"}
                </h2>
              </div>
              {event.policyContent && <p className="comp-prose">{event.policyContent}</p>}
              <MaterialListPanel
                eventCode={event.publicCode}
                heading="Tài liệu chính sách đính kèm"
                includeCategories={["policy"]}
                compact
                hideWhenEmpty
              />
            </section>
          )}

          {!event.policyTitle && !event.policyContent && (
            <MaterialListPanel
              eventCode={event.publicCode}
              heading="Chính sách & Thể lệ"
              includeCategories={["policy"]}
              hideWhenEmpty
            />
          )}

          <CompetitionPublicPanel eventCode={event.publicCode} />

          <MaterialListPanel
            eventCode={event.publicCode}
            heading={event.category === "Cuộc thi" || event.category === "Thể thao" ? "Tài liệu sự kiện" : "Tài liệu hội thảo"}
            excludeCategories={["policy"]}
            hideWhenEmpty={Boolean(event.competitionConfig?.enabled)}
          />

          {materials.length > 0 && (
            <section className="panel">
              <h2>Tài liệu tham khảo khác</h2>
              <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 8 }}>
                {materials.map((m, i) => (
                  <li key={i}>
                    <a className="icon-inline" href={m.url} target="_blank" rel="noreferrer">
                      <FileTextIcon size={15} /> {m.title} <ExternalLinkIcon size={13} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel">
            <h2>Hỏi đáp với Ban tổ chức ({discussions.length})</h2>
            <form onSubmit={submitQuestion} style={{ display: "grid", gap: 10, marginBottom: 16 }}>
              <textarea
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Đặt câu hỏi về nội dung, gửi xe, chứng nhận, trang phục…"
                maxLength={600}
                disabled={qaBusy}
              />
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <button type="submit" className="button primary sm" disabled={qaBusy || question.trim().length < 3}>
                  {qaBusy ? "Đang gửi…" : "Gửi câu hỏi"}
                </button>
                {qaMsg && <span className="helper" style={{ margin: 0 }}>{qaMsg}</span>}
              </div>
            </form>
            {discussions.length === 0 ? (
              <EmptyState
                icon={<InboxIcon size={22} />}
                title="Chưa có câu hỏi nào"
                description="Hãy là người đầu tiên trao đổi hoặc hỏi Ban tổ chức về sự kiện này."
              />
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {discussions.map((d) => (
                  <div key={d.id} className="qa-item">
                    <div>
                      <strong>{d.authorName}</strong>
                      <p style={{ margin: "2px 0 0" }}>{d.question}</p>
                    </div>
                    {d.answer && (
                      <div className="qa-answer">
                        <strong style={{ fontSize: ".8rem", color: "var(--primary-hover)" }}>Ban tổ chức trả lời:</strong>
                        <p style={{ margin: "2px 0 0", fontSize: ".92rem" }}>{d.answer}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="poster-aside">
          <div className="poster-reg-ticket">
            <section className="ticket-paper event-details" aria-labelledby="details-title">
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                Thông tin sự kiện
              </p>
              <h2 id="details-title">Hẹn gặp bạn ở đây</h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
                <span className={`badge ${event.acceptingRegistrations ? "" : "neutral"}`}>
                  {event.acceptingRegistrations ? "Đang nhận đăng ký" : "Đã ngừng nhận đăng ký"}
                </span>
                {event.requireApproval && <span className="badge warning">BTC duyệt</span>}
                {event.waitlistEnabled && <span className="badge">Có hàng chờ</span>}
                {event.teamMode && (
                  <span className="badge">
                    Theo đội ({event.teamMin ?? 2}–{event.teamMax ?? 5} người)
                  </span>
                )}
              </div>

              {event.capacity !== null && event.capacity !== undefined && (
                <div style={{ margin: "10px 0 14px" }}>
                  <p className="helper" style={{ margin: 0 }}>
                    <strong>{active}</strong>/{event.capacity} chỗ · còn {Math.max(0, event.capacity - active)}
                  </p>
                  <div className="poster-bar" role="progressbar" aria-valuenow={capacityPct ?? 0} aria-valuemin={0} aria-valuemax={100}>
                    <span style={{ width: `${capacityPct ?? 0}%` }} />
                  </div>
                </div>
              )}

              <div className="notice info" style={{ margin: "12px 0" }}>
                <strong>Điều kiện đăng ký</strong>
                <p>
                  {event.requireApproval
                    ? "Hồ sơ sẽ ở trạng thái Chờ duyệt cho tới khi Ban tổ chức xác nhận."
                    : "Đăng ký được ghi nhận ngay khi lưu; nếu hết chỗ sẽ vào hàng chờ (nếu được bật)."}
                </p>
              </div>

              {event.acceptingRegistrations && !event.cancelled ? (
                <Link className="button primary" style={{ width: "100%" }} href={`/events/${event.publicCode}/register`}>
                  Đăng ký tham gia
                </Link>
              ) : (
                <>
                  <button className="button primary" style={{ width: "100%" }} disabled>
                    Đã ngừng nhận đăng ký
                  </button>
                  <p className="helper">Chưa thể nhận lượt mới. Bạn vẫn có thể đọc thông tin sự kiện tại đây.</p>
                </>
              )}
              <Link className="button secondary" style={{ width: "100%", marginTop: 10 }} href={`/events/${event.publicCode}/lookup`}>
                Tìm lại hồ sơ riêng
              </Link>
              <div className="ticket-brand" aria-hidden="true">
                FORCE
              </div>
            </section>
          </div>

          <section className="panel">
            <ul className="poster-info-list">
              <li>
                <span className="poster-info-ic" aria-hidden="true">
                  <CalendarIcon size={17} />
                </span>
                <div>
                  <strong>Thời gian</strong>
                  <span>{eventTime(event)}</span>
                  <br />
                  <span>{event.timezone} (UTC+07:00)</span>
                </div>
              </li>
              <li>
                <span className="poster-info-ic" aria-hidden="true">
                  <MapPinIcon size={17} />
                </span>
                <div>
                  <strong>{event.location}</strong>
                  {event.address && <span>{event.address}</span>}
                </div>
              </li>
              {event.format && event.format !== "offline" && (
                <li>
                  <span className="poster-info-ic" aria-hidden="true">
                    <MonitorIcon size={17} />
                  </span>
                  <div>
                    <strong>Tham gia trực tuyến</strong>
                    <span>Link phòng họp hiển thị trong hồ sơ riêng sau khi đăng ký thành công.</span>
                  </div>
                </li>
              )}
              <li>
                <span className="poster-info-ic" aria-hidden="true">
                  <BuildingIcon size={17} />
                </span>
                <div>
                  <strong>Đơn vị tổ chức</strong>
                  <span>
                    {event.clubSlug ? (
                      <Link href={`/clubs/${event.clubSlug}`}>{event.clubName || event.organizerName || "CLB"}</Link>
                    ) : (
                      event.organizerName || "CLB Kỹ năng Sinh viên"
                    )}
                    {event.clubVerified && (
                      <span className="badge success" style={{ marginLeft: 6, padding: "1px 8px", fontSize: ".7rem" }}>
                        <CheckIcon size={11} /> Đã xác minh
                      </span>
                    )}
                  </span>
                </div>
              </li>
              {(event.contactName || event.contactEmail || event.contactPhone) && (
                <li>
                  <span className="poster-info-ic" aria-hidden="true">
                    <PhoneIcon size={17} />
                  </span>
                  <div>
                    <strong>Liên hệ{event.contactName ? `: ${event.contactName}` : ""}</strong>
                    <span>{[event.contactEmail, event.contactPhone].filter(Boolean).join(" · ")}</span>
                  </div>
                </li>
              )}
            </ul>
          </section>

          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="button secondary sm" style={{ flex: 1 }} onClick={() => void toggleFavorite()}>
                <HeartIcon size={15} filled={favorited} /> {favorited ? "Đã yêu thích" : "Yêu thích"}
              </button>
              <button type="button" className="button secondary sm" style={{ flex: 1 }} onClick={() => void share()}>
                {copied ? <CheckIcon size={15} /> : <ShareIcon size={15} />} {copied ? "Đã copy" : "Chia sẻ"}
              </button>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="button secondary sm" style={{ flex: 1 }} onClick={() => downloadIcs(event)}>
                <PlusIcon size={15} /> File lịch (.ics)
              </button>
              <a className="button secondary sm" style={{ flex: 1 }} href={googleCalendarUrl(event)} target="_blank" rel="noreferrer">
                <CalendarIcon size={15} /> Google Calendar
              </a>
            </div>
            {favMsg && <p className="helper" style={{ margin: 0 }}>{favMsg}</p>}
            <button
              type="button"
              className="btc-link-button icon-inline"
              aria-expanded={reportOpen}
              style={{ minHeight: 28, padding: 0, fontSize: ".75rem", textAlign: "left", width: "fit-content" }}
              onClick={() => setReportOpen((v) => !v)}
            >
              <FlagIcon size={13} /> {reportOpen ? "Đóng báo cáo vi phạm" : "Báo cáo sự kiện vi phạm"}
            </button>
            {reportOpen && (
              <form className="panel" style={{ padding: 14 }} onSubmit={submitReport}>
                <textarea
                  rows={2}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Mô tả nội dung nghi ngờ vi phạm (tối thiểu 5 ký tự)…"
                  required
                />
                <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <button type="submit" className="button danger-action sm">Gửi báo cáo</button>
                  {reportMsg && <span className="helper" style={{ margin: 0 }}>{reportMsg}</span>}
                </div>
              </form>
            )}
          </div>

          {event.acceptingRegistrations && !event.cancelled && (
            <section className="panel">
              <h2 style={{ fontSize: "1.15rem", marginBottom: 8 }}>Quét QR đăng ký nhanh</h2>
              <RegistrationQrPoster eventCode={event.publicCode} eventName={event.name} size={172} />
            </section>
          )}

          {event.feedbackCount !== undefined && event.feedbackCount > 0 && event.avgRating !== null && event.avgRating !== undefined && (
            <section className="panel" style={{ textAlign: "center" }}>
              <p className="eyebrow" style={{ marginBottom: 4 }}>
                Đánh giá từ người tham dự
              </p>
              <strong className="icon-inline" style={{ fontSize: "1.6rem", color: "var(--accent-strong)", justifyContent: "center" }}>
                <StarIcon size={22} filled /> {event.avgRating} / 5
              </strong>
              <p className="helper" style={{ margin: "4px 0 0" }}>
                Dựa trên {event.feedbackCount} lượt nhận xét
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
