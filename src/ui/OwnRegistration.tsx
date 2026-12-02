"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { EventDto } from "../contracts/registration";
import type { OwnRegistration as OwnRegistrationDto } from "../contracts/owner-access";
import { validRegistrationId } from "../domain/owner-access";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

function isOwnRegistration(value: unknown, eventCode: string): value is OwnRegistrationDto {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return validRegistrationId(row.registrationId) && row.displayCode === `FORCE-${row.registrationId.padStart(3, "0")}` && row.eventCode === eventCode
    && typeof row.status === "string" && ["registered", "checked", "cancelled"].includes(row.status) && typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt))
    && (row.status === "checked" ? typeof row.checkedAt === "string" && Number.isFinite(Date.parse(row.checkedAt)) : row.checkedAt === null);
}
export function OwnRegistration({ event }: { event: EventDto }) {
  const [registration, setRegistration] = useState<OwnRegistrationDto | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [unauthorized, setUnauthorized] = useState(false);
  const current = useRef<AbortController | null>(null);
  const readsBlocked = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    if (readsBlocked.current) return;
    current.current?.abort();
    const controller = new AbortController(); current.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/registration`, { cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (current.current !== controller || readsBlocked.current) return;
      if (response.status === 401) { setRegistration(null); setUnauthorized(true); setMessage("Phiên truy cập thiếu, đã hết hạn hoặc không còn hợp lệ. Hãy mở lại bằng mã riêng đã lưu."); }
      else if (!response.ok || !isOwnRegistration(body?.data, event.publicCode)) throw new Error("Unavailable");
      else { setUnauthorized(false); setRegistration(body.data); }
    } catch { if (current.current === controller) { setRegistration(null); setMessage("Chưa tải được hồ sơ từ máy chủ. Kiểm tra kết nối rồi thử lại; chưa có trạng thái mới."); } }
    finally { window.clearTimeout(timeout); if (current.current === controller) setBusy(false); }
  }, [event.publicCode]);
  const refresh = useCallback(() => {
    if (readsBlocked.current) return;
    setBusy(true); setRegistration(null); setMessage(""); void load();
  }, [load]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Khởi tạo query cookie sau hydration; state kết quả chỉ đổi khi fetch hoàn tất.
    void load();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    window.addEventListener("focus", onVisible); window.addEventListener("pageshow", onVisible); document.addEventListener("visibilitychange", onVisible);
    return () => { current.current?.abort(); current.current = null; window.removeEventListener("focus", onVisible); window.removeEventListener("pageshow", onVisible); document.removeEventListener("visibilitychange", onVisible); };
  }, [load, refresh]);
  useEffect(() => { if (message) summary.current?.focus(); }, [message]);
  async function logout() {
    if (readsBlocked.current) return;
    readsBlocked.current = true;
    current.current?.abort(); current.current = null;
    setRegistration(null); setBusy(true); setMessage("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      const response = await fetch(`/api/events/${event.publicCode}/owner-access`, { method: "DELETE", cache: "no-store", signal: controller.signal });
      const body = await response.json();
      if (!response.ok || body?.data?.authenticated !== false || typeof body.requestId !== "string" || !body.requestId.trim()) throw new Error("Logout failed");
      setRegistration(null); setUnauthorized(true); setMessage("Đã đăng xuất và thu hồi phiên này. Bạn có thể dùng mã riêng đã lưu để mở lại.");
    } catch { readsBlocked.current = false; setMessage("Chưa xác định kết quả đăng xuất. Hãy thử lại để bảo đảm phiên được thu hồi."); }
    finally { window.clearTimeout(timeout); setBusy(false); }
  }
  const time = (value: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: event.timezone }).format(new Date(value));
  return <section className="panel narrow">
    <Link className="back-link" href={`/events/${event.publicCode}`}>← Thông tin sự kiện</Link><p className="eyebrow">Hồ sơ riêng</p><PageHeading>Trạng thái đăng ký</PageHeading><p className="event-name">{event.name}</p>
    {busy && <p role="status">Đang đọc trạng thái hiện tại từ máy chủ…</p>}
    {message && <div className="notice warning" ref={summary} tabIndex={-1} role="alert" aria-labelledby="owner-status-error-title"><h2 id="owner-status-error-title">{unauthorized ? "Cần mở lại quyền truy cập" : "Chưa có kết quả mới"}</h2><p>{message}</p></div>}
    {!unauthorized && registration?.eventCode === event.publicCode && <><span className={`badge ${registration.status === "checked" ? "success" : registration.status === "cancelled" ? "danger" : ""}`}>{registration.status === "checked" ? "Đã tham dự" : registration.status === "cancelled" ? "Đã hủy" : "Đã đăng ký"}</span>
      <dl><dt>Mã đối chiếu</dt><dd className="display-code">{registration.displayCode}</dd><dt>Thời điểm đăng ký</dt><dd>{time(registration.createdAt)} · {event.timezone}</dd>{registration.checkedAt && <><dt>Thời điểm tham dự</dt><dd>{time(registration.checkedAt)} · {event.timezone}</dd></>}</dl>
      <p>Trạng thái được đọc từ máy chủ. Bản thử chưa hỗ trợ hủy đăng ký.</p></>}
    <div className="actions">{!unauthorized && <><button className="button secondary" onClick={refresh} disabled={busy}>Đọc lại trạng thái</button><button className="button secondary" onClick={() => void logout()} disabled={busy}>Đăng xuất phiên này</button></>}
      <Link className="button secondary" href={`/events/${event.publicCode}/lookup`}>Nhập mã truy cập riêng</Link></div>
    <p className="helper">Phiên hết hạn sau 8 giờ kể từ lúc mở quyền, không gia hạn khi đọc. Giữ mã riêng để dùng lại hoặc trên thiết bị khác; mất mã chưa được cấp lại.</p>
  </section>;
}
