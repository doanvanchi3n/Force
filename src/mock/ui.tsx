"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { FORMAT_LABEL, type MockEvent, type RegStatus } from "./data";
import { activeCount, CATEGORY_ICON, COVERS, dayOf, fmtDate, fmtTime, initials, monthOf, phaseOf, PHASE_LABEL, regStateOf, REG_STATE_LABEL } from "./format";
import { useMock } from "./store";

/** Ảnh bìa dạng poster: khối màu, chấm halftone, mặt trời và biểu tượng (chưa có ảnh thật). */
export function Cover({ event, size = "md" }: { event: Pick<MockEvent, "cover" | "category" | "title">; size?: "sm" | "md" | "lg" }) {
  const tone = event.cover % COVERS.length;
  return (
    <div className={`mk-cover mk-cover-${size} tone-${tone}`} style={{ background: COVERS[tone] }} aria-hidden>
      <span className="mk-cover-sun" />
      <span className="mk-cover-icon">{CATEGORY_ICON[event.category] ?? "📅"}</span>
      {size !== "sm" && <span className="mk-cover-notes">♪ ♫</span>}
    </div>
  );
}

/** Nhãn dán xoay nghiêng như ảnh mẫu. */
export function Sticker({ children, tone = "orange", rotate = -10, className = "" }: { children: React.ReactNode; tone?: "orange" | "yellow" | "blue" | "pink"; rotate?: number; className?: string }) {
  return <span className={`mk-sticker ${tone} ${className}`} style={{ transform: `rotate(${rotate}deg)` }} aria-hidden>{children}</span>;
}

export function PhasePill({ event }: { event: MockEvent }) {
  const p = phaseOf(event);
  return <span className={`mk-pill phase-${p}`}>{PHASE_LABEL[p]}</span>;
}

export function RegStatePill({ event }: { event: MockEvent }) {
  const { regs } = useMock();
  const s = regStateOf(event, regs);
  return <span className={`mk-pill reg-${s}`}>{REG_STATE_LABEL[s]}</span>;
}

const REG_LABEL: Record<RegStatus, string> = { registered: "Đã đăng ký", checked: "Đã tham dự", cancelled: "Đã hủy" };
export function RegBadge({ status }: { status: RegStatus }) {
  return <span className={`mk-pill rs-${status}`}>{REG_LABEL[status]}</span>;
}

export function Capacity({ event }: { event: MockEvent }) {
  const { regs } = useMock();
  const n = activeCount(event.id, regs);
  if (event.capacity === null) return <p className="mk-capacity-text">{n} người đã đăng ký · không giới hạn chỗ</p>;
  const pct = Math.min(100, Math.round((n / event.capacity) * 100));
  return (
    <div className="mk-capacity">
      <div className="mk-capacity-text"><strong>{n}</strong>/{event.capacity} chỗ · còn {Math.max(0, event.capacity - n)}</div>
      <div className="mk-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tỷ lệ đã đăng ký"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

const STICKERS = ["HẾT MÌNH", "VUI LÀ CHÍNH", "ĐI CÙNG NHAU", "NĂNG LƯỢNG"];
const STICKER_TONES = ["orange", "yellow", "pink", "blue"] as const;

/** Thẻ sự kiện dạng vé: ảnh nghiêng phía trên, phiếu răng cưa với các dòng thông tin. */
export function EventCard({ event, preview, index = 0 }: { event: MockEvent; preview?: boolean; index?: number }) {
  const { regs } = useMock();
  const state = regStateOf(event, regs);
  const n = activeCount(event.id, regs);
  const speaker = event.guests.find((g) => g.role === "Diễn giả" && g.status !== "declined") ?? event.guests.find((g) => g.status !== "declined");
  const href = `/mock/events/${event.slug}`;
  return (
    <article className="mk-ticket-card" style={{ ["--tilt" as string]: `${index % 2 ? 1.5 : -1.5}deg` }}>
      <div className="mk-ticket-photo"><Cover event={event} /></div>
      <Sticker tone={STICKER_TONES[index % 4]} rotate={index % 2 ? 12 : -14} className="mk-ticket-sticker">{STICKERS[index % 4]}</Sticker>
      <div className="mk-ticket-paper">
        <h3>{preview ? event.title : <Link href={href}>{event.title}</Link>}</h3>
        <dl className="mk-ticket-rows">
          <div><dt>Ngày</dt><dd>{dayOf(event.startsAt)}/{monthOf(event.startsAt).replace("Th", "")} <span className="mk-day-pill">{fmtDate(event.startsAt).split(",")[0]}</span></dd></div>
          <div><dt>Giờ</dt><dd>{fmtTime(event.startsAt)} – {fmtTime(event.endsAt)}</dd></div>
          <div><dt>Địa điểm</dt><dd>{event.location}</dd></div>
          <div><dt>{speaker?.role ?? "Thể loại"}</dt><dd>{speaker ? speaker.name : event.category}</dd></div>
          <div><dt>Hình thức</dt><dd>{FORMAT_LABEL[event.format]}</dd></div>
          <div><dt>Đăng ký</dt><dd>{state === "open" ? `Đang mở · ${n}${event.capacity ? `/${event.capacity}` : ""}` : REG_STATE_LABEL[state]}</dd></div>
        </dl>
        <div className="mk-ticket-brand" aria-hidden>FORCE</div>
        {preview ? <span className="mk-pill-btn">Đăng ký</span> : <Link className="mk-pill-btn" href={href} tabIndex={-1} aria-hidden>{state === "open" ? "Đăng ký" : "Xem chi tiết"}</Link>}
      </div>
    </article>
  );
}

export function Avatar({ name, tone = 0, large }: { name: string; tone?: number; large?: boolean }) {
  return <span className={`mk-avatar tone-${tone % 4}${large ? " lg" : ""}`} aria-hidden>{initials(name)}</span>;
}

export function Empty({ icon = "🗂️", title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return <div className="mk-empty"><span aria-hidden>{icon}</span><h3>{title}</h3>{children}</div>;
}

export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`mk-modal${wide ? " wide" : ""}`} onClose={onClose} aria-labelledby="mk-modal-title">
      <div className="mk-modal-head"><h2 id="mk-modal-title">{title}</h2><button type="button" className="mk-icon-btn" onClick={onClose} aria-label="Đóng">✕</button></div>
      {open && children}
    </dialog>
  );
}

export function Toasts() {
  const { toasts } = useMock();
  return <div className="mk-toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className={`mk-toast ${t.tone}`}>{t.text}</div>)}</div>;
}
