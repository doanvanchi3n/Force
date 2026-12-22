"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMock } from "../../../../src/mock/store";
import { Sticker } from "../../../../src/mock/ui";

const DEMO = [
  { email: "giabao@example.com", label: "Người tham gia" },
  { email: "minhanh@example.com", label: "Ban tổ chức" },
  { email: "thuha@example.com", label: "Cộng tác viên" },
];

export default function LoginPage() {
  const { users, login, notify } = useMock();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const known = users.find((u) => u.email === email.trim().toLowerCase());

  function finish() {
    login(email, name);
    const next = new URLSearchParams(window.location.search).get("next");
    const staff = known && known.role !== "participant";
    notify(`Xin chào ${known?.name || name || email}!`);
    router.push(next && next.startsWith("/mock") ? next : staff ? "/mock/btc" : "/mock/me");
  }

  return (
    <div className="mk-login">
      <div className="mk-card">
        <Sticker tone="yellow" rotate={12}>KHÔNG MẬT KHẨU</Sticker>
        {step === "email" ? <form onSubmit={(e) => {
          e.preventDefault();
          if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Nhập email hợp lệ, ví dụ ten@example.com"); return; }
          setError(""); setStep("otp"); notify("Đã gửi mã 6 số tới email (bản mẫu: nhập 6 số bất kỳ)", "info");
        }}>
          <h1>Đăng nhập</h1>
          <p className="mk-muted">Không cần mật khẩu. Nhập email, chúng tôi gửi mã đăng nhập 6 số.</p>
          <div className="mk-field"><label htmlFor="l-email">Email</label><input id="l-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby="l-err" autoFocus />{error && <p id="l-err" className="hint" style={{ color: "var(--mk-red)" }}>{error}</p>}</div>
          <button className="mk-pill-btn big block">Gửi mã đăng nhập</button>
          <p className="mk-small mk-muted" style={{ marginTop: 18, marginBottom: 6 }}>Tài khoản mẫu để xem thử:</p>
          <div style={{ display: "grid", gap: 6 }}>{DEMO.map((d) => <button key={d.email} type="button" className="mk-btn ghost sm" style={{ justifyContent: "space-between" }} onClick={() => { setEmail(d.email); setStep("otp"); }}><span>{d.email}</span><span className="mk-muted">{d.label}</span></button>)}</div>
        </form> : <form onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{6}$/.test(otp)) { setError("Mã gồm 6 chữ số"); return; }
          if (!known && name.trim().length < 2) { setError("Nhập họ tên để tạo tài khoản"); return; }
          finish();
        }}>
          <h1>Nhập mã</h1>
          <p className="mk-muted">Mã đã gửi tới <strong>{email}</strong>, hiệu lực 10 phút.</p>
          {!known && <div className="mk-field"><label htmlFor="l-name">Họ và tên <span className="mk-muted">(lần đầu đăng nhập)</span></label><input id="l-name" value={name} onChange={(e) => setName(e.target.value)} /></div>}
          <div className="mk-field"><label htmlFor="l-otp">Mã 6 số</label><input id="l-otp" className="mk-otp" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} autoFocus />{error && <p className="hint" style={{ color: "var(--mk-red)" }}>{error}</p>}</div>
          <button className="mk-pill-btn big block">Đăng nhập</button>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
            <button type="button" className="mk-btn ghost sm" onClick={() => { setStep("email"); setOtp(""); setError(""); }}>← Đổi email</button>
            <button type="button" className="mk-btn ghost sm" onClick={() => notify("Đã gửi lại mã", "info")}>Gửi lại mã</button>
          </div>
        </form>}
      </div>
    </div>
  );
}
