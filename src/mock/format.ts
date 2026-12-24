import { NOW, type MockEvent, type Registration } from "./data";

const TZ = "Asia/Ho_Chi_Minh";
const dateFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const dayFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit" });
const monthFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, month: "2-digit" });

export const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
export const fmtShort = (iso: string) => shortFmt.format(new Date(iso));
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtDateTime = (iso: string) => `${fmtTime(iso)} · ${fmtShort(iso)}`;
export const fmtRange = (e: Pick<MockEvent, "startsAt" | "endsAt">) => {
  const sameDay = fmtShort(e.startsAt) === fmtShort(e.endsAt);
  return sameDay ? `${fmtTime(e.startsAt)} – ${fmtTime(e.endsAt)}, ${fmtDate(e.startsAt)}` : `${fmtDateTime(e.startsAt)} → ${fmtDateTime(e.endsAt)}`;
};
export const dayOf = (iso: string) => dayFmt.format(new Date(iso));
export const monthOf = (iso: string) => `Th${Number(monthFmt.format(new Date(iso)))}`;

const now = () => new Date(NOW).getTime();
export type Phase = "draft" | "cancelled" | "upcoming" | "live" | "ended";
export function phaseOf(e: MockEvent): Phase {
  if (e.cancelled) return "cancelled";
  if (!e.published) return "draft";
  const t = now();
  if (t < new Date(e.startsAt).getTime()) return "upcoming";
  if (t <= new Date(e.endsAt).getTime()) return "live";
  return "ended";
}
export const PHASE_LABEL: Record<Phase, string> = { draft: "Bản nháp", cancelled: "Đã hủy", upcoming: "Sắp diễn ra", live: "Đang diễn ra", ended: "Đã kết thúc" };

export type RegState = "open" | "full" | "closed" | "deadline" | "ended";
export function regStateOf(e: MockEvent, regs: Registration[]): RegState {
  const p = phaseOf(e);
  if (p === "ended" || p === "cancelled" || p === "draft") return "ended";
  if (!e.registrationOpen) return "closed";
  if (now() > new Date(e.deadline).getTime()) return "deadline";
  if (e.capacity !== null && activeCount(e.id, regs) >= e.capacity) return "full";
  return "open";
}
export const REG_STATE_LABEL: Record<RegState, string> = { open: "Đang mở đăng ký", full: "Đã hết chỗ", closed: "Tạm đóng đăng ký", deadline: "Đã hết hạn đăng ký", ended: "Không nhận đăng ký" };

export const activeCount = (eventId: string, regs: Registration[]) => regs.filter((r) => r.eventId === eventId && r.status !== "cancelled").length;
export const initials = (name: string) => name.split(" ").filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase();
export const COVERS = [
  "#3B36F4", // xanh điện
  "#FF6B35", // cam
  "#FFC83D", // vàng
  "#1FA971", // xanh lá
  "#FF4F8B", // hồng
  "#7A5CFF", // tím
];
export const CATEGORY_ICON: Record<string, string> = { "Hội thảo": "🎤", Workshop: "🛠️", "Giao lưu": "🤝", "Cuộc thi": "🏆", "Tình nguyện": "💛", "Thể thao": "⚽" };
export const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "su-kien";
