"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Registration } from "../../../../src/mock/data";
import { fmtDateTime, fmtRange, phaseOf } from "../../../../src/mock/format";
import { useMock } from "../../../../src/mock/store";
import { Avatar, Cover, Empty, Modal, RegBadge } from "../../../../src/mock/ui";

type Tab = "upcoming" | "attended" | "missed" | "cancelled";
const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Sắp tới" }, { id: "attended", label: "Đã tham dự" }, { id: "missed", label: "Đã qua, chưa check-in" }, { id: "cancelled", label: "Đã hủy" },
];

export default function MyEventsPage() {
  const { me, regs, events, cancel, logout, notify, updateProfile } = useMock();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [ticket, setTicket] = useState<Registration | null>(null);
  const [cancelling, setCancelling] = useState<Registration | null>(null);
  const [editing, setEditing] = useState(false);

  if (!me) return <div className="mk-login"><div className="mk-card"><Empty icon="🙋" title="Đăng nhập để xem sự kiện của bạn"><p>Theo dõi các sự kiện đã đăng ký, mã tham dự và lịch sử tham gia.</p><Link className="mk-btn" href="/mock/login?next=/mock/me">Đăng nhập</Link></Empty></div></div>;

  const mine = regs.filter((r) => r.userId === me.id).map((r) => ({ r, e: events.find((e) => e.id === r.eventId)! })).filter((x) => x.e);
  const groupOf = ({ r, e }: (typeof mine)[number]): Tab => r.status === "cancelled" ? "cancelled" : r.status === "checked" ? "attended" : phaseOf(e) === "ended" ? "missed" : "upcoming";
  const shown = mine.filter((x) => groupOf(x) === tab).sort((a, b) => (tab === "upcoming" ? a.e.startsAt.localeCompare(b.e.startsAt) : b.e.startsAt.localeCompare(a.e.startsAt)));
  const count = (t: Tab) => mine.filter((x) => groupOf(x) === t).length;
  const ticketEvent = ticket && events.find((e) => e.id === ticket.eventId);

  return (
    <div className="mk-wrap mk-pad"><div className="mk-profile">
      <aside className="mk-card mk-profile-card">
        <Avatar name={me.name} large />
        <h2 style={{ marginBottom: 2 }}>{me.name}</h2>
        <p className="mk-muted mk-small">{me.email}</p>
        <div className="mk-profile-stats">
          <div><strong>{count("upcoming")}</strong><span>Sắp tới</span></div>
          <div><strong>{count("attended")}</strong><span>Đã tham dự</span></div>
          <div><strong>{count("cancelled")}</strong><span>Đã hủy</span></div>
        </div>
        <dl className="mk-dl">
          <div><dt>Mã sinh viên</dt><dd>{me.studentId || "—"}</dd></div>
          <div><dt>Khoa</dt><dd>{me.faculty || "—"}</dd></div>
          <div><dt>Điện thoại</dt><dd>{me.phone || "—"}</dd></div>
          <div><dt>Tham gia từ</dt><dd>{me.joinedAt.split("-").reverse().join("/")}</dd></div>
        </dl>
        <div style={{ display: "grid", gap: 8, marginTop: 16 }}>
          <button type="button" className="mk-btn ghost" onClick={() => setEditing(true)}>Sửa hồ sơ</button>
          <button type="button" className="mk-btn ghost" onClick={() => { logout(); router.push("/mock"); }}>Đăng xuất</button>
        </div>
      </aside>

      <section className="mk-card">
        <div className="mk-card-head"><div><h1 style={{ fontSize: "2.2rem" }}>Sự kiện của tôi</h1><p className="mk-muted mk-small" style={{ margin: 0 }}>Mọi sự kiện bạn đã đăng ký, kèm mã tham dự và trạng thái.</p></div><Link className="mk-pill-btn" href="/mock">Tìm thêm sự kiện</Link></div>
        <div className="mk-tabs" role="tablist">{TABS.map((t) => <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}<span className="count">{count(t.id)}</span></button>)}</div>
        {shown.length ? <div className="mk-my-list">{shown.map(({ r, e }) => (
          <article className="mk-my-item" key={r.id}>
            <Cover event={e} size="sm" />
            <div>
              <h3><Link href={`/mock/events/${e.slug}`}>{e.title}</Link></h3>
              <p className="mk-muted mk-small" style={{ margin: 0 }}>🕒 {fmtRange(e)}</p>
              <p className="mk-muted mk-small" style={{ margin: "2px 0 6px" }}>📍 {e.location}</p>
              <div className="mk-row-tags" style={{ margin: 0 }}><RegBadge status={r.status} /><span className="mk-code">{r.code}</span>{r.checkedAt && <span className="mk-small mk-muted">Check-in {fmtDateTime(r.checkedAt)}</span>}</div>
            </div>
            <div className="mk-my-actions">
              {r.status !== "cancelled" && <button type="button" className="mk-btn sm" onClick={() => setTicket(r)}>Xem vé</button>}
              {tab === "upcoming" && <button type="button" className="mk-btn danger-ghost sm" onClick={() => setCancelling(r)}>Hủy</button>}
              {tab === "attended" && <button type="button" className="mk-btn ghost sm" onClick={() => notify("Đã gửi đánh giá — bản mẫu", "info")}>Đánh giá</button>}
              {tab === "cancelled" && <Link className="mk-btn ghost sm" href={`/mock/events/${e.slug}`}>Xem sự kiện</Link>}
            </div>
          </article>
        ))}</div> : <Empty icon="📭" title="Chưa có sự kiện nào ở đây"><Link href="/mock">Khám phá sự kiện</Link></Empty>}
      </section>

      <Modal open={!!ticket} title="Vé tham dự" onClose={() => setTicket(null)}>
        {ticket && ticketEvent && <div className="mk-modal-body" style={{ textAlign: "center" }}>
          <h3>{ticketEvent.title}</h3>
          <p className="mk-muted mk-small">{fmtRange(ticketEvent)} · {ticketEvent.location}</p>
          <div className="mk-ticket"><span className="mk-small mk-muted">Mã tham dự</span><strong style={{ fontSize: "2.25rem" }}>{ticket.code}</strong><span className="mk-small mk-muted">{me.name}</span></div>
          <p className="mk-small mk-muted">Đọc mã này cho Ban tổ chức khi check-in. (Sau này có thể thay bằng QR.)</p>
        </div>}
      </Modal>
      <Modal open={!!cancelling} title="Hủy đăng ký?" onClose={() => setCancelling(null)}>
        <div className="mk-modal-body"><p>Bạn sẽ mất chỗ đã giữ. Có thể đăng ký lại nếu sự kiện còn chỗ và còn hạn.</p></div>
        <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setCancelling(null)}>Giữ đăng ký</button><button type="button" className="mk-btn danger" onClick={() => { if (cancelling) cancel(cancelling.id); setCancelling(null); notify("Đã hủy đăng ký", "info"); }}>Hủy đăng ký</button></div>
      </Modal>
      <Modal open={editing} title="Sửa hồ sơ" onClose={() => setEditing(false)}>
        <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); updateProfile({ name: String(fd.get("name")), phone: String(fd.get("phone")), studentId: String(fd.get("studentId")), faculty: String(fd.get("faculty")) }); setEditing(false); notify("Đã lưu hồ sơ"); }}>
          <div className="mk-modal-body">
            <div className="mk-field"><label htmlFor="p-name">Họ và tên</label><input id="p-name" name="name" required defaultValue={me.name} /></div>
            <div className="mk-grid2">
              <div className="mk-field"><label htmlFor="p-phone">Số điện thoại</label><input id="p-phone" name="phone" defaultValue={me.phone} /></div>
              <div className="mk-field"><label htmlFor="p-sid">Mã sinh viên</label><input id="p-sid" name="studentId" defaultValue={me.studentId} /></div>
            </div>
            <div className="mk-field"><label htmlFor="p-fac">Khoa</label><input id="p-fac" name="faculty" defaultValue={me.faculty} /></div>
          </div>
          <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setEditing(false)}>Hủy</button><button className="mk-btn">Lưu</button></div>
        </form>
      </Modal>
    </div></div>
  );
}
