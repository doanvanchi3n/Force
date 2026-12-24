"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { UserProfile } from "../contracts/btc-access";
import { ROLE_DEFINITIONS } from "../domain/rbac";
import { BuildingIcon, EyeIcon, EyeOffIcon, ShieldIcon, TicketIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { cleanDisplayName, PosterSticker } from "./PosterUi";

type AuthMode = "login" | "register" | "reset";

const noopSubscribe = () => () => {};
const readTabParam = (): "login" | "register" =>
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "register"
    ? "register"
    : "login";
const serverTabParam = (): "login" | "register" => "login";

function routeAfterAuth(router: ReturnType<typeof useRouter>, profile?: UserProfile) {
  const nextParam = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") : null;
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") && nextParam !== "/login" ? nextParam : null;
  if (safeNext) {
    router.push(safeNext);
  } else if (profile?.role === "admin") {
    router.push("/admin");
  } else if (profile?.role === "organizer" || profile?.role === "member") {
    router.push("/btc");
  } else {
    router.push("/me");
  }
  router.refresh();
}

export function UnifiedLogin() {
  const router = useRouter();
  const initialTab = useSyncExternalStore(noopSubscribe, readTabParam, serverTabParam);
  const [selectedMode, setSelectedMode] = useState<AuthMode | null>(null);
  const mode: AuthMode = selectedMode ?? initialTab;

  // Shared / Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Register state
  const [displayName, setDisplayName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Reset password via OTP state
  const [resetStep, setResetStep] = useState<"email" | "verify">("email");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [existingUser, setExistingUser] = useState<UserProfile | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (active && b?.data?.authenticated && b.data.profile) {
          setExistingUser(b.data.profile as UserProfile);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function logoutExisting() {
    setBusy(true);
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => undefined);
    setExistingUser(null);
    setBusy(false);
    router.refresh();
  }

  function switchMode(next: AuthMode) {
    setSelectedMode(next);
    setError("");
    setInfo("");
    if (next === "reset") {
      setResetStep("email");
      setOtp("");
      setNewPassword("");
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.email || body?.fieldErrors?.password || body?.message || "Email hoặc mật khẩu không đúng.");
      } else {
        routeAfterAuth(router, body?.data?.profile as UserProfile | undefined);
      }
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    if (password !== confirmPassword) {
      setError("Mật khẩu nhập lại không khớp.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password, confirmPassword }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(
          body?.fieldErrors?.displayName ||
            body?.fieldErrors?.email ||
            body?.fieldErrors?.password ||
            body?.fieldErrors?.confirmPassword ||
            body?.message ||
            "Chưa tạo được tài khoản.",
        );
      } else {
        routeAfterAuth(router, body?.data?.profile as UserProfile | undefined);
      }
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSendResetOtp(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.email || body?.message || "Chưa gửi được mã xác nhận.");
      } else {
        setResetStep("verify");
        setInfo("Đã gửi mã xác nhận 6 số tới hộp thư của bạn. Hãy kiểm tra cả thư mục Spam nếu chưa thấy.");
      }
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otp, newPassword }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(
          body?.fieldErrors?.code ||
            body?.fieldErrors?.newPassword ||
            body?.message ||
            "Mã xác nhận không đúng hoặc đã hết hạn.",
        );
      } else {
        routeAfterAuth(router, body?.data?.profile as UserProfile | undefined);
      }
    } catch {
      setError("Không kết nối được máy chủ. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  if (existingUser) {
    const target =
      existingUser.role === "admin"
        ? { href: "/admin", label: "Vào Cổng Quản trị (Admin)", icon: <ShieldIcon size={16} /> }
        : existingUser.role === "organizer" || existingUser.role === "member" || existingUser.clubs.length > 0
          ? { href: "/btc", label: "Vào Không gian Câu lạc bộ", icon: <BuildingIcon size={16} /> }
          : { href: "/me", label: "Vào Vé & Hồ sơ của tôi", icon: <TicketIcon size={16} /> };
    return (
      <div className="login-center">
        <div className="login-card" style={{ textAlign: "center" }}>
          <PosterSticker tone="blue" rotate={8}>ĐÃ ĐĂNG NHẬP</PosterSticker>
          <p className="eyebrow">Phiên hiện tại</p>
          <PageHeading>Xin chào {cleanDisplayName(existingUser.displayName)}</PageHeading>
          <p className="helper">
            {existingUser.email} · <strong>{ROLE_DEFINITIONS[existingUser.role]?.label ?? existingUser.role}</strong>
          </p>
          <div style={{ display: "grid", gap: 10, marginTop: 18 }}>
            <Link className="button primary" href={target.href}>
              {target.icon} {target.label}
            </Link>
            <Link className="button secondary" href="/">Khám phá sự kiện</Link>
            <button type="button" className="button secondary" disabled={busy} onClick={() => void logoutExisting()}>
              Đăng xuất để đổi tài khoản
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="login-center">
      <div className="login-card">
        <PosterSticker tone={mode === "register" ? "orange" : "yellow"} rotate={10}>
          {mode === "register" ? "CHÀO MỪNG" : mode === "reset" ? "XÁC MINH EMAIL" : "ĐĂNG NHẬP NHANH"}
        </PosterSticker>

        {mode !== "reset" && (
          <div className="auth-segmented" role="tablist" aria-label="Chế độ tài khoản">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
            >
              Đăng ký
            </button>
          </div>
        )}

        {mode === "login" && (
          <form onSubmit={handleLogin} noValidate>
            <p className="eyebrow">Tài khoản Force</p>
            <PageHeading>Đăng nhập</PageHeading>
            <p className="helper" style={{ fontSize: ".9375rem" }}>
              Nhập email và mật khẩu của bạn. Hệ thống tự chuyển đến đúng không gian làm việc theo vai trò.
            </p>
            <div className="field">
              <label htmlFor="u-email">Email</label>
              <input
                id="u-email"
                type="email"
                autoComplete="email"
                placeholder="ban@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                autoFocus
                required
              />
            </div>
            <div className="field">
              <label htmlFor="u-password">Mật khẩu</label>
              <div className="password-input-wrap">
                <input
                  id="u-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShowPw((v) => !v)}
                >
                  {showPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
              {error && <p className="field-error">{error}</p>}
            </div>
            <button className="button primary" style={{ width: "100%" }} disabled={busy}>
              {busy ? "Đang đăng nhập…" : "Đăng nhập"}
            </button>
            <div className="auth-links-row">
              <button type="button" className="btc-link-button" onClick={() => switchMode("reset")} disabled={busy}>
                Quên mật khẩu hoặc chưa đặt mật khẩu?
              </button>
              <button type="button" className="btc-link-button" onClick={() => switchMode("register")} disabled={busy}>
                Tạo tài khoản mới
              </button>
            </div>
          </form>
        )}

        {mode === "register" && (
          <form onSubmit={handleRegister} noValidate>
            <p className="eyebrow">Tạo tài khoản sinh viên</p>
            <PageHeading>Đăng ký Force</PageHeading>
            <p className="helper" style={{ fontSize: ".9375rem" }}>
              Chỉ mất 15 giây để tạo tài khoản, không cần chờ mã OTP qua email.
            </p>
            <div className="field">
              <label htmlFor="r-name">Họ và tên</label>
              <input
                id="r-name"
                autoComplete="name"
                placeholder="Nguyễn Văn A"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={busy}
                autoFocus
                required
              />
            </div>
            <div className="field">
              <label htmlFor="r-email">Email</label>
              <input
                id="r-email"
                type="email"
                autoComplete="email"
                placeholder="ban@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="r-password">Mật khẩu (tối thiểu 6 ký tự)</label>
              <div className="password-input-wrap">
                <input
                  id="r-password"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShowPw((v) => !v)}
                >
                  {showPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="r-confirm">Nhập lại mật khẩu</label>
              <div className="password-input-wrap">
                <input
                  id="r-confirm"
                  type={showConfirmPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showConfirmPw ? "Ẩn mật khẩu nhập lại" : "Hiện mật khẩu nhập lại"}
                  onClick={() => setShowConfirmPw((v) => !v)}
                >
                  {showConfirmPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
              {error && <p className="field-error">{error}</p>}
            </div>
            <button className="button primary" style={{ width: "100%" }} disabled={busy}>
              {busy ? "Đang tạo tài khoản…" : "Tạo tài khoản"}
            </button>
          </form>
        )}

        {mode === "reset" && resetStep === "email" && (
          <form onSubmit={handleSendResetOtp} noValidate>
            <p className="eyebrow">Khôi phục / Đặt mật khẩu</p>
            <PageHeading>Đặt lại mật khẩu</PageHeading>
            <p className="helper" style={{ fontSize: ".9375rem" }}>
              Nhập email tài khoản của bạn. Chúng tôi sẽ gửi mã OTP 6 số để xác minh và đặt mật khẩu mới.
            </p>
            <div className="field">
              <label htmlFor="rs-email">Email của bạn</label>
              <input
                id="rs-email"
                type="email"
                autoComplete="email"
                placeholder="ban@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
                autoFocus
                required
              />
              {error && <p className="field-error">{error}</p>}
            </div>
            <button className="button primary" style={{ width: "100%" }} disabled={busy}>
              {busy ? "Đang gửi mã…" : "Gửi mã xác nhận"}
            </button>
            <div style={{ marginTop: 12 }}>
              <button type="button" className="btc-link-button" onClick={() => switchMode("login")} disabled={busy}>
                ← Quay lại đăng nhập
              </button>
            </div>
          </form>
        )}

        {mode === "reset" && resetStep === "verify" && (
          <form onSubmit={handleConfirmReset} noValidate>
            <p className="eyebrow">Bước 2 / 2</p>
            <PageHeading>Nhập mã & mật khẩu mới</PageHeading>
            <p className="helper" style={{ fontSize: ".9375rem" }}>
              Mã 6 số đã gửi tới <strong>{email}</strong> (hiệu lực 10 phút).
            </p>
            {info && (
              <div className="notice info" role="status">
                <p>{info}</p>
              </div>
            )}
            <div className="field">
              <label htmlFor="rs-otp">Mã xác nhận 6 số</label>
              <input
                id="rs-otp"
                className="login-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                disabled={busy}
                autoFocus
                required
              />
            </div>
            <div className="field">
              <label htmlFor="rs-new-pass">Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <div className="password-input-wrap">
                <input
                  id="rs-new-pass"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={busy}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPw ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                  onClick={() => setShowPw((v) => !v)}
                >
                  {showPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
              {error && <p className="field-error">{error}</p>}
            </div>
            <button className="button primary" style={{ width: "100%" }} disabled={busy}>
              {busy ? "Đang cập nhật…" : "Lưu mật khẩu & Đăng nhập"}
            </button>
            <div className="btc-otp-actions">
              <button
                type="button"
                className="btc-link-button"
                onClick={() => {
                  setResetStep("email");
                  setOtp("");
                  setError("");
                }}
                disabled={busy}
              >
                ← Đổi email
              </button>
              <button type="button" className="btc-link-button" onClick={(ev) => void handleSendResetOtp(ev)} disabled={busy}>
                Gửi lại mã
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
