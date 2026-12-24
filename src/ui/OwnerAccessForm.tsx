"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { EventDto } from "../contracts/registration";
import { AppError } from "../domain/registration";
import { parseOwnerAccess } from "../domain/owner-access";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

export async function requestOwnerAccess(eventCode: string, accessCode: string) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(`/api/events/${eventCode}/owner-access`, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode }), signal: controller.signal });
    const body = await response.json();
    if (!response.ok) throw new AppError(response.status === 429 ? "RATE_LIMITED" : "NOT_AUTHENTICATED", response.status,
      response.status === 429 ? "Đã đạt giới hạn thử. Hãy chờ rồi thử lại mã đang giữ." : "Chưa mở được quyền truy cập. Kiểm tra mã đã lưu hoặc thử lại; hiện chưa hỗ trợ cấp lại mã.", undefined,
      response.status === 429 ? Math.min(60, Math.max(1, Number(response.headers.get("retry-after")) || 60)) : undefined);
    if (body?.data?.authenticated !== true || typeof body.requestId !== "string") throw new Error("Invalid exchange");
  } finally { window.clearTimeout(timeout); }
}
export function OwnerAccessForm({ event }: { event: EventDto }) {
  const router = useRouter();
  const [accessCode, setAccessCode] = useState("");
  const [message, setMessage] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const sending = useRef(false);
  const mounted = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { if (message) summary.current?.focus(); }, [message]);
  useEffect(() => { if (!waitSeconds) return; const timer = window.setTimeout(() => setWaitSeconds(0), waitSeconds * 1_000); return () => window.clearTimeout(timer); }, [waitSeconds]);
  async function submit() {
    if (sending.current || waitSeconds) return;
    setMessage(""); setFieldError("");
    try { parseOwnerAccess({ accessCode }); }
    catch (error) { setFieldError((error as AppError).fieldErrors?.accessCode ?? "Kiểm tra lại mã."); setMessage("Kiểm tra lại mã truy cập riêng."); summary.current?.focus(); return; }
    if (!navigator.onLine) { setMessage("Đang mất kết nối. Mã vẫn được giữ; kết nối lại rồi thử mở hồ sơ."); return; }
    sending.current = true; setBusy(true);
    try { await requestOwnerAccess(event.publicCode, accessCode); if (!mounted.current) return; router.push(`/events/${event.publicCode}/registration`); }
    catch (error) {
      if (!mounted.current) return;
      setMessage(error instanceof AppError ? error.message : "Chưa xác định kết quả mở quyền. Mã vẫn được giữ; hãy kết nối lại rồi thử lại.");
      if (error instanceof AppError && error.retryAfter) setWaitSeconds(error.retryAfter);
    } finally { sending.current = false; if (mounted.current) setBusy(false); }
  }
  return <section className="panel narrow poster-form">
    <Link className="back-link" href={`/events/${event.publicCode}`}>← Thông tin sự kiện</Link>
    <p className="eyebrow">Tìm lại riêng</p><PageHeading>Mở hồ sơ của bạn</PageHeading><p className="event-name">{event.name}</p>
    <p id="access-help">Dùng mã truy cập riêng đã lưu sau đăng ký. Mã đối chiếu, email và MSSV không mở được hồ sơ. Chỉ nhập mã trong bản thử này, giữ mã bí mật.</p>
    <form noValidate aria-describedby="access-help" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      {message && <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="access-error-title"><h2 id="access-error-title">Chưa mở được hồ sơ</h2><p>{message}</p>{fieldError && <p><a href="#accessCode">{fieldError}</a></p>}</div>}
      <div className="field"><label htmlFor="accessCode">Mã truy cập riêng <span>(bắt buộc)</span></label><input id="accessCode" name="accessCode" type="password" autoComplete="off" spellCheck={false} autoCapitalize="none" required value={accessCode} onChange={(e) => setAccessCode(e.target.value)} disabled={busy || !!waitSeconds} aria-invalid={!!fieldError} aria-describedby={`access-code-help${fieldError ? " access-code-error" : ""}`} /><p id="access-code-help" className="helper">Nhập toàn bộ mã gồm số hồ sơ, dấu chấm và phần bí mật.</p>{fieldError && <p id="access-code-error" className="field-error">{fieldError}</p>}</div>
      <button className="button primary" disabled={busy || !!waitSeconds}>{busy ? "Đang mở quyền…" : "Mở hồ sơ"}</button><p role="status">{busy ? "Đang chờ máy chủ xác minh quyền." : waitSeconds ? `Chờ ${waitSeconds} giây trước lần thử tiếp theo.` : "Phiên dùng tối đa 8 giờ, đăng xuất sẽ thu hồi phiên hiện tại."}</p>
    </form>
    <div className="notice info"><strong>Nếu mất mã</strong><p>Bản thử chưa hỗ trợ cấp lại mã. Liên hệ người phụ trách bản thử; không nhập email hoặc MSSV để lấy quyền của hồ sơ cũ.</p></div>
    <Link href={`/events/${event.publicCode}/registration`}>Xem hồ sơ trong phiên hiện tại</Link>
  </section>;
}
