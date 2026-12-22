"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FORMAT_LABEL, PERMISSIONS, type GuestRole, type GuestStatus, type MockEvent, type RegStatus } from "../../../../../src/mock/data";
import { activeCount, fmtDateTime, fmtRange, phaseOf } from "../../../../../src/mock/format";
import { useMock } from "../../../../../src/mock/store";
import { Avatar, Capacity, Cover, Empty, Modal, PhasePill, RegBadge, RegStatePill } from "../../../../../src/mock/ui";

type Tab = "overview" | "regs" | "checkin" | "guests" | "team" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Tổng quan" }, { id: "regs", label: "Người đăng ký" }, { id: "checkin", label: "Check-in" },
  { id: "guests", label: "Khách mời" }, { id: "team", label: "Ban tổ chức" }, { id: "settings", label: "Cài đặt" },
];

export default function BtcEventPage() {
  const { slug } = useParams<{ slug: string }>();
  const { events, regs } = useMock();
  const [tab, setTab] = useState<Tab>("overview");
  const event = events.find((e) => e.slug === slug);
  if (!event) return <div className="mk-card"><Empty title="Không tìm thấy sự kiện"><Link href="/mock/btc/events">Về danh sách sự kiện</Link></Empty></div>;
  const evRegs = regs.filter((r) => r.eventId === event.id);
  const counts: Partial<Record<Tab, number>> = { regs: evRegs.length, guests: event.guests.length, team: event.team.length };

  return (
    <>
      <div className="mk-breadcrumb"><Link href="/mock/btc/events">Sự kiện</Link> / <span>{event.title}</span></div>
      <div className="mk-event-head">
        <Cover event={event} size="sm" />
        <div>
          <div className="mk-row-tags" style={{ margin: 0 }}><PhasePill event={event} /><RegStatePill event={event} /><span className="mk-tag ghost">{FORMAT_LABEL[event.format]}</span></div>
          <h1>{event.title}</h1>
          <p className="mk-muted mk-small" style={{ margin: 0 }}>🕒 {fmtRange(event)} · 📍 {event.location}</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {event.published && <Link className="mk-btn ghost" href={`/mock/events/${event.slug}`} target="_blank">Xem trang công khai ↗</Link>}
          <Link className="mk-btn" href={`/mock/btc/events/${event.slug}/edit`}>✏️ Chỉnh sửa</Link>
        </div>
      </div>
      <div className="mk-tabs" role="tablist" style={{ marginTop: 16 }}>{TABS.map((t) => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}{counts[t.id] !== undefined && <span className="count">{counts[t.id]}</span>}</button>)}</div>
      {tab === "overview" && <Overview event={event} go={setTab} />}
      {tab === "regs" && <Registrations event={event} />}
      {tab === "checkin" && <CheckIn event={event} />}
      {tab === "guests" && <Guests event={event} />}
      {tab === "team" && <Team event={event} />}
      {tab === "settings" && <Settings event={event} />}
    </>
  );
}

function Overview({ event, go }: { event: MockEvent; go: (t: Tab) => void }) {
  const { regs } = useMock();
  const evRegs = regs.filter((r) => r.eventId === event.id);
  const n = activeCount(event.id, regs);
  const checked = evRegs.filter((r) => r.status === "checked").length;
  const cancelled = evRegs.filter((r) => r.status === "cancelled").length;
  const checks = [
    { ok: !!event.description, label: "Có phần giới thiệu" },
    { ok: event.guests.length > 0, label: "Có diễn giả / khách mời" },
    { ok: event.agenda.length > 0, label: "Có lịch trình" },
    { ok: !!event.contactEmail, label: "Có thông tin liên hệ" },
    { ok: event.team.length > 1, label: "Đã phân công cộng tác viên" },
    { ok: event.published, label: "Đã công bố" },
  ];
  return (
    <>
      <div className="mk-stats">
        <div className="mk-card mk-stat"><span className="mk-stat-ic">📝</span><div><strong>{n}</strong><span>Đăng ký còn hiệu lực</span></div></div>
        <div className="mk-card mk-stat"><span className="mk-stat-ic">🎟️</span><div><strong>{event.capacity === null ? "∞" : Math.max(0, event.capacity - n)}</strong><span>Chỗ còn trống</span></div></div>
        <div className="mk-card mk-stat"><span className="mk-stat-ic">✅</span><div><strong>{checked}</strong><span>Đã check-in</span></div></div>
        <div className="mk-card mk-stat"><span className="mk-stat-ic">↩️</span><div><strong>{cancelled}</strong><span>Đã hủy</span></div></div>
      </div>
      <div className="mk-overview">
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section className="mk-card"><h2>Giới thiệu</h2><p className="mk-desc">{event.description || <span className="mk-muted">Chưa có.</span>}</p><Capacity event={event} /></section>
          <section className="mk-card"><div className="mk-card-head"><h2>Lịch trình</h2><Link className="mk-small" href={`/mock/btc/events/${event.slug}/edit#agenda`}>Sửa</Link></div>
            {event.agenda.length ? <ol className="mk-agenda">{event.agenda.map((a) => <li key={a.id}><time>{a.start} – {a.end}</time><div><strong>{a.title}</strong>{a.note && <span>{a.note}</span>}</div></li>)}</ol> : <p className="mk-muted">Chưa có lịch trình.</p>}
          </section>
        </div>
        <div style={{ display: "grid", gap: 20, alignContent: "start" }}>
          <section className="mk-card"><h2>Mức độ hoàn thiện</h2><ul className="mk-checklist">{checks.map((c, i) => <li key={c.label} className={c.ok ? "" : "todo"}><b>{c.ok ? "✓" : i + 1}</b>{c.label}</li>)}</ul></section>
          <section className="mk-card"><h2>Thông tin</h2>
            <dl className="mk-dl">
              <div><dt>Thể loại</dt><dd>{event.category}</dd></div>
              <div><dt>Địa chỉ</dt><dd>{event.address || "—"}</dd></div>
              {event.onlineUrl && <div><dt>Link online</dt><dd>{event.onlineUrl}</dd></div>}
              <div><dt>Hạn đăng ký</dt><dd>{fmtDateTime(event.deadline)}</dd></div>
              <div><dt>Đối tượng</dt><dd>{event.audience}</dd></div>
              <div><dt>Đơn vị</dt><dd>{event.organizer}</dd></div>
              <div><dt>Liên hệ</dt><dd>{event.contactName}<br />{event.contactEmail}<br />{event.contactPhone}</dd></div>
            </dl>
          </section>
          <section className="mk-card"><h2>Thao tác nhanh</h2><div style={{ display: "grid", gap: 8 }}>
            <button type="button" className="mk-btn ghost" onClick={() => go("checkin")}>✅ Mở màn hình check-in</button>
            <button type="button" className="mk-btn ghost" onClick={() => go("regs")}>📋 Xem danh sách đăng ký</button>
            <button type="button" className="mk-btn ghost" onClick={() => go("guests")}>🎤 Quản lý khách mời</button>
          </div></section>
        </div>
      </div>
    </>
  );
}

function Registrations({ event }: { event: MockEvent }) {
  const { regs, users, setRegStatus, notify } = useMock();
  const [q, setQ] = useState("");
  const [f, setF] = useState<RegStatus | "all">("all");
  const rows = regs.filter((r) => r.eventId === event.id).map((r) => ({ r, u: users.find((u) => u.id === r.userId)! })).filter((x) => x.u);
  const shown = rows.filter((x) => f === "all" || x.r.status === f).filter(({ r, u }) => !q.trim() || `${u.name} ${u.email} ${r.code} ${u.studentId ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.r.createdAt.localeCompare(a.r.createdAt));
  const c = (s: RegStatus | "all") => (s === "all" ? rows.length : rows.filter((x) => x.r.status === s).length);
  return (
    <section className="mk-card mk-table-card">
      <div className="mk-table-tools">
        <input aria-label="Tìm người đăng ký" placeholder="🔎 Tên, email, MSSV hoặc mã…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mk-seg" role="group" aria-label="Lọc trạng thái">{([["all", "Tất cả"], ["registered", "Đã đăng ký"], ["checked", "Đã tham dự"], ["cancelled", "Đã hủy"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={f === v} onClick={() => setF(v)}>{l} ({c(v)})</button>)}</div>
        <button type="button" className="mk-btn ghost sm" onClick={() => notify(`Đã xuất ${shown.length} dòng ra CSV — bản mẫu`, "info")}>⬇ Xuất CSV</button>
      </div>
      {shown.length ? <div className="mk-table-wrap"><table className="mk-table">
        <thead><tr><th>Người đăng ký</th><th>MSSV / Khoa</th><th>Mã</th><th>Đăng ký lúc</th><th>Trạng thái</th><th aria-label="Thao tác" /></tr></thead>
        <tbody>{shown.slice(0, 50).map(({ r, u }, i) => <tr key={r.id}>
          <td><div className="mk-cell-main" style={{ minWidth: 200 }}><Avatar name={u.name} tone={i} /><div><strong>{u.name}</strong><span>{u.email}</span></div></div></td>
          <td><span className="mk-small">{u.studentId ?? "—"}</span><br /><span className="mk-small mk-muted">{u.faculty ?? ""}</span></td>
          <td><span className="mk-code">{r.code}</span></td>
          <td className="mk-small">{fmtDateTime(r.createdAt)}</td>
          <td><RegBadge status={r.status} /></td>
          <td><div className="mk-row-actions">
            {r.status === "registered" && <button type="button" className="mk-btn sm" onClick={() => { setRegStatus(r.id, "checked"); notify(`Đã check-in ${u.name}`); }}>Check-in</button>}
            {r.status === "checked" && <button type="button" className="mk-btn ghost sm" onClick={() => { setRegStatus(r.id, "registered"); notify(`Đã hoàn tác check-in của ${u.name}`, "info"); }}>Hoàn tác</button>}
          </div></td>
        </tr>)}</tbody>
      </table></div> : <Empty icon="🔍" title={rows.length ? "Không ai khớp bộ lọc" : "Chưa có người đăng ký"} />}
      <div className="mk-table-foot"><span>Hiển thị {Math.min(50, shown.length)} / {shown.length} người</span><span>Trang 1</span></div>
    </section>
  );
}

function CheckIn({ event }: { event: MockEvent }) {
  const { regs, users, setRegStatus, notify } = useMock();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<string | null>(null);
  const [miss, setMiss] = useState(false);
  const evRegs = regs.filter((r) => r.eventId === event.id);
  const reg = evRegs.find((r) => r.id === found);
  const u = reg && users.find((x) => x.id === reg.userId);
  const recent = evRegs.filter((r) => r.status === "checked").sort((a, b) => (b.checkedAt ?? "").localeCompare(a.checkedAt ?? "")).slice(0, 8);
  const n = evRegs.filter((r) => r.status !== "cancelled").length; const done = evRegs.filter((r) => r.status === "checked").length;
  return (
    <div className="mk-overview">
      <section className="mk-card">
        <h2>Đối chiếu tại cửa</h2>
        <p className="mk-muted mk-small">Nhập mã tham dự (VD: FRC-1037), email hoặc MSSV. Sau này có thể thêm quét QR.</p>
        <form style={{ display: "flex", gap: 8 }} onSubmit={(e) => {
          e.preventDefault();
          const k = q.trim().toLowerCase();
          const r = evRegs.find((x) => { const uu = users.find((y) => y.id === x.userId); return x.code.toLowerCase() === k || uu?.email === k || uu?.studentId?.toLowerCase() === k; });
          setFound(r?.id ?? null); setMiss(!r);
        }}><input aria-label="Mã, email hoặc MSSV" value={q} onChange={(e) => setQ(e.target.value)} placeholder="FRC-…" autoFocus /><button className="mk-btn">Tìm</button></form>
        {miss && <div className="mk-banner" style={{ marginTop: 16, background: "var(--mk-red-s)", color: "var(--mk-red)" }}>Không tìm thấy người đăng ký này trong sự kiện.</div>}
        {reg && u && <div className="mk-ticket" style={{ textAlign: "left", marginTop: 16, display: "flex", gap: 14, alignItems: "center" }}>
          <Avatar name={u.name} large /><div style={{ flex: 1 }}><strong style={{ fontSize: "1.125rem", letterSpacing: 0, color: "var(--mk-ink)" }}>{u.name}</strong><span className="mk-small mk-muted">{u.email} · {u.studentId ?? "—"} · <span className="mk-code">{reg.code}</span></span><div style={{ marginTop: 6 }}><RegBadge status={reg.status} /></div></div>
          {reg.status === "registered" && <button type="button" className="mk-btn orange" onClick={() => { setRegStatus(reg.id, "checked"); notify(`Đã check-in ${u.name}`); setQ(""); }}>Xác nhận có mặt</button>}
          {reg.status === "checked" && <span className="mk-small mk-muted">Đã check-in lúc {fmtDateTime(reg.checkedAt!)}</span>}
          {reg.status === "cancelled" && <span className="mk-small" style={{ color: "var(--mk-red)" }}>Người này đã hủy đăng ký</span>}
        </div>}
      </section>
      <section className="mk-card">
        <h2>Tiến độ</h2>
        <p style={{ fontSize: "2rem", fontWeight: 700, margin: 0 }}>{done}<span className="mk-muted" style={{ fontSize: "1rem" }}> / {n} có mặt</span></p>
        <div className="mk-bar" style={{ margin: "8px 0 16px" }}><span style={{ width: `${n ? (done / n) * 100 : 0}%` }} /></div>
        <h3>Check-in gần nhất</h3>
        <ul className="mk-list">{recent.map((r, i) => { const x = users.find((y) => y.id === r.userId)!; return <li key={r.id}><Avatar name={x.name} tone={i} /><div><strong>{x.name}</strong><span>{r.code}</span></div><span className="mk-small mk-muted">{r.checkedAt ? fmtDateTime(r.checkedAt).split(" · ")[0] : ""}</span></li>; })}</ul>
        {!recent.length && <p className="mk-muted mk-small">Chưa ai check-in.</p>}
      </section>
    </div>
  );
}

const GUEST_STATUS: Record<GuestStatus, string> = { invited: "Đã mời, chờ phản hồi", confirmed: "Đã xác nhận", declined: "Từ chối" };
function Guests({ event }: { event: MockEvent }) {
  const { patchEvent, notify } = useMock();
  const [adding, setAdding] = useState(false);
  const setGuests = (guests: MockEvent["guests"]) => patchEvent(event.id, { guests });
  return (
    <section className="mk-card mk-table-card">
      <div className="mk-table-tools"><div><strong>Diễn giả & khách mời</strong><p className="mk-small mk-muted" style={{ margin: 0 }}>Người có trạng thái “Đã xác nhận” và “Đã mời” hiện trên trang công khai.</p></div>
        <div style={{ display: "flex", gap: 8 }}><button type="button" className="mk-btn ghost sm" onClick={() => notify("Đã gửi lại thư mời tới người chưa phản hồi — bản mẫu", "info")}>✉ Nhắc người chưa phản hồi</button><button type="button" className="mk-btn sm" onClick={() => setAdding(true)}>+ Mời khách</button></div></div>
      {event.guests.length ? <div className="mk-table-wrap"><table className="mk-table">
        <thead><tr><th>Họ tên</th><th>Chức danh / Đơn vị</th><th>Vai trò</th><th>Email</th><th>Trạng thái</th><th aria-label="Thao tác" /></tr></thead>
        <tbody>{event.guests.map((g, i) => <tr key={g.id}>
          <td><div className="mk-cell-main" style={{ minWidth: 180 }}><Avatar name={g.name} tone={i} /><strong>{g.name}</strong></div></td>
          <td className="mk-small">{g.title}<br /><span className="mk-muted">{g.org}</span></td>
          <td><span className="mk-tag">{g.role}</span></td>
          <td className="mk-small">{g.email ?? "—"}</td>
          <td><select aria-label={`Trạng thái của ${g.name}`} value={g.status} style={{ minHeight: 32, padding: "4px 8px", fontSize: ".8125rem", width: "auto" }} onChange={(e) => setGuests(event.guests.map((x) => (x.id === g.id ? { ...x, status: e.target.value as GuestStatus } : x)))}>{(Object.keys(GUEST_STATUS) as GuestStatus[]).map((s) => <option key={s} value={s}>{GUEST_STATUS[s]}</option>)}</select></td>
          <td><div className="mk-row-actions"><button type="button" className="mk-icon-btn" aria-label={`Xóa ${g.name}`} onClick={() => { setGuests(event.guests.filter((x) => x.id !== g.id)); notify(`Đã xóa ${g.name}`, "info"); }}>🗑</button></div></td>
        </tr>)}</tbody>
      </table></div> : <Empty icon="🎤" title="Chưa có khách mời"><button type="button" className="mk-btn" onClick={() => setAdding(true)}>+ Mời khách</button></Empty>}
      <Modal open={adding} title="Mời khách" onClose={() => setAdding(false)}>
        <form onSubmit={(e) => {
          e.preventDefault(); const fd = new FormData(e.currentTarget);
          setGuests([...event.guests, { id: `g-${event.guests.length + 1}-${Date.now()}`, name: String(fd.get("name")), title: String(fd.get("title")), org: String(fd.get("org")), email: String(fd.get("email")), role: fd.get("role") as GuestRole, status: "invited" }]);
          setAdding(false); notify("Đã thêm và gửi thư mời");
        }}>
          <div className="mk-modal-body">
            <div className="mk-field"><label htmlFor="ng-name">Họ tên *</label><input id="ng-name" name="name" required /></div>
            <div className="mk-grid2"><div className="mk-field"><label htmlFor="ng-title">Chức danh</label><input id="ng-title" name="title" /></div><div className="mk-field"><label htmlFor="ng-org">Đơn vị</label><input id="ng-org" name="org" /></div></div>
            <div className="mk-grid2"><div className="mk-field"><label htmlFor="ng-email">Email nhận thư mời</label><input id="ng-email" name="email" type="email" /></div><div className="mk-field"><label htmlFor="ng-role">Vai trò</label><select id="ng-role" name="role">{["Diễn giả", "Khách mời", "MC", "Giám khảo"].map((r) => <option key={r}>{r}</option>)}</select></div></div>
          </div>
          <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setAdding(false)}>Hủy</button><button className="mk-btn">Gửi lời mời</button></div>
        </form>
      </Modal>
    </section>
  );
}

function Team({ event }: { event: MockEvent }) {
  const { users, patchEvent, notify } = useMock();
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState("");
  const [perms, setPerms] = useState<string[]>(["read", "check_in"]);
  const staff = users.filter((u) => u.role !== "participant" && !u.locked);
  const free = staff.filter((u) => !event.team.some((t) => t.userId === u.id));
  return (
    <section className="mk-card">
      <div className="mk-card-head"><div><h2 style={{ margin: 0 }}>Ban tổ chức sự kiện</h2><p className="mk-small mk-muted" style={{ margin: 0 }}>Phân công người và quyền cho riêng sự kiện này.</p></div><button type="button" className="mk-btn sm" disabled={!free.length} onClick={() => { setPick(free[0]?.id ?? ""); setAdding(true); }}>+ Thêm người</button></div>
      <div className="mk-team-list">{event.team.map((t, i) => { const u = users.find((x) => x.id === t.userId); if (!u) return null; return (
        <div className="mk-team-row" key={t.userId}><Avatar name={u.name} tone={i + 1} /><div><strong>{u.name}</strong><span>{u.email} · {u.role === "organizer" ? "Ban tổ chức" : "Cộng tác viên"}</span></div>
          <button type="button" className="mk-btn danger-ghost sm" onClick={() => { patchEvent(event.id, { team: event.team.filter((x) => x.userId !== t.userId) }); notify(`Đã gỡ ${u.name}`, "info"); }}>Gỡ</button>
          <div className="mk-perms">{PERMISSIONS.filter((p) => t.permissions.includes(p.id)).map((p) => <span key={p.id} className="mk-tag">{p.label}</span>)}</div></div>); })}</div>
      <Modal open={adding} title="Thêm người vào ban tổ chức" onClose={() => setAdding(false)}>
        <div className="mk-modal-body">
          <div className="mk-field"><label htmlFor="tm-user">Thành viên</label><select id="tm-user" value={pick} onChange={(e) => setPick(e.target.value)}>{free.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}</select><p className="hint">Chỉ hiện tài khoản Ban tổ chức/Cộng tác viên chưa bị khóa. Thêm tài khoản mới ở trang Người dùng.</p></div>
          <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="mk-small" style={{ fontWeight: 600, marginBottom: 8 }}>Quyền trong sự kiện</legend><div style={{ display: "grid", gap: 8 }}>{PERMISSIONS.map((p) => <label key={p.id} className="mk-check"><input type="checkbox" disabled={p.id === "read"} checked={perms.includes(p.id)} onChange={(e) => setPerms(e.target.checked ? [...perms, p.id] : perms.filter((x) => x !== p.id))} />{p.label}</label>)}</div></fieldset>
        </div>
        <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setAdding(false)}>Hủy</button><button type="button" className="mk-btn" onClick={() => { patchEvent(event.id, { team: [...event.team, { userId: pick, permissions: perms }] }); setAdding(false); notify("Đã phân công"); }}>Thêm</button></div>
      </Modal>
    </section>
  );
}

function Settings({ event }: { event: MockEvent }) {
  const { patchEvent, deleteEvent, notify } = useMock();
  const router = useRouter();
  const [confirm, setConfirm] = useState<"cancel" | "delete" | null>(null);
  const ended = phaseOf(event) === "ended";
  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 760 }}>
      <section className="mk-card">
        <h2>Hiển thị & đăng ký</h2>
        <div className="mk-setting"><div><strong>Công bố sự kiện</strong><p>Hiện trên trang danh sách công khai.</p></div><button type="button" role="switch" className="mk-switch" aria-checked={event.published} aria-label="Công bố sự kiện" onClick={() => { patchEvent(event.id, { published: !event.published }); notify(event.published ? "Đã chuyển về bản nháp" : "Đã công bố", "info"); }} /></div>
        <div className="mk-setting"><div><strong>Nhận đăng ký</strong><p>Tắt để tạm dừng, người đã đăng ký vẫn giữ chỗ.</p></div><button type="button" role="switch" className="mk-switch" aria-checked={event.registrationOpen} aria-label="Nhận đăng ký" disabled={ended} onClick={() => { patchEvent(event.id, { registrationOpen: !event.registrationOpen }); notify(event.registrationOpen ? "Đã đóng đăng ký" : "Đã mở đăng ký", "info"); }} /></div>
        <div className="mk-setting"><div><strong>Nhân bản sự kiện</strong><p>Tạo bản nháp mới với cùng thông tin.</p></div><button type="button" className="mk-btn ghost sm" onClick={() => notify("Đã tạo bản sao — bản mẫu", "info")}>Nhân bản</button></div>
      </section>
      <section className="mk-card mk-danger-zone">
        <h2 style={{ color: "var(--mk-red)" }}>Vùng nguy hiểm</h2>
        <div className="mk-setting"><div><strong>Hủy sự kiện</strong><p>Giữ dữ liệu, báo cho người đã đăng ký là sự kiện bị hủy.</p></div><button type="button" className="mk-btn danger-ghost sm" disabled={event.cancelled} onClick={() => setConfirm("cancel")}>{event.cancelled ? "Đã hủy" : "Hủy sự kiện"}</button></div>
        <div className="mk-setting"><div><strong>Xóa sự kiện</strong><p>Xóa vĩnh viễn sự kiện và toàn bộ đăng ký. Không thể hoàn tác.</p></div><button type="button" className="mk-btn danger sm" onClick={() => setConfirm("delete")}>Xóa</button></div>
      </section>
      <Modal open={!!confirm} title={confirm === "delete" ? "Xóa vĩnh viễn?" : "Hủy sự kiện?"} onClose={() => setConfirm(null)}>
        <div className="mk-modal-body"><p>{confirm === "delete" ? `Sự kiện “${event.title}” và mọi đăng ký sẽ bị xóa, không thể khôi phục.` : `Người đã đăng ký “${event.title}” sẽ nhận thông báo hủy. Bạn vẫn xem được dữ liệu.`}</p></div>
        <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setConfirm(null)}>Quay lại</button><button type="button" className="mk-btn danger" onClick={() => {
          if (confirm === "delete") { deleteEvent(event.id); notify("Đã xóa sự kiện", "danger"); router.push("/mock/btc/events"); }
          else { patchEvent(event.id, { cancelled: true, registrationOpen: false }); notify("Đã hủy sự kiện", "danger"); }
          setConfirm(null);
        }}>{confirm === "delete" ? "Xóa vĩnh viễn" : "Hủy sự kiện"}</button></div>
      </Modal>
    </div>
  );
}
