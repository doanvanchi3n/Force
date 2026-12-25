"use client";
import { useMemo, useState } from "react";
import type { ClubSummary, EventDto } from "../contracts/registration";
import { ArrowLeftIcon, ArrowRightIcon, BuildingIcon, CalendarIcon, CheckIcon, PlusIcon, SearchIcon, UsersIcon, XIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { TicketCard } from "./PosterUi";
import { EmptyState } from "./UiPrimitives";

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
  const totalFollowers = useMemo(
    () => clubs.reduce((sum, c) => sum + (c.followerCount ?? 0), 0),
    [clubs],
  );
  const mosaicClubs = useMemo(() => {
    const withCover = clubs.filter((c) => Boolean(c.coverImageUrl?.trim()));
    return withCover.slice(0, 4);
  }, [clubs]);

  return (
    <div className="poster-shell">
      {/* Khối 1: Poster Hero nền kem ấm — đồng bộ 100% với trang Khám phá (/) */}
      <section className="poster-hero">
        <div className="poster-hero-copy">
          <p className="eyebrow poster-eyebrow">Cộng đồng sinh viên VKU · Force</p>
          <PageHeading>
            <span className="poster-h1-line">Câu lạc bộ &amp; Đội nhóm</span>
            <span className="poster-hl orange">Kết nối đam mê VKU</span>
          </PageHeading>
          <p className="poster-hero-desc">
            Khám phá các câu lạc bộ, đội nhóm học thuật, thể thao, nghệ thuật và tình nguyện đang hoạt động để theo dõi sự kiện phù hợp với bạn.
          </p>
          <form
            className="poster-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("danh-ba-clb")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <SearchIcon size={17} className="poster-search-icon" />
            <input
              aria-label="Tìm câu lạc bộ"
              placeholder="Tìm tên, viết tắt (VIC, VSC…) hoặc lĩnh vực"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q && (
              <button
                type="button"
                className="poster-search-clear"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setQ("")}
              >
                <XIcon size={14} />
              </button>
            )}
            <button className="button primary sm" type="submit">
              Tìm kiếm
            </button>
          </form>
          {!loadFailed && clubs.length > 0 && (
            <div className="poster-hero-stats" aria-label="Tổng quan cộng đồng câu lạc bộ">
              <div>
                <strong>{clubs.length}</strong>
                <span>câu lạc bộ</span>
              </div>
              <div>
                <strong>{categoryEntries.length}</strong>
                <span>lĩnh vực hoạt động</span>
              </div>
              <div>
                <strong>{totalFollowers}</strong>
                <span>lượt theo dõi</span>
              </div>
            </div>
          )}
        </div>

        <div className="poster-hero-art club-hero-mosaic-wrap">
          {mosaicClubs.length > 0 ? (
            <div className="club-hero-mosaic" aria-label="Hình ảnh hoạt động câu lạc bộ VKU">
              {mosaicClubs.map((club) => (
                <Link key={club.slug} href={`/clubs/${club.slug}`} className="club-hero-mosaic-tile">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={club.coverImageUrl}
                    alt={`Hoạt động ${club.name}`}
                    loading="eager"
                    decoding="async"
                  />
                  <span className="club-hero-mosaic-label">{club.shortName || club.category}</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="club-cover-placeholder" aria-hidden="true">
              <div className="club-cover-placeholder-mark">
                <BuildingIcon size={26} />
                <span>Cộng đồng CLB VKU</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Khối 2: Dải danh bạ CLB xanh Cobalt-Indigo trầm thanh lịch — dùng chung với (/) */}
      <section className="poster-band" id="danh-ba-clb">
        <div className="poster-band-head">
          <div className="poster-band-title-row">
            <div>
              <h2>Danh bạ câu lạc bộ</h2>
              <p>Chọn lĩnh vực để tìm câu lạc bộ đúng sở thích và theo dõi sự kiện mới.</p>
            </div>
            {!loadFailed && clubs.length > 0 && (
              <div className="poster-band-meta" aria-live="polite">
                <span>
                  Hiển thị <strong>{filtered.length}</strong> / {clubs.length} CLB
                </span>
                {isFiltered && (
                  <button
                    type="button"
                    className="poster-reset-link"
                    onClick={() => {
                      setQ("");
                      setCat("all");
                    }}
                  >
                    Xóa lọc
                  </button>
                )}
              </div>
            )}
          </div>

          {!loadFailed && categoryEntries.length > 1 && (
            <div className="poster-chips" role="group" aria-label="Lọc theo lĩnh vực">
              <button
                type="button"
                className="poster-chip"
                aria-pressed={cat === "all"}
                onClick={() => setCat("all")}
              >
                Tất cả <span className="poster-chip-count">{clubs.length}</span>
              </button>
              {categoryEntries.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  className="poster-chip"
                  aria-pressed={cat === name}
                  onClick={() => setCat(name)}
                >
                  {name} <span className="poster-chip-count">{count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {loadFailed ? (
          <div className="panel poster-band-empty">
            <h3>Chưa tải được danh sách câu lạc bộ</h3>
            <p>Kiểm tra kết nối máy chủ rồi tải lại trang.</p>
          </div>
        ) : clubs.length === 0 ? (
          <div className="panel poster-band-empty">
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
          </div>
        ) : filtered.length === 0 ? (
          <div className="panel poster-band-empty">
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
          </div>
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

                  <h3 className="club-card-title">
                    <Link href={`/clubs/${club.slug}`}>{club.name}</Link>
                  </h3>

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
                    <Link className="event-card-cta" href={`/clubs/${club.slug}`}>
                      Xem chi tiết <ArrowRightIcon size={14} />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Khối 3: Dải kết nền kem ấm — đồng bộ với (/) */}
      <section className="poster-vibe">
        <div className="poster-vibe-head">
          <div>
            <p className="eyebrow poster-eyebrow-orange">Khởi tạo cộng đồng mới</p>
            <h2>
              Bạn có ý tưởng <span>CLB mới?</span>
            </h2>
            <p>Gửi đề xuất thành lập câu lạc bộ để Ban quản trị xét duyệt và mở trang quản lý sự kiện riêng.</p>
          </div>
          <div className="poster-vibe-cta">
            <Link className="button primary" href="/">
              Khám phá sự kiện <ArrowRightIcon size={15} />
            </Link>
            <Link className="button orange" href="/clubs/register">
              <PlusIcon size={15} /> Đề xuất mở CLB mới
            </Link>
          </div>
        </div>
      </section>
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
