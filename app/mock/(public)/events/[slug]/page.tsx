"use client";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useState } from "react";
import { FORMAT_LABEL } from "../../../../../src/mock/data";
import { fmtDateTime, fmtRange, regStateOf } from "../../../../../src/mock/format";
import { useMock } from "../../../../../src/mock/store";
import { Avatar, Capacity, Cover, Empty, Modal, PhasePill, RegBadge, RegStatePill, Sticker } from "../../../../../src/mock/ui";

export default function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const path = usePathname();
  const { events, regs, me, register, cancel, notify, updateProfile } = useMock();
  const [confirmReg, setConfirmReg] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [agree, setAgree] = useState(false);
  const event = events.find((e) => e.slug === slug);

  if (!event || !event.published) return <div className="mk-card"><Empty icon="🗓️" title="Không tìm thấy sự kiện"><p>Sự kiện có thể đã bị gỡ hoặc chưa công bố. <Link href="/mock">Về danh sách sự kiện</Link></p></Empty></div>;

  const mine = me ? regs.find((r) => r.eventId === event.id && r.userId === me.id) : undefined;
  const active = mine && mine.status !== "cancelled";
  const state = regStateOf(event, regs);
  const guests = event.guests.filter((g) => g.status !== "declined");

  return (
    <div className="mk-wrap mk-pad">
      <div className="mk-breadcrumb"><Link href="/mock">Sự kiện</Link> / {event.category} / <span>{event.title}</span></div>
      <section className="mk-detail-hero">
        <div className="mk-detail-hero-copy">
          <div className="mk-row-tags"><PhasePill event={event} /><span className="mk-tag">{event.category}</span><span className="mk-tag ghost">{FORMAT_LABEL[event.format]}</span>{event.tags.map((t) => <span key={t} className="mk-tag ghost">#{t}</span>)}</div>
          <h1>{event.title}</h1>
          <p>{event.summary}</p>
          <p><strong style={{ color: "#fff" }}>🗓 {fmtRange(event)}</strong><br />📍 {event.location}</p>
        </div>
        <div className="mk-detail-hero-art"><Cover event={event} size="lg" /></div>
        <Sticker tone="yellow" rotate={-12} className="mk-detail-s1">{event.format === "online" ? "XEM TẠI NHÀ" : "ĐI CÙNG NHAU"}</Sticker>
        <Sticker tone="orange" rotate={10} className="mk-detail-s2">{event.capacity ? `${event.capacity} CHỖ` : "KHÔNG GIỚI HẠN"}</Sticker>
      </section>
      <div className="mk-detail">
        <div className="mk-detail-main">
          <section className="mk-card">
            <h2>Giới thiệu</h2>
            <p className="mk-desc">{event.description}</p>
            <h2 style={{ marginTop: 18 }}>Đối tượng tham gia</h2>
            <p>{event.audience}</p>
          </section>

          <section className="mk-card">
            <div className="mk-card-head"><h2>Diễn giả & khách mời</h2><span className="mk-muted mk-small">{guests.length} người</span></div>
            {guests.length ? <div className="mk-guests">{guests.map((g, i) => (
              <div className="mk-guest" key={g.id}><Avatar name={g.name} tone={i} /><div><strong>{g.name}</strong><span>{g.title} · {g.org}</span><br /><span className="mk-tag">{g.role}</span></div></div>
            ))}</div> : <p className="mk-muted">Ban tổ chức sẽ cập nhật sau.</p>}
          </section>

          <section className="mk-card">
            <h2>Lịch trình</h2>
            {event.agenda.length ? <ol className="mk-agenda">{event.agenda.map((a) => (
              <li key={a.id}><time>{a.start} – {a.end}</time><div><strong>{a.title}</strong>{a.note && <span>{a.note}</span>}</div></li>
            ))}</ol> : <p className="mk-muted">Chưa có lịch trình chi tiết.</p>}
          </section>
        </div>

        <aside className="mk-aside">
          <div className="mk-reg-ticket"><section className="mk-ticket-paper">
            {active && mine ? <>
              <h2>Bạn đã đăng ký 🎉</h2>
              <RegBadge status={mine.status} />
              <div className="mk-ticket"><span className="mk-small mk-muted">Mã tham dự</span><strong>{mine.code}</strong><span className="mk-small mk-muted">Đưa mã này cho Ban tổ chức khi check-in</span></div>
              <p className="mk-small mk-muted">Đăng ký lúc {fmtDateTime(mine.createdAt)}</p>
              <Link className="mk-pill-btn ghost block" href="/mock/me">Xem tại Sự kiện của tôi</Link>
              {mine.status === "registered" && <button type="button" className="mk-btn danger-ghost block" style={{ marginTop: 8 }} onClick={() => setConfirmCancel(true)}>Hủy đăng ký</button>}
            </> : <>
              <h2>Đăng ký tham gia</h2>
              <RegStatePill event={event} />
              <Capacity event={event} />
              {state === "open" ? (me
                ? <button type="button" className="mk-pill-btn orange big block" onClick={() => { setAgree(false); setConfirmReg(true); }}>{mine ? "Đăng ký lại" : "Đăng ký ngay"}</button>
                : <Link className="mk-pill-btn orange big block" href={`/mock/login?next=${encodeURIComponent(path)}`}>Đăng nhập để đăng ký</Link>)
                : <button type="button" className="mk-btn block" disabled>Không thể đăng ký</button>}
              <p className="mk-small mk-muted" style={{ marginTop: 10 }}>Hạn đăng ký: {fmtDateTime(event.deadline)}</p>
            </>}
            <div className="mk-ticket-brand" aria-hidden>FORCE</div>
          </section></div>

          <section className="mk-card">
            <ul className="mk-info">
              <li><span className="mk-info-ic">🗓️</span><div><strong>Thời gian</strong><span>{fmtRange(event)}</span></div></li>
              <li><span className="mk-info-ic">📍</span><div><strong>{event.location}</strong><span>{event.address}</span></div></li>
              {event.format !== "offline" && <li><span className="mk-info-ic">💻</span><div><strong>Link trực tuyến</strong><span>{active ? event.onlineUrl : "Hiện sau khi đăng ký"}</span></div></li>}
              <li><span className="mk-info-ic">🏛️</span><div><strong>Đơn vị tổ chức</strong><span>{event.organizer}</span></div></li>
              <li><span className="mk-info-ic">☎️</span><div><strong>Liên hệ: {event.contactName}</strong><span>{event.contactEmail} · {event.contactPhone}</span></div></li>
            </ul>
          </section>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="mk-btn ghost" style={{ flex: 1 }} onClick={() => notify("Đã tải tệp lịch (.ics) — bản mẫu", "info")}>＋ Thêm vào lịch</button>
            <button type="button" className="mk-btn ghost" style={{ flex: 1 }} onClick={() => notify("Đã sao chép liên kết sự kiện", "info")}>🔗 Chia sẻ</button>
          </div>
        </aside>
      </div>

      <Modal open={confirmReg} title="Xác nhận đăng ký" onClose={() => setConfirmReg(false)}>
        {me && <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          updateProfile({ name: String(fd.get("name")), phone: String(fd.get("phone")), studentId: String(fd.get("studentId")) });
          register(event.id); setConfirmReg(false); notify("Đăng ký thành công! Mã tham dự đã được lưu ở trang cá nhân.");
        }}>
          <div className="mk-modal-body">
            <p className="mk-muted mk-small">Thông tin lấy từ hồ sơ của bạn, sửa nếu cần.</p>
            <div className="mk-field"><label htmlFor="r-name">Họ và tên</label><input id="r-name" name="name" required defaultValue={me.name} /></div>
            <div className="mk-grid2">
              <div className="mk-field"><label htmlFor="r-email">Email</label><input id="r-email" value={me.email} readOnly /></div>
              <div className="mk-field"><label htmlFor="r-phone">Số điện thoại</label><input id="r-phone" name="phone" defaultValue={me.phone} /></div>
            </div>
            <div className="mk-field"><label htmlFor="r-sid">Mã sinh viên <span className="mk-muted">(không bắt buộc)</span></label><input id="r-sid" name="studentId" defaultValue={me.studentId} /></div>
            <label className="mk-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> Tôi đồng ý cho Ban tổ chức dùng thông tin này để quản lý sự kiện.</label>
          </div>
          <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setConfirmReg(false)}>Để sau</button><button className="mk-btn orange" disabled={!agree}>Xác nhận đăng ký</button></div>
        </form>}
      </Modal>

      <Modal open={confirmCancel} title="Hủy đăng ký?" onClose={() => setConfirmCancel(false)}>
        <div className="mk-modal-body"><p>Bạn sẽ không còn giữ chỗ trong <strong>{event.title}</strong>. Nếu còn chỗ và còn hạn, bạn có thể đăng ký lại.</p></div>
        <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setConfirmCancel(false)}>Giữ đăng ký</button><button type="button" className="mk-btn danger" onClick={() => { if (mine) cancel(mine.id); setConfirmCancel(false); notify("Đã hủy đăng ký", "info"); }}>Hủy đăng ký</button></div>
      </Modal>
    </div>
  );
}
