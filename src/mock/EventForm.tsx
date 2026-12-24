"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES, FORMAT_LABEL, type EventCategory, type EventFormat, type GuestRole, type MockEvent } from "./data";
import { COVERS } from "./format";
import { useMock } from "./store";
import { EventCard } from "./ui";

const toLocal = (iso: string) => iso.slice(0, 16);
const fromLocal = (v: string) => `${v}:00+07:00`;
const GUEST_ROLES: GuestRole[] = ["Diễn giả", "Khách mời", "MC", "Giám khảo"];
const STEPS = [["basic", "Thông tin cơ bản"], ["time", "Thời gian & địa điểm"], ["reg", "Đăng ký"], ["guests", "Diễn giả & khách mời"], ["agenda", "Lịch trình"], ["contact", "Liên hệ"]] as const;
let rowSeq = 0;
const rid = (p: string) => `${p}-new-${(rowSeq += 1)}`;

/** Form tạo/sửa sự kiện dùng chung, có xem trước thẻ sự kiện bên phải. */
export function EventForm({ initial }: { initial: MockEvent }) {
  const { saveEvent, notify } = useMock();
  const router = useRouter();
  const [e, setE] = useState<MockEvent>(initial);
  const [errors, setErrors] = useState<string[]>([]);
  const isNew = !initial.id;
  const set = <K extends keyof MockEvent>(k: K, v: MockEvent[K]) => setE((x) => ({ ...x, [k]: v }));

  function submit(publish: boolean) {
    const errs: string[] = [];
    if (e.title.trim().length < 5) errs.push("Tên sự kiện cần ít nhất 5 ký tự");
    if (!e.summary.trim()) errs.push("Thiếu mô tả ngắn");
    if (e.endsAt <= e.startsAt) errs.push("Thời gian kết thúc phải sau thời gian bắt đầu");
    if (e.deadline > e.startsAt) errs.push("Hạn đăng ký phải trước khi sự kiện bắt đầu");
    if (e.format !== "online" && !e.location.trim()) errs.push("Thiếu địa điểm");
    if (e.format !== "offline" && !e.onlineUrl?.trim()) errs.push("Thiếu link tham gia trực tuyến");
    if (publish && !e.contactEmail.trim()) errs.push("Cần email liên hệ trước khi công bố");
    setErrors(errs);
    if (errs.length) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const saved = saveEvent({ ...e, published: publish || e.published, location: e.format === "online" ? "Trực tuyến" : e.location });
    notify(publish ? "Đã công bố sự kiện" : "Đã lưu bản nháp");
    router.push(`/mock/btc/events/${saved.slug}`);
  }

  return (
    <form onSubmit={(ev) => { ev.preventDefault(); submit(true); }}>
      {errors.length > 0 && <div className="mk-banner" style={{ background: "var(--mk-red-s)", color: "var(--mk-red)", display: "block" }} role="alert"><strong>Chưa lưu được:</strong><ul style={{ margin: "4px 0 0", paddingLeft: 20 }}>{errors.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      <div className="mk-form-layout">
        <ol className="mk-steps">{STEPS.map(([id, label], i) => <li key={id}><a href={`#${id}`}><b>{i + 1}</b>{label}</a></li>)}</ol>

        <div className="mk-form-sections">
          <section className="mk-card" id="basic">
            <h2>1. Thông tin cơ bản</h2>
            <div className="mk-field"><label htmlFor="f-title">Tên sự kiện *</label><input id="f-title" value={e.title} onChange={(x) => set("title", x.target.value)} placeholder="VD: Workshop thiết kế UI cho người mới" /></div>
            <div className="mk-field"><label htmlFor="f-sum">Mô tả ngắn *</label><input id="f-sum" value={e.summary} maxLength={160} onChange={(x) => set("summary", x.target.value)} placeholder="Một câu hiện trên thẻ sự kiện" /><p className="hint">{e.summary.length}/160 ký tự</p></div>
            <div className="mk-field"><label htmlFor="f-desc">Giới thiệu chi tiết</label><textarea id="f-desc" value={e.description} onChange={(x) => set("description", x.target.value)} placeholder="Nội dung, quyền lợi, cần chuẩn bị gì…" /></div>
            <div className="mk-grid2">
              <div className="mk-field"><label htmlFor="f-cat">Thể loại</label><select id="f-cat" value={e.category} onChange={(x) => set("category", x.target.value as EventCategory)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="mk-field"><label htmlFor="f-tags">Thẻ (cách nhau dấu phẩy)</label><input id="f-tags" value={e.tags.join(", ")} onChange={(x) => set("tags", x.target.value.split(",").map((t) => t.trim()).filter(Boolean))} placeholder="AI, Kỹ năng" /></div>
            </div>
            <div className="mk-field"><span className="mk-small" style={{ fontWeight: 600 }}>Ảnh bìa</span><div className="mk-cover-pick" role="group" aria-label="Chọn ảnh bìa" style={{ marginTop: 6 }}>{COVERS.map((c, i) => <button key={c} type="button" aria-label={`Mẫu ${i + 1}`} aria-pressed={e.cover === i} style={{ background: c }} onClick={() => set("cover", i)} />)}<button type="button" className="mk-btn ghost sm" style={{ width: "auto", height: 40 }}>⬆ Tải ảnh lên</button></div></div>
          </section>

          <section className="mk-card" id="time">
            <h2>2. Thời gian & địa điểm</h2>
            <div className="mk-field"><span className="mk-small" style={{ fontWeight: 600 }}>Hình thức</span><div className="mk-seg" role="group" aria-label="Hình thức" style={{ marginTop: 6, display: "flex", width: "fit-content" }}>{(Object.keys(FORMAT_LABEL) as EventFormat[]).map((f) => <button key={f} type="button" aria-pressed={e.format === f} onClick={() => set("format", f)}>{FORMAT_LABEL[f]}</button>)}</div></div>
            <div className="mk-grid2">
              <div className="mk-field"><label htmlFor="f-start">Bắt đầu *</label><input id="f-start" type="datetime-local" value={toLocal(e.startsAt)} onChange={(x) => set("startsAt", fromLocal(x.target.value))} /></div>
              <div className="mk-field"><label htmlFor="f-end">Kết thúc *</label><input id="f-end" type="datetime-local" value={toLocal(e.endsAt)} onChange={(x) => set("endsAt", fromLocal(x.target.value))} /></div>
            </div>
            {e.format !== "online" && <div className="mk-grid2">
              <div className="mk-field"><label htmlFor="f-loc">Địa điểm *</label><input id="f-loc" value={e.location} onChange={(x) => set("location", x.target.value)} placeholder="Hội trường A" /></div>
              <div className="mk-field"><label htmlFor="f-addr">Địa chỉ</label><input id="f-addr" value={e.address} onChange={(x) => set("address", x.target.value)} placeholder="Số nhà, đường, thành phố" /></div>
            </div>}
            {e.format !== "offline" && <div className="mk-field"><label htmlFor="f-url">Link tham gia trực tuyến *</label><input id="f-url" value={e.onlineUrl ?? ""} onChange={(x) => set("onlineUrl", x.target.value)} placeholder="https://meet…" /><p className="hint">Chỉ người đã đăng ký mới thấy link.</p></div>}
            <p className="hint mk-small mk-muted">Múi giờ: Việt Nam (UTC+7)</p>
          </section>

          <section className="mk-card" id="reg">
            <h2>3. Đăng ký</h2>
            <div className="mk-grid2">
              <div className="mk-field"><label htmlFor="f-cap">Sức chứa</label><input id="f-cap" type="number" min={1} disabled={e.capacity === null} value={e.capacity ?? ""} onChange={(x) => set("capacity", Number(x.target.value) || 1)} /><label className="mk-check" style={{ marginTop: 6 }}><input type="checkbox" checked={e.capacity === null} onChange={(x) => set("capacity", x.target.checked ? null : 100)} /> Không giới hạn</label></div>
              <div className="mk-field"><label htmlFor="f-dl">Hạn đăng ký</label><input id="f-dl" type="datetime-local" value={toLocal(e.deadline)} onChange={(x) => set("deadline", fromLocal(x.target.value))} /></div>
            </div>
            <div className="mk-field"><label htmlFor="f-aud">Đối tượng tham gia</label><input id="f-aud" value={e.audience} onChange={(x) => set("audience", x.target.value)} /></div>
            <label className="mk-check"><input type="checkbox" checked={e.registrationOpen} onChange={(x) => set("registrationOpen", x.target.checked)} /> Mở nhận đăng ký ngay khi công bố</label>
          </section>

          <section className="mk-card" id="guests">
            <div className="mk-card-head"><h2 style={{ margin: 0 }}>4. Diễn giả & khách mời <small>{e.guests.length} người</small></h2><button type="button" className="mk-btn ghost sm" onClick={() => set("guests", [...e.guests, { id: rid("g"), name: "", title: "", org: "", role: "Diễn giả", status: "invited" }])}>+ Thêm người</button></div>
            <div className="mk-repeat">{e.guests.map((g, i) => {
              const upd = (patch: Partial<typeof g>) => set("guests", e.guests.map((x) => (x.id === g.id ? { ...x, ...patch } : x)));
              return <div className="mk-repeat-row" key={g.id} style={{ gridTemplateColumns: "1.3fr 1fr 1fr .9fr auto" }}>
                <div className="mk-field"><label htmlFor={`gn${i}`}>Họ tên</label><input id={`gn${i}`} value={g.name} onChange={(x) => upd({ name: x.target.value })} /></div>
                <div className="mk-field"><label htmlFor={`gt${i}`}>Chức danh</label><input id={`gt${i}`} value={g.title} onChange={(x) => upd({ title: x.target.value })} /></div>
                <div className="mk-field"><label htmlFor={`go${i}`}>Đơn vị</label><input id={`go${i}`} value={g.org} onChange={(x) => upd({ org: x.target.value })} /></div>
                <div className="mk-field"><label htmlFor={`gr${i}`}>Vai trò</label><select id={`gr${i}`} value={g.role} onChange={(x) => upd({ role: x.target.value as GuestRole })}>{GUEST_ROLES.map((r) => <option key={r}>{r}</option>)}</select></div>
                <button type="button" className="mk-icon-btn" aria-label={`Xóa ${g.name || "người này"}`} onClick={() => set("guests", e.guests.filter((x) => x.id !== g.id))}>🗑</button>
              </div>;
            })}{!e.guests.length && <p className="mk-muted mk-small">Chưa có ai. Có thể thêm sau ở tab “Khách mời” của sự kiện.</p>}</div>
          </section>

          <section className="mk-card" id="agenda">
            <div className="mk-card-head"><h2 style={{ margin: 0 }}>5. Lịch trình <small>{e.agenda.length} mục</small></h2><button type="button" className="mk-btn ghost sm" onClick={() => set("agenda", [...e.agenda, { id: rid("a"), start: e.agenda.at(-1)?.end ?? toLocal(e.startsAt).slice(11), end: "", title: "" }])}>+ Thêm mục</button></div>
            <div className="mk-repeat">{e.agenda.map((a, i) => {
              const upd = (patch: Partial<typeof a>) => set("agenda", e.agenda.map((x) => (x.id === a.id ? { ...x, ...patch } : x)));
              return <div className="mk-repeat-row" key={a.id} style={{ gridTemplateColumns: "110px 110px 1fr 1fr auto" }}>
                <div className="mk-field"><label htmlFor={`as${i}`}>Từ</label><input id={`as${i}`} type="time" value={a.start} onChange={(x) => upd({ start: x.target.value })} /></div>
                <div className="mk-field"><label htmlFor={`ae${i}`}>Đến</label><input id={`ae${i}`} type="time" value={a.end} onChange={(x) => upd({ end: x.target.value })} /></div>
                <div className="mk-field"><label htmlFor={`at${i}`}>Hoạt động</label><input id={`at${i}`} value={a.title} onChange={(x) => upd({ title: x.target.value })} /></div>
                <div className="mk-field"><label htmlFor={`an${i}`}>Ghi chú / người phụ trách</label><input id={`an${i}`} value={a.note ?? ""} onChange={(x) => upd({ note: x.target.value })} /></div>
                <button type="button" className="mk-icon-btn" aria-label="Xóa mục" onClick={() => set("agenda", e.agenda.filter((x) => x.id !== a.id))}>🗑</button>
              </div>;
            })}{!e.agenda.length && <p className="mk-muted mk-small">Chưa có lịch trình.</p>}</div>
          </section>

          <section className="mk-card" id="contact">
            <h2>6. Đơn vị tổ chức & liên hệ</h2>
            <div className="mk-field"><label htmlFor="f-org">Đơn vị tổ chức</label><input id="f-org" value={e.organizer} onChange={(x) => set("organizer", x.target.value)} /></div>
            <div className="mk-grid3">
              <div className="mk-field"><label htmlFor="f-cn">Người liên hệ</label><input id="f-cn" value={e.contactName} onChange={(x) => set("contactName", x.target.value)} /></div>
              <div className="mk-field"><label htmlFor="f-ce">Email *</label><input id="f-ce" type="email" value={e.contactEmail} onChange={(x) => set("contactEmail", x.target.value)} /></div>
              <div className="mk-field"><label htmlFor="f-cp">Điện thoại</label><input id="f-cp" value={e.contactPhone} onChange={(x) => set("contactPhone", x.target.value)} /></div>
            </div>
          </section>

          <div className="mk-sticky-actions">
            <button type="button" className="mk-btn ghost" onClick={() => router.back()}>Hủy</button>
            {!e.published && <button type="button" className="mk-btn ghost" onClick={() => submit(false)}>Lưu nháp</button>}
            <button className="mk-btn">{isNew || !e.published ? "Công bố sự kiện" : "Lưu thay đổi"}</button>
          </div>
        </div>

        <aside className="mk-preview">
          <p className="mk-small mk-muted" style={{ fontWeight: 600, marginBottom: 8 }}>XEM TRƯỚC THẺ SỰ KIỆN</p>
          <EventCard event={{ ...e, title: e.title || "Tên sự kiện", summary: e.summary || "Mô tả ngắn hiện ở đây", location: e.format === "online" ? "Trực tuyến" : e.location || "Địa điểm", published: true }} preview />
        </aside>
      </div>
    </form>
  );
}
