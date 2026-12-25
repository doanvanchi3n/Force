"use client";
import { useMemo, useState } from "react";
import type { ClubSummary, EventDto, EventFormat } from "../contracts/registration";
import { EventCategoryIcon } from "./EventArtwork";
import { ArrowRightIcon, BuildingIcon, PlusIcon, UsersIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { FORMAT_LABELS, PosterCover, PosterSticker, TicketCard } from "./PosterUi";

type When = "upcoming" | "ended" | "all";
type SortBy = "featured" | "popular" | "rating" | "soonest";
const CATEGORIES = ["Hội thảo", "Workshop", "Giao lưu", "Cuộc thi", "Tình nguyện", "Thể thao"];

export function ExploreEvents({
  events,
  clubs,
  loadFailed = false,
}: {
  events: EventDto[];
  clubs: ClubSummary[];
  loadFailed?: boolean;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [format, setFormat] = useState<EventFormat | "all">("all");
  const [clubSlug, setClubSlug] = useState<string>("all");
  const [when, setWhen] = useState<When>("all");
  const [sortBy, setSortBy] = useState<SortBy>("featured");
  const [now] = useState(() => Date.now());

  const list = useMemo(() => {
    const isEnded = (e: EventDto) => Date.parse(e.endsAt) < now;
    return events
      .filter((e) => (when === "all" ? true : when === "ended" ? isEnded(e) : !isEnded(e)))
      .filter((e) => cat === "all" || (e.category ?? "Hội thảo") === cat)
      .filter((e) => format === "all" || (e.format ?? "offline") === format)
      .filter((e) => clubSlug === "all" || e.clubSlug === clubSlug)
      .filter((e) => {
        const needle = q.trim().toLowerCase();
        if (!needle) return true;
        return `${e.name} ${e.summary ?? ""} ${e.description} ${e.location} ${e.clubName ?? ""} ${(e.tags ?? []).join(" ")}`.toLowerCase().includes(needle);
      })
      .sort((a, b) => {
        if (sortBy === "popular") return (b.activeRegistrations ?? 0) - (a.activeRegistrations ?? 0);
        if (sortBy === "rating") return (b.avgRating ?? 0) - (a.avgRating ?? 0);
        if (sortBy === "featured") {
          const fDiff = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
          if (fDiff !== 0) return fDiff;
        }
        return when === "ended" ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt);
      });
  }, [events, when, cat, format, clubSlug, q, sortBy, now]);

  const isEnded = (e: EventDto) => Date.parse(e.endsAt) < now;
  const isFiltered = Boolean(q.trim() || cat !== "all" || format !== "all" || clubSlug !== "all" || when !== "all");

  const upcoming = events.filter((e) => !isEnded(e));
  const next = upcoming[0] ?? events[0];
  const totalRegs = events.reduce((acc, e) => acc + (e.activeRegistrations ?? 0), 0);

  const featuredClubs = useMemo(() => {
    const withMedia = clubs.filter((c) => Boolean(c.logoUrl?.trim()));
    const withoutMedia = clubs.filter((c) => !c.logoUrl?.trim());
    return [...withMedia, ...withoutMedia].slice(0, 6);
  }, [clubs]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of events) {
      const k = e.category ?? "Hội thảo";
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [events]);

  function resetFilters() {
    setQ("");
    setCat("all");
    setFormat("all");
    setClubSlug("all");
    setWhen("all");
  }

  return (
    <div style={{ display: "grid", gap: 0 }}>
      {/* Khối 1: Original Energetic Poster Hero (35f89ea) + New Bespoke SVG Artwork */}
      <section className="poster-hero">
        <div className="poster-hero-copy">
          <PageHeading>
            <span>Sự kiện CLB</span>
            <span className="hl orange">Hội thảo · Workshop</span>
            <span className="hl yellow">Cuộc thi · Giao lưu</span>
            <span className="hl blue">Đăng ký 1 phút</span>
          </PageHeading>
          <PosterSticker tone="orange" rotate={-10} className="poster-hero-sticker">
            HẾT MÌNH
          </PosterSticker>
          <p>
            Force là nơi các câu lạc bộ đăng sự kiện, sinh viên tìm và đăng ký trong một phút, giữ vé QR và theo dõi trạng thái minh bạch.
          </p>
          <form
            className="poster-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("su-kien")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <input
              aria-label="Tìm sự kiện"
              placeholder="Tìm theo tên, chủ đề, địa điểm…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button className="button primary" type="submit">
              Tìm
            </button>
          </form>
          <div className="poster-hero-stats">
            <div>
              <strong>{upcoming.length}</strong>
              <span>sự kiện sắp tới</span>
            </div>
            <div>
              <strong>{totalRegs}</strong>
              <span>lượt đăng ký</span>
            </div>
            <div>
              <strong>{clubs.length}</strong>
              <span>câu lạc bộ</span>
            </div>
          </div>
        </div>
        <div className="poster-hero-art">
          {next ? (
            <Link href={`/events/${next.publicCode}`} className="poster-hero-feature">
              <PosterCover
                tone={next.coverTone ?? 0}
                category={next.category ?? "Hội thảo"}
                eventCode={next.publicCode}
                title={next.name}
                size="lg"
              />
              <span className="poster-hero-feature-scrim" aria-hidden="true" />
              <span className="poster-hero-feature-cap">
                <small>{isEnded(next) ? "Sự kiện nổi bật" : "Sắp diễn ra"}</small>
                <br />
                {next.name}
              </span>
            </Link>
          ) : (
            <PosterCover tone={0} category="Hội thảo" size="lg" />
          )}
          <PosterSticker tone="yellow" rotate={-8} className="poster-hero-sticker-2">
            VUI LÀ CHÍNH
          </PosterSticker>
        </div>
      </section>

      {/* Khối 2: Vivid Blue Band (#3B36F4) + Tilted Serrated Ticket Cards */}
      <section className="poster-band" id="su-kien">
        <div className="poster-band-head">
          <div className="poster-band-title-row">
            <h2>{when === "ended" ? "Sự kiện đã qua" : when === "upcoming" ? "Sự kiện sắp tới" : "Tất cả sự kiện"}</h2>
            <div className="poster-band-meta" aria-live="polite">
              <span>
                Hiển thị <strong>{list.length}</strong> / {events.length} sự kiện
              </span>
              {isFiltered && (
                <button type="button" className="poster-reset-link" onClick={resetFilters}>
                  Bỏ bộ lọc
                </button>
              )}
            </div>
          </div>
          <div className="poster-band-filters">
            <div className="poster-chips" role="group" aria-label="Thể loại">
              <button type="button" className="poster-chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>
                Tất cả <span className="poster-chip-count">{events.length}</span>
              </button>
              {CATEGORIES.map((c) => (
                <button key={c} type="button" className="poster-chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                  <EventCategoryIcon category={c} size={14} strokeWidth={2} />
                  {c}
                  <span className="poster-chip-count">{categoryCounts.get(c) ?? 0}</span>
                </button>
              ))}
            </div>
            <div className="poster-chips">
              {clubs.length > 0 && (
                <select aria-label="Câu lạc bộ" value={clubSlug} onChange={(e) => setClubSlug(e.target.value)}>
                  <option value="all">Mọi CLB</option>
                  {clubs.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <select aria-label="Hình thức" value={format} onChange={(e) => setFormat(e.target.value as EventFormat | "all")}>
                <option value="all">Mọi hình thức</option>
                {(Object.keys(FORMAT_LABELS) as EventFormat[]).map((f) => (
                  <option key={f} value={f}>
                    {FORMAT_LABELS[f]}
                  </option>
                ))}
              </select>
              <select aria-label="Sắp xếp" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
                <option value="featured">Nổi bật &amp; sắp tới</option>
                <option value="popular">Phổ biến nhất</option>
                <option value="rating">Đánh giá cao nhất</option>
                <option value="soonest">Gần nhất</option>
              </select>
              <div className="poster-seg" role="group" aria-label="Thời gian">
                {(
                  [
                    ["all", "Tất cả"],
                    ["upcoming", "Sắp tới"],
                    ["ended", "Đã qua"],
                  ] as const
                ).map(([v, l]) => (
                  <button key={v} type="button" aria-pressed={when === v} onClick={() => setWhen(v)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {loadFailed ? (
          <div className="panel" style={{ color: "var(--ink)" }}>
            <h3>Chưa tải được danh sách sự kiện</h3>
            <p>Không thể kết nối máy chủ dữ liệu lúc này. Hãy thử tải lại trang.</p>
          </div>
        ) : list.length ? (
          <div className="ticket-grid">
            {list.map((e, i) => (
              <TicketCard key={e.publicCode} event={e} index={i} />
            ))}
          </div>
        ) : (
          <div className="panel" style={{ color: "var(--ink)", textAlign: "center" }}>
            <h3>Không có sự kiện phù hợp</h3>
            <p>Thử bỏ bớt bộ lọc hoặc đổi từ khóa tìm kiếm.</p>
            {isFiltered && (
              <button type="button" className="button secondary" onClick={resetFilters}>
                Bỏ bộ lọc
              </button>
            )}
          </div>
        )}
      </section>

      {/* Khối 3: Energetic Warm Cream Vibe + 6 Real VKU Clubs (no repetitive collage) */}
      <section className="poster-vibe" aria-label="Cộng đồng câu lạc bộ">
        <p className="poster-vibe-big">
          Cùng nhau <small>tham gia để hiểu</small> tỏa sáng
        </p>

        {featuredClubs.length > 0 && (
          <div className="explore-club-strip">
            {featuredClubs.map((c) => (
              <Link key={c.slug} href={`/clubs/${c.slug}`} className="explore-club-tile">
                <span className="explore-club-tile-logo">
                  {c.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logoUrl} alt={`Logo ${c.name}`} loading="eager" decoding="async" />
                  ) : (
                    <BuildingIcon size={20} />
                  )}
                </span>
                <span className="explore-club-tile-info">
                  <strong>{c.name}</strong>
                  <small>
                    {c.category} · <UsersIcon size={12} /> {c.followerCount ?? 0} theo dõi
                  </small>
                </span>
              </Link>
            ))}
          </div>
        )}

        <div className="poster-vibe-cta">
          <Link className="button primary" href="/clubs">
            Khám phá {clubs.length} CLB <ArrowRightIcon size={15} />
          </Link>
          <Link className="button orange" href="/clubs/register">
            <PlusIcon size={15} /> Đề xuất mở CLB mới
          </Link>
        </div>
      </section>
    </div>
  );
}
