"use client";
import { useEffect, useState } from "react";
import type { UserProfile } from "../contracts/btc-access";
import { ArrowLeftIcon, CheckCircleIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { ColorSwatchPicker, LoadingSkeleton } from "./UiPrimitives";

const CLUB_CATEGORIES = ["Công nghệ", "Kỹ năng", "Học thuật", "Truyền thông", "Nghệ thuật", "Thể thao", "Tình nguyện"];

export function ClubProposalForm() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checking, setChecking] = useState(true);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Công nghệ");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [coverTone, setCoverTone] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submittedSlug, setSubmittedSlug] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (body?.data?.authenticated && body.data.profile) {
          const p = body.data.profile as UserProfile;
          setUser(p);
          setContactEmail(p.email);
        }
      })
      .finally(() => setChecking(false));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/clubs/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, category, tagline, description, contactEmail, coverTone }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.name || body?.fieldErrors?.slug || body?.message || "Chưa gửi được đề xuất CLB.");
      } else {
        setSubmittedSlug(body.data.slug as string);
      }
    } catch {
      setError("Mất kết nối máy chủ. Thử lại sau.");
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return <LoadingSkeleton variant="table" />;
  }

  if (!user) {
    return (
      <div className="login-center">
        <div className="login-card" style={{ textAlign: "center" }}>
          <p className="eyebrow">Mở Câu lạc bộ trên Force</p>
          <PageHeading>Đăng nhập để gửi đề xuất CLB</PageHeading>
          <p className="helper">
            Bạn cần đăng nhập trước khi đăng ký thành lập CLB. Sau khi Quản trị viên phê duyệt, tài khoản của bạn sẽ tự động trở thành <strong>Chủ nhiệm CLB</strong>.
          </p>
          <Link className="button primary" href="/login?next=/clubs/register">
            Đăng nhập để tiếp tục
          </Link>
        </div>
      </div>
    );
  }

  if (submittedSlug) {
    return (
      <div className="panel narrow poster-form" style={{ textAlign: "center" }}>
        <span className="empty-state-ic" style={{ margin: "0 auto 12px", background: "var(--success-soft)", color: "var(--success)" }} aria-hidden="true">
          <CheckCircleIcon size={26} />
        </span>
        <p className="eyebrow">Đã gửi thành công</p>
        <PageHeading>Đề xuất CLB đang chờ duyệt</PageHeading>
        <p>
          Hồ sơ đề xuất CLB <strong>{name}</strong> (mã <code>{submittedSlug}</code>) đã được chuyển tới Quản trị viên hệ thống.
        </p>
        <div className="notice info" style={{ textAlign: "left" }}>
          <strong>Điều gì diễn ra tiếp theo?</strong>
          <p>
            Khi Quản trị viên phê duyệt, hệ thống sẽ gửi email thông báo tới <strong>{user.email}</strong> và tự động nâng quyền tài khoản của bạn thành <strong>Chủ nhiệm CLB</strong> để tạo và vận hành sự kiện tại khu Ban tổ chức.
          </p>
        </div>
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="button primary" href="/me">
            Về trang cá nhân
          </Link>
          <Link className="button secondary" href="/clubs">
            Xem các CLB
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="panel narrow poster-form">
      <Link className="back-link icon-inline" href="/clubs" style={{ width: "fit-content" }}>
        <ArrowLeftIcon size={16} /> Danh sách câu lạc bộ
      </Link>
      <p className="eyebrow">Đăng ký Câu lạc bộ chủ quản</p>
      <PageHeading>Đề xuất mở CLB mới</PageHeading>
      <p className="helper">
        Người đề xuất: <strong>{user.displayName}</strong> ({user.email}). Khi được Quản trị viên duyệt, bạn sẽ trở thành Chủ nhiệm CLB này.
      </p>

      {error && (
        <div className="notice danger" role="alert">
          <p>{error}</p>
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="c-name">Tên câu lạc bộ *</label>
          <input
            id="c-name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="VD: CLB AI & Robotics Sinh viên"
            disabled={busy}
          />
        </div>
        <div className="btc-form-row">
          <div className="field">
            <label htmlFor="c-cat">Lĩnh vực hoạt động</label>
            <select id="c-cat" value={category} onChange={(e) => setCategory(e.target.value)} disabled={busy}>
              {CLUB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="c-email">Email liên hệ CLB</label>
            <input
              id="c-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              disabled={busy}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="c-tag">Khẩu hiệu ngắn</label>
          <input
            id="c-tag"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Cùng học hỏi, chế tạo và chia sẻ đam mê công nghệ."
            disabled={busy}
          />
        </div>
        <div className="field">
          <label htmlFor="c-desc">Giới thiệu mục tiêu & hoạt động dự kiến</label>
          <textarea
            id="c-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mô tả định hướng hoạt động, đối tượng sinh viên tham gia, các sự kiện dự kiến tổ chức..."
            disabled={busy}
          />
        </div>
        <div className="field">
          <label>Tông màu nhận diện CLB</label>
          <ColorSwatchPicker value={coverTone} onChange={setCoverTone} label="Tông màu nhận diện CLB" />
        </div>
        <button className="button primary" style={{ width: "100%" }} disabled={busy}>
          {busy ? "Đang gửi đề xuất…" : "Gửi đề xuất mở CLB"}
        </button>
      </form>
    </div>
  );
}
