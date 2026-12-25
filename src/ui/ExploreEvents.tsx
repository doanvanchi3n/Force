"use client";
import { useMemo, useState } from "react";
import type { ClubSummary, EventDto, EventFormat } from "../contracts/registration";
import { EventCategoryIcon, resolveEventMotif } from "./EventArtwork";
import { ArrowRightIcon, BuildingIcon, CalendarIcon, MapPinIcon, PlusIcon, SearchIcon, UsersIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { FORMAT_LABELS, PosterCover, TicketCard } from "./PosterUi";

type When = "upcoming" | "ended" | "all";
type SortBy = "featured" | "popular" | "rating" | "soonest";
const CATEGORIES = ["Hội thảo", "Workshop", "Giao lưu", "Cuộc thi", "Tình nguyện", "Thể thao"];

function formatCompactSchedule(event: EventDto) {
  const start = new Date(event.startsAt);
  const day = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: event.timezone,
  }).format(start);
  const time = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: event.timezone,
  }).format(start);
  return `${day} · ${time}`;
}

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
    <div className="poster-shell">
      {/* Khối 1: Poster Hero nền kem ấm — tiết chế, thẳng gọn, không sticker nghiêng */}
      <section className="poster-hero">
        <div className="poster-hero-copy">
          <p className="eyebrow poster-eyebrow">Cộng đồng sinh viên VKU · Force</p>
          <PageHeading>
            <span className="poster-h1-line">Sự kiện CLB</span>
            <span className="poster-hl orange">Hội thảo · Workshop · Cuộc thi</span>
            <span className="poster-hl blue">Đăng ký 1 phút</span>
          </PageHeading>
          <p className="poster-hero-desc">
            Force là nơi các câu lạc bộ đăng sự kiện, sinh viên tìm và đăng ký trong một phút, giữ vé QR cá nhân và theo dõi điểm danh minh bạch.
          </p>
          <form
            className="poster-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              document.getElementById("su-kien")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <SearchIcon size={17} className="poster-search-icon" />
            <input
              aria-label="Tìm sự kiện"
              placeholder="Tìm theo tên, chủ đề, địa điểm…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button className="button primary sm" type="submit">
              Tìm kiếm
            </button>
          </form>
          <div className="poster-hero-stats" aria-label="Thống kê nhanh">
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
              <span className="explore-feature-scrim" aria-hidden="true" />
              <div className="explore-feature-top">
                <span className="explore-feature-badge">
                  <EventCategoryIcon
                    motif={resolveEventMotif(next.category ?? "Hội thảo", next.publicCode, next.name)}
                    size={13}
                    strokeWidth={2}
                  />
                  {isEnded(next) ? "Sự kiện nổi bật" : "Sắp diễn ra"} · {next.category ?? "Hội thảo"}
                </span>
              </div>
              <div className="explore-feature-bottom">
                <h3>{next.name}</h3>
                <div className="explore-feature-meta">
                  <span>
                    <CalendarIcon size={14} /> {formatCompactSchedule(next)}
                  </span>
                  <span>
                    <MapPinIcon size={14} /> {next.location}
                  </span>
                </div>
                <span className="explore-feature-link">
                  Xem chi tiết &amp; đăng ký <ArrowRightIcon size={15} />
                </span>
              </div>
            </Link>
          ) : (
            <div className="poster-hero-feature is-empty">
              <PosterCover tone={0} category="Hội thảo" size="lg" />
            </div>
          )}
        </div>
      </section>

      {/* Khối 2: Dải sự kiện xanh Cobalt-Indigo trầm thanh lịch */}
      <section className="poster-band" id="su-kien">
        <div className="poster-band-head">
          <div className="poster-band-title-row">
            <div>
              <h2>{when === "ended" ? "Sự kiện đã qua" : when === "upcoming" ? "Sự kiện sắp tới" : "Tất cả sự kiện"}</h2>
              <p>Lọc theo lĩnh vực, câu lạc bộ hoặc hình thức để tìm hoạt động phù hợp.</p>
            </div>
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
                  <EventCategoryIcon category={c} size={14} strokeWidth={1.9} />
                  {c}
                  <span className="poster-chip-count">{categoryCounts.get(c) ?? 0}</span>
                </button>
              ))}
            </div>

            <div className="poster-filter-controls">
              <div className="poster-selects">
                {clubs.length > 0 && (
                  <select aria-label="Câu lạc bộ" value={clubSlug} onChange={(e) => setClubSlug(e.target.value)}>
                    <option value="all">Mọi câu lạc bộ</option>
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
              </div>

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
          <div className="panel poster-band-empty">
            <h3>Chưa tải được danh sách sự kiện</h3>
            <p>Không thể kết nối máy chủ dữ liệu lúc này. Hãy thử tải lại trang.</p>
          </div>
        ) : list.length ? (
          <div className="event-grid-clean">
            {list.map((e, i) => (
              <TicketCard key={e.publicCode} event={e} index={i} />
            ))}
          </div>
        ) : (
          <div className="panel poster-band-empty">
            <h3>Không có sự kiện phù hợp</h3>
            <p>Thử bỏ bớt bộ lọc hoặc đổi từ khóa tìm kiếm.</p>
            {isFiltered && (
              <button type="button" className="button secondary sm" onClick={resetFilters}>
                Bỏ bộ lọc
              </button>
            )}
          </div>
        )}
      </section>

      {/* Khối 3: Dải cộng đồng CLB nền kem ấm liền mạch */}
      {featuredClubs.length > 0 && (
        <section className="poster-vibe" aria-label="Câu lạc bộ nổi bật">
          <div className="poster-vibe-head">
            <div>
              <p className="eyebrow poster-eyebrow-orange">Hệ sinh thái câu lạc bộ</p>
              <h2>
                Cùng nhau <span>tỏa sáng</span>
              </h2>
              <p>Theo dõi các câu lạc bộ, đội nhóm đang hoạt động tại VKU để không bỏ lỡ sự kiện mới.</p>
            </div>
            <div className="poster-vibe-cta">
              <Link className="button primary" href="/clubs">
                Khám phá {clubs.length} CLB <ArrowRightIcon size={15} />
              </Link>
              <Link className="button orange" href="/clubs/register">
                <PlusIcon size={15} /> Đề xuất mở CLB
              </Link>
            </div>
          </div>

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
        </section>
      )}
    </div>
  );
}
