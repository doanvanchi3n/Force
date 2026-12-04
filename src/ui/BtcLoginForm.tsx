"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseBtcAccess } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

async function requestBtcSession(accessCode: string) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch("/api/btc/session", { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode }), signal: controller.signal });
    const body = await response.json();
    if (response.status === 429) throw new AppError("RATE_LIMITED", 429, "Đã đạt giới hạn thử đăng nhập. Hãy chờ rồi thử lại.", undefined, Math.min(60, Math.max(1, Number(response.headers.get("retry-after")) || 60)));
    if (response.status === 401 || response.status === 422) throw new AppError("NOT_AUTHENTICATED", response.status, "Chưa đăng nhập được. Kiểm tra mã BTC được cấp hoặc liên hệ quản trị viên.");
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
  const [notice, setNotice] = useState<"expired" | "logged_out" | null>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    // Đã có phiên hợp lệ thì vào thẳng danh sách sự kiện; lý do chuyển về chỉ là nhãn hiển thị, không là quyền.
    const reason = new URLSearchParams(window.location.search).get("reason");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Đọc query sau hydration.
    setNotice(reason === "expired" || reason === "logged_out" ? reason : null);
    const controller = new AbortController();
    fetch("/api/btc/events", { cache: "no-store", signal: controller.signal })
      .then((response) => { if (response.ok && mounted.current) router.replace("/btc"); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [router]);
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
  return <main id="main" className="btc-login">
    <section className="btc-login-intro" aria-labelledby="btc-intro-title">
      <p className="btc-logo"><span className="btc-logo-mark" aria-hidden="true">f</span><span className="btc-logo-text">force<em>.</em></span></p>
      <div className="btc-login-copy">
        <p className="btc-sidebar-tag">Ban tổ chức</p>
        <h2 id="btc-intro-title">Đón đúng người,<br />ghi nhận đúng sự kiện.</h2>
        <ul className="btc-login-points">
          <li><strong>Một nơi cho mọi sự kiện</strong>Theo dõi số đăng ký và người tham dự của từng sự kiện CLB.</li>
          <li><strong>Đón tiếp nhanh tại cửa</strong>Tra cứu, đối chiếu và ghi nhận tham dự trên cùng một màn hình.</li>
          <li><strong>Bảo mật theo sự kiện</strong>Mỗi tài khoản chỉ thao tác trên đúng sự kiện được giao.</li>
        </ul>
      </div>
      <p className="btc-login-foot">© 2026 Force · Nền tảng sự kiện CLB</p>
    </section>
    <section className="btc-login-panel">
      <div className="btc-login-form">
        <PageHeading>Đăng nhập BTC</PageHeading>
        <p id="btc-login-help" className="btc-login-lead">Nhập mã truy cập do quản trị viên cấp để vào không gian quản lý sự kiện.</p>
        {notice && !message && <div className="notice info" role="status"><h2>{notice === "logged_out" ? "Đã đăng xuất" : "Cần đăng nhập BTC"}</h2><p>{notice === "logged_out" ? "Phiên BTC trên trình duyệt này đã được thu hồi." : "Phiên BTC chưa có, đã hết hạn hoặc đã bị thu hồi. Đăng nhập lại để tiếp tục."}</p></div>}
        <form noValidate aria-describedby="btc-login-help" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {message && <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-login-error-title"><h2 id="btc-login-error-title">Chưa đăng nhập được</h2><p>{message}</p>{fieldError && <p><a href="#accessCode">{fieldError}</a></p>}</div>}
          <div className="field"><label htmlFor="accessCode">Mã truy cập BTC <span>(bắt buộc)</span></label><input id="accessCode" name="accessCode" type="password" autoComplete="off" spellCheck={false} autoCapitalize="none" required placeholder="Ví dụ: 12.a1b2c3…" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} disabled={busy || !!waitSeconds} aria-invalid={!!fieldError} aria-describedby={`btc-code-help${fieldError ? " btc-code-error" : ""}`} /><p id="btc-code-help" className="helper">Gồm số tài khoản, dấu chấm và phần bí mật. Mã của người tham dự không dùng được ở đây.</p>{fieldError && <p id="btc-code-error" className="field-error">{fieldError}</p>}</div>
          <button className="button primary" disabled={busy || !!waitSeconds}>{busy ? "Đang xác minh…" : "Đăng nhập"}</button><p role="status">{busy ? "Đang chờ máy chủ xác minh mã BTC." : waitSeconds ? `Chờ ${waitSeconds} giây trước lần thử tiếp theo.` : "Phiên dùng tối đa 8 giờ; đăng xuất sẽ thu hồi phiên hiện tại."}</p>
        </form>
        <p className="btc-login-alt"><Link href="/">← Về trang sự kiện cho người tham dự</Link></p>
      </div>
    </section>
  </main>;
}
