"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseBtcEmail, parseBtcOtp } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";

const RESEND_SECONDS = 60;
async function post(url: string, payload: unknown, invalid: string) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: controller.signal });
    const body = await response.json();
    if (response.status === 429) throw new AppError("RATE_LIMITED", 429, "Đã đạt giới hạn thử. Hãy chờ rồi thử lại.", undefined, Math.min(60, Math.max(1, Number(response.headers.get("retry-after")) || 60)));
    if (response.status === 401 || response.status === 422) throw new AppError("NOT_AUTHENTICATED", response.status, invalid);
    if (response.status === 503) throw new AppError("TEMPORARY_FAILURE", 503, "Chưa gửi được email. Hãy thử lại sau ít phút.");
    if (!response.ok || typeof body?.requestId !== "string") throw new Error("Unavailable");
    return body.data as Record<string, unknown>;
  } finally { window.clearTimeout(timeout); }
}
/** Đăng nhập BTC hai bước: email → mã 6 số gửi qua email (10 phút, tối đa 5 lần thử). */
export function BtcLoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const sending = useRef(false);
  const mounted = useRef(false);
  const summary = useRef<HTMLDivElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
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
  useEffect(() => { if (step === "code" && !message) codeInput.current?.focus(); }, [step, message]);
  useEffect(() => { if (!waitSeconds) return; const timer = window.setTimeout(() => setWaitSeconds(0), waitSeconds * 1_000); return () => window.clearTimeout(timer); }, [waitSeconds]);
  useEffect(() => { if (!resendIn) return; const timer = window.setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1_000); return () => window.clearTimeout(timer); }, [resendIn]);
  function fail(error: unknown) {
    if (!mounted.current) return;
    setMessage(error instanceof AppError ? error.message : "Chưa xác định được kết quả. Kết nối lại rồi thử lại.");
    if (error instanceof AppError && error.retryAfter) setWaitSeconds(error.retryAfter);
  }
  async function run(task: () => Promise<void>) {
    if (sending.current || waitSeconds) return;
    if (!navigator.onLine) { setMessage("Đang mất kết nối. Kết nối lại rồi thử lại."); return; }
    sending.current = true; setBusy(true);
    try { await task(); } catch (error) { fail(error); }
    finally { sending.current = false; if (mounted.current) setBusy(false); }
  }
  async function sendCode() {
    setMessage(""); setFieldError("");
    let normalized: string;
    try { normalized = parseBtcEmail({ email }); }
    catch (error) { setFieldError((error as AppError).fieldErrors?.email ?? "Kiểm tra lại email."); setMessage("Kiểm tra lại email."); return; }
    await run(async () => {
      await post("/api/btc/login-code", { email: normalized }, "Kiểm tra lại email.");
      if (!mounted.current) return;
      setEmail(normalized); setCode(""); setStep("code"); setResendIn(RESEND_SECONDS);
    });
  }
  async function verify() {
    setMessage(""); setFieldError("");
    let input: { email: string; code: string };
    try { input = parseBtcOtp({ email, code }); }
    catch (error) { setFieldError((error as AppError).fieldErrors?.code ?? "Nhập đủ 6 chữ số."); setMessage("Kiểm tra lại mã xác nhận."); return; }
    await run(async () => {
      const data = await post("/api/btc/session", input, "Mã không đúng hoặc đã hết hạn. Kiểm tra email mới nhất hoặc gửi lại mã.");
      if (data?.authenticated !== true) throw new Error("Invalid login");
      if (!mounted.current) return;
      setCode(""); router.push("/btc");
    });
  }
  function changeEmail() { setStep("email"); setCode(""); setMessage(""); setFieldError(""); setResendIn(0); }
  const locked = busy || !!waitSeconds;
  const status = busy ? (step === "email" ? "Đang gửi mã tới email…" : "Đang xác minh mã…") : waitSeconds ? `Chờ ${waitSeconds} giây trước lần thử tiếp theo.` : step === "code" ? "Mã có hiệu lực 10 phút, tối đa 5 lần nhập sai." : "Phiên dùng tối đa 8 giờ; đăng xuất sẽ thu hồi phiên hiện tại.";
  return <main id="main" className="btc-login">
    <section className="btc-login-intro" aria-labelledby="btc-intro-title">
      <p className="btc-logo"><span className="btc-logo-mark" aria-hidden="true">F</span><span className="btc-logo-text">force<em>.</em></span></p>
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
        <div className="notice info" style={{ marginBottom: 14 }}>
          <strong>Đã có mật khẩu?</strong>
          <p style={{ margin: 0 }}>
            <Link href="/login">Đăng nhập nhanh bằng Email & Mật khẩu tại /login →</Link>
          </p>
        </div>
        {step === "email"
          ? <p id="btc-login-help" className="btc-login-lead">Nhập email đã được Ban tổ chức thêm vào hệ thống. Chúng tôi sẽ gửi mã xác nhận 6 số.</p>
          : <p id="btc-login-help" className="btc-login-lead">Nếu <strong>{email}</strong> có quyền BTC, mã 6 số vừa được gửi tới hộp thư đó.</p>}
        {notice && !message && step === "email" && <div className="notice info" role="status"><h2>{notice === "logged_out" ? "Đã đăng xuất" : "Cần đăng nhập BTC"}</h2><p>{notice === "logged_out" ? "Phiên BTC trên trình duyệt này đã được thu hồi." : "Phiên BTC chưa có, đã hết hạn hoặc đã bị thu hồi. Đăng nhập lại để tiếp tục."}</p></div>}
        {message && <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-login-error-title"><h2 id="btc-login-error-title">Chưa đăng nhập được</h2><p>{message}</p>{fieldError && <p><a href={step === "email" ? "#btcEmail" : "#btcCode"}>{fieldError}</a></p>}</div>}
        {step === "email"
          ? <form noValidate aria-describedby="btc-login-help" onSubmit={(e) => { e.preventDefault(); void sendCode(); }}>
            <div className="field"><label htmlFor="btcEmail">Email <span>(bắt buộc)</span></label><input id="btcEmail" name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false} autoCapitalize="none" required placeholder="ten@clb.edu.vn" value={email} onChange={(e) => setEmail(e.target.value)} disabled={locked} aria-invalid={!!fieldError} aria-describedby={fieldError ? "btc-email-error" : undefined} />{fieldError && <p id="btc-email-error" className="field-error">{fieldError}</p>}</div>
            <button className="button primary" disabled={locked}>{busy ? "Đang gửi…" : "Gửi mã đăng nhập"}</button>
            <p role="status">{status}</p>
          </form>
          : <form noValidate aria-describedby="btc-login-help" onSubmit={(e) => { e.preventDefault(); void verify(); }}>
            <div className="field"><label htmlFor="btcCode">Mã xác nhận <span>(6 chữ số)</span></label><input ref={codeInput} id="btcCode" name="code" className="btc-otp-input" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={7} spellCheck={false} required placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} disabled={locked} aria-invalid={!!fieldError} aria-describedby={`btc-code-help${fieldError ? " btc-code-error" : ""}`} /><p id="btc-code-help" className="helper">Kiểm tra cả thư mục Spam/Quảng cáo nếu chưa thấy email.</p>{fieldError && <p id="btc-code-error" className="field-error">{fieldError}</p>}</div>
            <button className="button primary" disabled={locked}>{busy ? "Đang xác minh…" : "Đăng nhập"}</button>
            <p role="status">{status}</p>
            <div className="btc-otp-actions">
              <button type="button" className="btc-link-button" onClick={() => void sendCode()} disabled={locked || resendIn > 0}>{resendIn > 0 ? `Gửi lại mã sau ${resendIn} giây` : "Gửi lại mã"}</button>
              <button type="button" className="btc-link-button" onClick={changeEmail} disabled={busy}>Đổi email</button>
            </div>
          </form>}
        <p className="btc-login-alt">
          <Link href="/login">Đăng nhập bằng Email & Mật khẩu →</Link>
          <br />
          <Link href="/">← Về trang sự kiện cho người tham dự</Link>
        </p>
      </div>
    </section>
  </main>;
}
