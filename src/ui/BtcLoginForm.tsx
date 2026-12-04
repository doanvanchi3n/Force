"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseBtcAccess } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { PageHeading } from "./PageHeading";

async function requestBtcSession(accessCode: string) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch("/api/btc/session", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode }), signal: controller.signal });
    const body = await response.json();
    if (response.status === 429) throw new AppError("RATE_LIMITED", 429, "Đã đạt giới hạn thử đăng nhập. Hãy chờ rồi thử lại.", undefined, Math.min(60, Math.max(1, Number(response.headers.get("retry-after")) || 60)));
    if (response.status === 401 || response.status === 422) throw new AppError("NOT_AUTHENTICATED", response.status, "Chưa đăng nhập được. Kiểm tra mã BTC được cấp hoặc liên hệ người phụ trách bản thử.");
    if (!response.ok) throw new Error("Unavailable");
    if (body?.data?.authenticated !== true || typeof body.requestId !== "string") throw new Error("Invalid login");
  } finally { window.clearTimeout(timeout); }
}
export function BtcLoginForm() {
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
    try { parseBtcAccess({ accessCode }); }
    catch (error) { setFieldError((error as AppError).fieldErrors?.accessCode ?? "Kiểm tra lại mã."); setMessage("Kiểm tra lại mã truy cập BTC."); return; }
    if (!navigator.onLine) { setMessage("Đang mất kết nối. Mã vẫn được giữ trong ô; kết nối lại rồi thử đăng nhập."); return; }
    sending.current = true; setBusy(true);
    try { await requestBtcSession(accessCode); if (!mounted.current) return; setAccessCode(""); router.push("/btc"); }
    catch (error) {
      if (!mounted.current) return;
      setMessage(error instanceof AppError ? error.message : "Chưa xác định kết quả đăng nhập. Kết nối lại rồi thử lại.");
      if (error instanceof AppError && error.retryAfter) setWaitSeconds(error.retryAfter);
    } finally { sending.current = false; if (mounted.current) setBusy(false); }
  }
  return <div className="btc-login">
    <section className="btc-login-intro" aria-labelledby="btc-intro-title">
      <p className="eyebrow">Force · Ban tổ chức</p>
      <h2 id="btc-intro-title">Đón đúng người, ghi nhận đúng sự kiện.</h2>
      <div className="letter-art" aria-hidden="true"><span>B</span><span>T</span><span>C</span></div>
      <ul className="btc-login-points">
        <li><strong>Chỉ sự kiện được phân công</strong>Mỗi mã mở đúng các sự kiện và quyền đã cấp.</li>
        <li><strong>Phiên 8 giờ</strong>Hết hạn hoặc đăng xuất là phải nhập lại mã.</li>
        <li><strong>Kiểm tại máy chủ</strong>Đổi đường dẫn sang sự kiện khác cũng bị chặn.</li>
      </ul>
    </section>
    <section className="panel btc-login-form">
      <p className="eyebrow">Đăng nhập</p><PageHeading>Vào không gian BTC</PageHeading>
      <p id="btc-login-help">Dùng mã BTC do người phụ trách bản thử cấp. Mã đăng ký của người tham dự không dùng được ở đây.</p>
      <form noValidate aria-describedby="btc-login-help" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {message && <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-login-error-title"><h2 id="btc-login-error-title">Chưa đăng nhập được</h2><p>{message}</p>{fieldError && <p><a href="#accessCode">{fieldError}</a></p>}</div>}
        <div className="field"><label htmlFor="accessCode">Mã truy cập BTC <span>(bắt buộc)</span></label><input id="accessCode" name="accessCode" type="password" autoComplete="off" spellCheck={false} autoCapitalize="none" required value={accessCode} onChange={(e) => setAccessCode(e.target.value)} disabled={busy || !!waitSeconds} aria-invalid={!!fieldError} aria-describedby={`btc-code-help${fieldError ? " btc-code-error" : ""}`} /><p id="btc-code-help" className="helper">Nhập toàn bộ mã gồm số tài khoản, dấu chấm và phần bí mật.</p>{fieldError && <p id="btc-code-error" className="field-error">{fieldError}</p>}</div>
        <button className="button primary" disabled={busy || !!waitSeconds}>{busy ? "Đang xác minh…" : "Đăng nhập"}</button><p role="status">{busy ? "Đang chờ máy chủ xác minh mã BTC." : waitSeconds ? `Chờ ${waitSeconds} giây trước lần thử tiếp theo.` : "Phiên dùng tối đa 8 giờ; đăng xuất sẽ thu hồi phiên hiện tại."}</p>
      </form>
      <p className="helper btc-dev-note">Bản phát triển: đăng nhập BTC thật (OQ-02) chưa chốt; mã chỉ dành cho dữ liệu hư cấu.</p>
    </section>
  </div>;
}
