"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { EVENTS, NOW, REGISTRATIONS, USERS, type MockEvent, type MockUser, type Registration, type UserRole } from "./data";
import { slugify } from "./format";

type Toast = { id: number; text: string; tone: "success" | "info" | "danger" };
type Store = {
  events: MockEvent[]; regs: Registration[]; users: MockUser[];
  me: MockUser | null; toasts: Toast[];
  login: (email: string, name?: string) => void; logout: () => void;
  updateProfile: (patch: Partial<MockUser>) => void;
  register: (eventId: string) => Registration | null; cancel: (regId: string) => void;
  saveEvent: (e: MockEvent) => MockEvent; deleteEvent: (id: string) => void; patchEvent: (id: string, patch: Partial<MockEvent>) => void;
  setRegStatus: (regId: string, status: Registration["status"]) => void;
  addUser: (u: { name: string; email: string; role: UserRole }) => void; patchUser: (id: string, patch: Partial<MockUser>) => void;
  notify: (text: string, tone?: Toast["tone"]) => void;
};

const Ctx = createContext<Store | null>(null);
let seq = 100;
const nextId = (p: string) => `${p}${(seq += 1)}`;

/** Store trong bộ nhớ cho bản mẫu: giữ thay đổi khi chuyển trang, mất khi tải lại. */
export function MockStoreProvider({ children }: { children: React.ReactNode }) {
  const [events, setEvents] = useState(EVENTS);
  const [regs, setRegs] = useState(REGISTRATIONS);
  const [users, setUsers] = useState(USERS);
  const [meId, setMeId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const notify = useCallback((text: string, tone: Toast["tone"] = "success") => {
    const id = (seq += 1);
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const me = users.find((u) => u.id === meId) ?? null;

  const store = useMemo<Store>(() => ({
    events, regs, users, me, toasts, notify,
    login(email, name) {
      const found = users.find((u) => u.email === email.trim().toLowerCase());
      if (found) { setMeId(found.id); return; }
      const u: MockUser = { id: nextId("u"), name: name?.trim() || email.split("@")[0], email: email.trim().toLowerCase(), phone: "", role: "participant", locked: false, joinedAt: NOW.slice(0, 10) };
      setUsers((all) => [...all, u]); setMeId(u.id);
    },
    logout() { setMeId(null); },
    updateProfile(patch) { if (meId) setUsers((all) => all.map((u) => (u.id === meId ? { ...u, ...patch } : u))); },
    register(eventId) {
      if (!me) return null;
      const existing = regs.find((r) => r.eventId === eventId && r.userId === me.id);
      const code = `FRC-${String(Math.floor(1000 + Math.random() * 9000))}`;
      if (existing) {
        const back = { ...existing, status: "registered" as const, createdAt: new Date().toISOString() };
        setRegs((all) => all.map((r) => (r.id === existing.id ? back : r)));
        return back;
      }
      const r: Registration = { id: nextId("r"), eventId, userId: me.id, code, status: "registered", createdAt: new Date().toISOString() };
      setRegs((all) => [...all, r]);
      return r;
    },
    cancel(regId) { setRegs((all) => all.map((r) => (r.id === regId ? { ...r, status: "cancelled" } : r))); },
    saveEvent(e) {
      const exists = events.some((x) => x.id === e.id);
      let saved = e;
      if (!exists) {
        let slug = slugify(e.title); let n = 2;
        while (events.some((x) => x.slug === slug)) slug = `${slugify(e.title)}-${n++}`;
        saved = { ...e, id: nextId("e"), slug };
        setEvents((all) => [saved, ...all]);
      } else setEvents((all) => all.map((x) => (x.id === e.id ? e : x)));
      return saved;
    },
    deleteEvent(id) { setEvents((all) => all.filter((x) => x.id !== id)); setRegs((all) => all.filter((r) => r.eventId !== id)); },
    patchEvent(id, patch) { setEvents((all) => all.map((x) => (x.id === id ? { ...x, ...patch } : x))); },
    setRegStatus(regId, status) { setRegs((all) => all.map((r) => (r.id === regId ? { ...r, status, checkedAt: status === "checked" ? new Date().toISOString() : undefined } : r))); },
    addUser(u) { setUsers((all) => [...all, { id: nextId("u"), name: u.name, email: u.email.trim().toLowerCase(), phone: "", role: u.role, locked: false, joinedAt: NOW.slice(0, 10) }]); },
    patchUser(id, patch) { setUsers((all) => all.map((u) => (u.id === id ? { ...u, ...patch } : u))); },
  }), [events, regs, users, me, meId, toasts, notify]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useMock() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useMock phải nằm trong MockStoreProvider");
  return s;
}

export const emptyEvent = (): MockEvent => ({
  id: "", slug: "", title: "", summary: "", description: "", category: "Hội thảo", format: "offline", cover: 0,
  startsAt: "2027-01-20T08:00:00+07:00", endsAt: "2027-01-20T11:00:00+07:00", location: "", address: "", onlineUrl: "",
  capacity: 100, deadline: "2027-01-18T23:59:00+07:00", registrationOpen: true, published: false, cancelled: false,
  audience: "Sinh viên mọi khóa", organizer: "CLB Kỹ năng Sinh viên", contactName: "", contactEmail: "", contactPhone: "",
  tags: [], guests: [], agenda: [], team: [{ userId: "u1", permissions: ["read", "edit", "check_in", "guests", "report"] }],
});
