"use client";
import Link from "next/link";
import { useState } from "react";
import { FORMAT_LABEL } from "../../../../src/mock/data";
import { activeCount, fmtShort, fmtTime, phaseOf, type Phase } from "../../../../src/mock/format";
import { useMock } from "../../../../src/mock/store";
import { Cover, Empty, PhasePill } from "../../../../src/mock/ui";

const FILTERS: { id: Phase | "all"; label: string }[] = [
  { id: "all", label: "Tất cả" }, { id: "upcoming", label: "Sắp diễn ra" }, { id: "live", label: "Đang diễn ra" }, { id: "ended", label: "Đã kết thúc" }, { id: "draft", label: "Bản nháp" }, { id: "cancelled", label: "Đã hủy" },
];

export default function BtcEventsPage() {
  const { events, regs } = useMock();
  const [f, setF] = useState<Phase | "all">("all");
  const [q, setQ] = useState("");
  const list = events
    .filter((e) => f === "all" || phaseOf(e) === f)
    .filter((e) => !q.trim() || e.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const count = (id: Phase | "all") => (id === "all" ? events.length : events.filter((e) => phaseOf(e) === id).length);

  return (
    <>
      <div className="mk-page-head"><div><h1>Sự kiện</h1><p className="mk-muted">Tạo, chỉnh sửa và theo dõi đăng ký của từng sự kiện.</p></div><Link className="mk-btn" href="/mock/btc/events/new">+ Tạo sự kiện</Link></div>
      <section className="mk-card mk-table-card">
        <div className="mk-tabs" style={{ padding: "0 12px", margin: 0 }} role="tablist">{FILTERS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={f === x.id} onClick={() => setF(x.id)}>{x.label}<span className="count">{count(x.id)}</span></button>)}</div>
        <div className="mk-table-tools"><input aria-label="Tìm sự kiện" placeholder="🔎 Tìm theo tên sự kiện…" value={q} onChange={(e) => setQ(e.target.value)} /><div style={{ display: "flex", gap: 8 }}><button type="button" className="mk-btn ghost sm">⬇ Xuất danh sách</button></div></div>
        {list.length ? <div className="mk-table-wrap"><table className="mk-table">
          <thead><tr><th>Sự kiện</th><th>Thời gian</th><th>Hình thức</th><th>Đăng ký</th><th>Trạng thái</th><th aria-label="Thao tác" /></tr></thead>
          <tbody>{list.map((e) => {
            const n = activeCount(e.id, regs); const pct = e.capacity ? Math.min(100, Math.round((n / e.capacity) * 100)) : null;
            return <tr key={e.id}>
              <td><div className="mk-cell-main"><Cover event={e} size="sm" /><div><strong><Link href={`/mock/btc/events/${e.slug}`}>{e.title}</Link></strong><span>{e.category} · {e.location}</span></div></div></td>
              <td><strong style={{ fontWeight: 600 }}>{fmtShort(e.startsAt)}</strong><br /><span className="mk-small mk-muted">{fmtTime(e.startsAt)} – {fmtTime(e.endsAt)}</span></td>
              <td>{FORMAT_LABEL[e.format]}</td>
              <td style={{ minWidth: 140 }}><span className="mk-small"><strong>{n}</strong>{e.capacity ? ` / ${e.capacity}` : " · không giới hạn"}</span>{pct !== null && <div className="mk-bar" style={{ marginTop: 4 }}><span style={{ width: `${pct}%` }} /></div>}</td>
              <td><PhasePill event={e} />{e.published && !e.registrationOpen && phaseOf(e) === "upcoming" && <div className="mk-small mk-muted">Đóng đăng ký</div>}</td>
              <td><div className="mk-row-actions"><Link className="mk-btn ghost sm" href={`/mock/btc/events/${e.slug}`}>Quản lý</Link><Link className="mk-btn ghost sm" href={`/mock/btc/events/${e.slug}/edit`} aria-label={`Sửa ${e.title}`}>✏️</Link></div></td>
            </tr>;
          })}</tbody>
        </table></div> : <Empty icon="🗓️" title="Không có sự kiện"><Link className="mk-btn" href="/mock/btc/events/new">Tạo sự kiện đầu tiên</Link></Empty>}
        <div className="mk-table-foot"><span>Hiển thị {list.length} / {events.length} sự kiện</span><span>Trang 1 / 1</span></div>
      </section>
    </>
  );
}
