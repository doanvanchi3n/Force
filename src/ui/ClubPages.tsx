"use client";
import { useMemo, useState } from "react";
import type { ClubSummary, EventDto } from "../contracts/registration";
import { ArrowLeftIcon, ArrowRightIcon, BuildingIcon, CalendarIcon, CheckIcon, PlusIcon, UsersIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { TicketCard } from "./PosterUi";
import { EmptyState, SearchInput } from "./UiPrimitives";

function monogramOf(name: string, shortName?: string) {
  const cleanShort = shortName?.trim();
  if (cleanShort && cleanShort.length <= 5) return cleanShort.toUpperCase();
  if (cleanShort) {
    const words = cleanShort.split(/\s+/).filter(Boolean);
    if (words.length >= 2) return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    return cleanShort.slice(0, 4).toUpperCase();
  }
  const words = name.replace(/^(câu lạc bộ|clb|đội|nhóm)\s+/i, "").trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "CLB";
}

function ClubMediaBanner({
  src,
  alt,
  category,
  className = "",
  variant = "card",
}: {
  src?: string;
  alt: string;
  category: string;
  className?: string;
  variant?: "card" | "detail";
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src?.trim()) && !failed;

  return (
    <div className={`club-media-banner club-media-banner--${variant} ${className}`.trim()}>
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading={variant === "detail" ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="club-cover-placeholder" aria-hidden="true">
          <div className="club-cover-placeholder-mark">
            <BuildingIcon size={variant === "detail" ? 28 : 22} />
            <span>{category}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function ClubLogoMark({
  src,
  name,
  shortName,
  size = "card",
}: {
  src?: string;
  name: string;
  shortName?: string;
  size?: "card" | "detail";
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src?.trim()) && !failed;
  const label = monogramOf(name, shortName);

  return (
    <div className={`club-logo-mark club-logo-mark--${size}${showImage ? " has-image" : " is-placeholder"}`}>
      {showImage ? (
        <img
          src={src}
          alt={`Logo ${name}`}
          loading={size === "detail" ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span aria-label={`Biểu trưng mặc định cho ${name}`} title={name}>
          {label.length <= 4 ? label : <BuildingIcon size={size === "detail" ? 28 : 22} />}
        </span>
      )}
    </div>
  );
}

export function ClubsListView({ clubs, loadFailed = false }: { clubs: ClubSummary[]; loadFailed?: boolean }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");

  const categoryEntries = useMemo(() => {
    const counts = new Map<string, number>();
    for (const club of clubs) {
      const key = club.category?.trim();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi"));
  }, [clubs]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return clubs
      .filter((c) => cat === "all" || c.category === cat)
      .filter(
        (c) =>
          !needle ||
          `${c.name} ${c.shortName ?? ""} ${c.tagline ?? ""} ${c.description ?? ""} ${c.category}`
            .toLowerCase()
            .includes(needle),
      );
  }, [clubs, q, cat]);

  const isFiltered = q.trim().length > 0 || cat !== "all";

  return (
    <div className="club-directory-shell">
      <section className="club-page-head">
        <div className="club-page-head-copy">
          <p className="eyebrow">Cộng đồng sinh viên VKU · Force</p>
          <PageHeading>Câu lạc bộ &amp; Đội nhóm</PageHeading>
          <p>
            Khám phá các câu lạc bộ, đội nhóm học thuật, thể thao, nghệ thuật và tình nguyện đang hoạt động để theo dõi sự kiện phù hợp với bạn.
          </p>
          {!loadFailed && clubs.length > 0 && (
            <div className="club-head-stats" aria-label="Tổng quan cộng đồng câu lạc bộ">
              <span><strong>{clubs.length}</strong> câu lạc bộ</span>
              <span aria-hidden="true">·</span>
              <span><strong>{categoryEntries.length}</strong> lĩnh vực hoạt động</span>
            </div>
          )}
        </div>
        <Link className="button orange" href="/clubs/register">
          <PlusIcon size={16} /> Đề xuất mở CLB mới
        </Link>
      </section>

      {!loadFailed && clubs.length > 0 && (
        <section className="club-toolbar" aria-label="Tìm kiếm và lọc câu lạc bộ">
          <div className="club-filter-bar">
            <SearchInput
              value={q}
              onChange={setQ}
              placeholder="Tìm tên, viết tắt (VIC, VSC…) hoặc lĩnh vực"
              ariaLabel="Tìm câu lạc bộ"
            />
            <div className="club-result-meta" aria-live="polite">
              <span>
                Hiển thị <strong>{filtered.length}</strong> / {clubs.length} CLB
              </span>
              {isFiltered && (
                <button
                  type="button"
                  className="club-reset-link"
                  onClick={() => {
                    setQ("");
                    setCat("all");
                  }}
                >
                  Xóa lọc
                </button>
              )}
            </div>
          </div>
          {categoryEntries.length > 1 && (
            <div className="club-filter-chips" role="group" aria-label="Lọc theo lĩnh vực">
              <button type="button" aria-pressed={cat === "all"} onClick={() => setCat("all")}>
                Tất cả <span>{clubs.length}</span>
              </button>
              {categoryEntries.map(([name, count]) => (
                <button key={name} type="button" aria-pressed={cat === name} onClick={() => setCat(name)}>
                  {name} <span>{count}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {loadFailed ? (
        <div className="notice warning">
          <h2>Chưa tải được danh sách câu lạc bộ</h2>
          <p>Kiểm tra kết nối máy chủ rồi tải lại trang.</p>
        </div>
      ) : clubs.length === 0 ? (
        <EmptyState
          icon={<BuildingIcon size={24} />}
          title="Chưa có câu lạc bộ nào"
          description="Bạn có thể gửi đề xuất thành lập câu lạc bộ mới để bắt đầu tổ chức sự kiện."
          action={
            <Link className="button primary sm" href="/clubs/register">
              <PlusIcon size={14} /> Đề xuất mở CLB
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<BuildingIcon size={24} />}
          title="Không tìm thấy câu lạc bộ phù hợp"
          description="Thử đổi từ khóa tìm kiếm hoặc chọn lại lĩnh vực hoạt động khác."
          action={
            <button
              type="button"
              className="button secondary sm"
              onClick={() => {
                setQ("");
                setCat("all");
              }}
            >
              Bỏ bộ lọc
            </button>
          }
        />
      ) : (
        <div className="club-grid-rich">
          {filtered.map((club) => (
            <article key={club.slug} className="club-card-rich">
              <Link href={`/clubs/${club.slug}`} className="club-card-cover-link" tabIndex={-1} aria-hidden="true">
                <ClubMediaBanner
                  src={club.coverImageUrl}
                  alt={`Ảnh hoạt động ${club.name}`}
                  category={club.category}
                  variant="card"
                />
                <span className="club-card-cat-badge">{club.category}</span>
              </Link>

              <div className="club-card-body">
                <div className="club-card-identity">
                  <ClubLogoMark
                    src={club.logoUrl}
                    name={club.name}
                    shortName={club.shortName}
                    size="card"
                  />
                  <div className="club-card-badges">
                    {club.shortName && (
                      <span className="club-acronym-pill">{club.shortName}</span>
                    )}
                    {club.verified && (
                      <span className="club-verified-mark" title="CLB đã xác minh">
                        <CheckIcon size={11} /> Xác minh
                      </span>
                    )}
                  </div>
                </div>

                <h2 className="club-card-title">
                  <Link href={`/clubs/${club.slug}`}>{club.name}</Link>
                </h2>

                <p className="club-card-desc">
                  {club.tagline || club.description || "Câu lạc bộ sinh viên hoạt động tích cực trong cộng đồng."}
                </p>

                <div className="club-card-footer">
                  <span className="club-card-stats">
                    <span className="icon-inline">
                      <CalendarIcon size={14} /> <strong>{club.eventCount}</strong> sự kiện
                    </span>
                    <span className="icon-inline">
                      <UsersIcon size={14} /> <strong>{club.followerCount}</strong> theo dõi
                    </span>
                  </span>
                  <Link className="button secondary sm" href={`/clubs/${club.slug}`}>
                    Xem chi tiết <ArrowRightIcon size={14} />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function ClubDetailView({ club, events }: { club: ClubSummary; events: EventDto[] }) {
  const [email, setEmail] = useState("");
  const [followers, setFollowers] = useState(club.followerCount);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  async function follow(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      const res = await fetch(`/api/clubs/${encodeURIComponent(club.slug)}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.email || body?.message || "Chưa theo dõi được.");
      } else {
        setFollowers(body.data.followerCount);
        setStatus("Đã theo dõi câu lạc bộ thành công.");
        setEmail("");
      }
    } catch {
      setError("Mất kết nối máy chủ. Thử lại sau.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="club-detail-shell">
      <Link className="back-link icon-inline" href="/clubs" style={{ marginBottom: 0, width: "fit-content" }}>
        <ArrowLeftIcon size={16} /> Tất cả câu lạc bộ
      </Link>

      <section className="club-detail-hero">
        <ClubMediaBanner
          src={club.coverImageUrl}
          alt={`Ảnh hoạt động ${club.name}`}
          category={club.category}
          variant="detail"
        />
        <div className="club-detail-hero-inner">
          <div className="club-detail-logo-wrap">
            <ClubLogoMark
              src={club.logoUrl}
              name={club.name}
              shortName={club.shortName}
              size="detail"
            />
          </div>
          <div className="club-detail-hero-copy">
            <div className="club-detail-meta">
              <span className="club-card-cat-inline">{club.category}</span>
              {club.shortName && <span className="club-acronym-pill">{club.shortName}</span>}
              {club.verified && (
                <span className="club-verified-mark">
                  <CheckIcon size={11} /> CLB đã xác minh
                </span>
              )}
            </div>
            <PageHeading>{club.name}</PageHeading>
            <p className="club-detail-tagline">{club.tagline || club.description}</p>
            <div className="club-detail-stats">
              <span className="icon-inline">
                <CalendarIcon size={15} /> <strong>{events.length}</strong> sự kiện công khai
              </span>
              <span className="icon-inline">
                <UsersIcon size={15} /> <strong>{followers}</strong> người theo dõi
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="poster-detail-body">
        <div className="poster-detail-main">
          <section className="panel club-about-panel">
            <h2>Giới thiệu hoạt động</h2>
            <p>{club.description || "Câu lạc bộ đang cập nhật thêm thông tin giới thiệu."}</p>
          </section>

          <section>
            <div className="club-section-heading">
              <h2>Sự kiện do CLB tổ chức ({events.length})</h2>
            </div>
            {events.length ? (
              <div className="ticket-grid" style={{ marginTop: 16 }}>
                {events.map((e, i) => (
                  <TicketCard key={e.publicCode} event={e} index={i} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<CalendarIcon size={24} />}
                title="Chưa có sự kiện công khai"
                description="Hãy theo dõi câu lạc bộ để nhận cập nhật ngay khi có chương trình hoặc workshop mới."
              />
            )}
          </section>
        </div>

        <aside className="poster-aside">
          <section className="panel club-follow-panel">
            <h2>Theo dõi CLB</h2>
            <p className="helper">Nhập email để cập nhật các sự kiện sắp tới của {club.name}.</p>
            <form onSubmit={follow} noValidate>
              <div className="field" style={{ marginTop: 12 }}>
                <label htmlFor="follow-email">Email của bạn</label>
                <input
                  id="follow-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.test"
                  disabled={busy}
                  aria-invalid={!!error}
                />
                {error && <p className="field-error">{error}</p>}
              </div>
              <button className="button primary" style={{ width: "100%" }} disabled={busy}>
                {busy ? "Đang gửi…" : "Theo dõi CLB"}
              </button>
              {status && (
                <p className="notice success" role="status">
                  {status}
                </p>
              )}
            </form>
            {club.contactEmail && (
              <p className="helper" style={{ marginTop: 16 }}>
                Liên hệ: <strong>{club.contactEmail}</strong>
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
