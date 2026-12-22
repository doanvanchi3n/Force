"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CATEGORIES, FORMAT_LABEL, type EventFormat } from "../../../src/mock/data";
import { phaseOf } from "../../../src/mock/format";
import { useMock } from "../../../src/mock/store";
import { Cover, Empty, EventCard, Sticker } from "../../../src/mock/ui";

type When = "upcoming" | "ended" | "all";

export default function ExplorePage() {
  const { events, regs } = useMock();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string>("all");
  const [format, setFormat] = useState<EventFormat | "all">("all");
  const [when, setWhen] = useState<When>("upcoming");

  const visible = events.filter((e) => e.published && !e.cancelled);
  const list = useMemo(() => visible
    .filter((e) => (when === "all" ? true : when === "ended" ? phaseOf(e) === "ended" : phaseOf(e) !== "ended"))
    .filter((e) => cat === "all" || e.category === cat)
    .filter((e) => format === "all" || e.format === format)
    .filter((e) => !q.trim() || `${e.title} ${e.summary} ${e.tags.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (when === "ended" ? b.startsAt.localeCompare(a.startsAt) : a.startsAt.localeCompare(b.startsAt))), [visible, when, cat, format, q]);
  const upcoming = visible.filter((e) => phaseOf(e) !== "ended").sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];

  return (
    <>
      <section className="mk-hero">
        <div className="mk-hero-copy">
          <h1 className="mk-display">
            <span>Sự kiện CLB</span>
            <span className="hl orange">Hội thảo · Workshop</span>
            <span className="hl yellow">Cuộc thi · Giao lưu</span>
            <span className="hl blue">Đăng ký 1 phút</span>
          </h1>
          <Sticker tone="orange" rotate={-12} className="mk-hero-sticker">HẾT MÌNH</Sticker>
          <p>Force là nơi các câu lạc bộ đăng sự kiện, sinh viên tìm và đăng ký trong một phút, rồi theo dõi mọi thứ ở trang cá nhân.</p>
          <form className="mk-search" role="search" onSubmit={(e) => { e.preventDefault(); document.getElementById("su-kien")?.scrollIntoView({ behavior: "smooth" }); }}>
            <input aria-label="Tìm sự kiện" placeholder="Tìm theo tên, chủ đề…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="mk-pill-btn" type="submit">Tìm</button>
          </form>
          <div className="mk-hero-stats">
            <div><strong>{upcoming.length}</strong><span>sự kiện sắp tới</span></div>
            <div><strong>{regs.filter((r) => r.status !== "cancelled").length}</strong><span>lượt đăng ký</span></div>
            <div><strong>6</strong><span>câu lạc bộ</span></div>
          </div>
        </div>
        <div className="mk-hero-art">
          {next && <Link href={`/mock/events/${next.slug}`} className="mk-hero-feature">
            <Cover event={next} size="lg" />
            <span className="mk-hero-feature-cap"><small>Sắp diễn ra</small>{next.title}</span>
          </Link>}
          <Sticker tone="yellow" rotate={-8} className="mk-hero-sticker-2">VUI LÀ CHÍNH ☺</Sticker>
        </div>
      </section>

      <section className="mk-band blue" id="su-kien">
        <div className="mk-wrap">
          <div className="mk-band-head">
            <h2 className="mk-display">{when === "ended" ? "Sự kiện đã qua" : "Sự kiện sắp tới"}</h2>
            <div className="mk-band-filters">
              <div className="mk-chips" role="group" aria-label="Thể loại">
                <button type="button" className="mk-chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>Tất cả</button>
                {CATEGORIES.map((c) => <button key={c} type="button" className="mk-chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
              </div>
              <div className="mk-chips">
                <select aria-label="Hình thức" value={format} onChange={(e) => setFormat(e.target.value as EventFormat | "all")}>
                  <option value="all">Mọi hình thức</option>
                  {(Object.keys(FORMAT_LABEL) as EventFormat[]).map((f) => <option key={f} value={f}>{FORMAT_LABEL[f]}</option>)}
                </select>
                <div className="mk-seg" role="group" aria-label="Thời gian">
                  {([["upcoming", "Sắp tới"], ["ended", "Đã qua"], ["all", "Tất cả"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={when === v} onClick={() => setWhen(v)}>{l}</button>)}
                </div>
              </div>
            </div>
          </div>
          {list.length ? <div className="mk-ticket-grid">{list.map((e, i) => <EventCard key={e.id} event={e} index={i} />)}</div>
            : <div className="mk-card"><Empty icon="🔍" title="Không có sự kiện phù hợp"><p>Thử bỏ bớt bộ lọc hoặc đổi từ khóa.</p></Empty></div>}
        </div>
      </section>

      <section className="mk-collage" aria-label="Khoảnh khắc sự kiện">
        {visible.slice(0, 6).map((e, i) => <div key={e.id} className={`mk-collage-tile t${i}`}><Cover event={e} size="md" /></div>)}
        <Sticker tone="orange" rotate={-14} className="mk-collage-s1">ĐI CÙNG NHAU</Sticker>
        <Sticker tone="yellow" rotate={10} className="mk-collage-s2">NĂNG LƯỢNG ✦</Sticker>
        <Sticker tone="blue" rotate={-6} className="mk-collage-s3">☺ VUI LÀ CHÍNH</Sticker>
      </section>

      <section className="mk-vibe">
        <div className="mk-wrap">
          <p className="mk-vibe-big mk-display">Cùng nhau <small>tham gia để hiểu</small> tỏa sáng</p>
          <div className="mk-vibe-strip">{visible.slice(0, 4).map((e) => <Cover key={e.id} event={e} />)}</div>
          <div className="mk-vibe-cta"><Link className="mk-pill-btn big" href="#su-kien">Xem sự kiện</Link><Link className="mk-pill-btn big ghost" href="/mock/btc">Bạn là Ban tổ chức?</Link></div>
        </div>
      </section>
    </>
  );
}
