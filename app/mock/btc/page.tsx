"use client";
import Link from "next/link";
import { activeCount, fmtDateTime, fmtRange, phaseOf } from "../../../src/mock/format";
import { useMock } from "../../../src/mock/store";
import { Avatar, Cover, PhasePill } from "../../../src/mock/ui";

export default function BtcDashboard() {
  const { events, regs, users } = useMock();
  const upcoming = events.filter((e) => ["upcoming", "live"].includes(phaseOf(e))).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const active = regs.filter((r) => r.status !== "cancelled");
  const checked = regs.filter((r) => r.status === "checked").length;
  const ended = events.filter((e) => phaseOf(e) === "ended").map((e) => e.id);
  const endedRegs = regs.filter((r) => ended.includes(r.eventId) && r.status !== "cancelled");
  const rate = endedRegs.length ? Math.round((endedRegs.filter((r) => r.status === "checked").length / endedRegs.length) * 100) : 0;
  const recent = [...regs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const days = Array.from({ length: 7 }, (_, i) => `2026-12-${String(15 + i).padStart(2, "0")}`);
  const perDay = days.map((d) => regs.filter((r) => r.createdAt.startsWith(d)).length);
  const max = Math.max(1, ...perDay);
  const drafts = events.filter((e) => !e.published);
  const pendingGuests = events.flatMap((e) => e.guests).filter((g) => g.status === "invited").length;

  return (
    <>
      <div className="mk-page-head"><div><h1>Chào buổi sáng 👋</h1><p className="mk-muted">Tình hình các sự kiện của câu lạc bộ hôm nay.</p></div><Link className="mk-btn" href="/mock/btc/events/new">+ Tạo sự kiện</Link></div>
      <div className="mk-stats">
        <div className="mk-card mk-stat"><span className="mk-stat-ic">🗓️</span><div><strong>{upcoming.length}</strong><span>Sự kiện sắp tới</span></div></div>
        <div className="mk-card mk-stat"><span className="mk-stat-ic">📝</span><div><strong>{active.length}</strong><span>Lượt đăng ký còn hiệu lực</span></div></div>
        <div className="mk-card mk-stat"><span className="mk-stat-ic">✅</span><div><strong>{checked}</strong><span>Đã check-in</span></div></div>
        <div className="mk-card mk-stat"><span className="mk-stat-ic">📈</span><div><strong>{rate}%</strong><span>Tỷ lệ có mặt (sự kiện đã xong)</span></div></div>
      </div>

      {drafts.length > 0 && <div className="mk-banner">📝 Có {drafts.length} sự kiện đang ở bản nháp chưa công bố: {drafts.map((d, i) => <span key={d.id}>{i > 0 && ", "}<Link href={`/mock/btc/events/${d.slug}`}>{d.title}</Link></span>)}</div>}

      <div className="mk-dash">
        <div style={{ display: "grid", gap: 20 }}>
          <section className="mk-card">
            <div className="mk-card-head"><h2>Đăng ký 7 ngày qua</h2><span className="mk-muted mk-small">15/12 – 21/12</span></div>
            <div className="mk-chart">{perDay.map((n, i) => <div key={days[i]}><b>{n}</b><i style={{ height: `${Math.max(4, (n / max) * 110)}px` }} /><span>{days[i].slice(8)}/12</span></div>)}</div>
          </section>
          <section className="mk-card">
            <div className="mk-card-head"><h2>Sự kiện sắp diễn ra</h2><Link className="mk-small" href="/mock/btc/events">Xem tất cả →</Link></div>
            <ul className="mk-list">{upcoming.map((e) => {
              const n = activeCount(e.id, regs);
              return <li key={e.id}><Cover event={e} size="sm" /><div><strong><Link href={`/mock/btc/events/${e.slug}`} style={{ color: "inherit", textDecoration: "none" }}>{e.title}</Link></strong><span>{fmtRange(e)}</span></div><PhasePill event={e} /><span className="mk-small" style={{ minWidth: 70, textAlign: "right" }}><strong>{n}</strong>{e.capacity ? `/${e.capacity}` : ""} người</span></li>;
            })}</ul>
          </section>
        </div>
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section className="mk-card">
            <div className="mk-card-head"><h2>Đăng ký mới nhất</h2></div>
            <ul className="mk-list">{recent.map((r, i) => {
              const u = users.find((x) => x.id === r.userId); const e = events.find((x) => x.id === r.eventId);
              return u && e ? <li key={r.id}><Avatar name={u.name} tone={i} /><div><strong>{u.name}</strong><span>{r.status === "cancelled" ? "đã hủy" : "đăng ký"} · {e.title}</span></div><span className="mk-small mk-muted">{fmtDateTime(r.createdAt).split(" · ")[0]}</span></li> : null;
            })}</ul>
          </section>
          <section className="mk-card">
            <div className="mk-card-head"><h2>Việc cần làm</h2></div>
            <ul className="mk-checklist">
              <li><b>✓</b>Công bố “Workshop: Viết CV”</li>
              <li className={pendingGuests ? "todo" : ""}><b>{pendingGuests ? 2 : "✓"}</b>{pendingGuests ? `Chờ ${pendingGuests} khách mời xác nhận` : "Khách mời đã phản hồi đủ"}</li>
              <li className="todo"><b>3</b>Hoàn thiện điều lệ giải bóng đá</li>
              <li className="todo"><b>4</b>Phân công check-in cho Hackathon Xanh</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
