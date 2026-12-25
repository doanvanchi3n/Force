"use client";
import { useState } from "react";
import type { BtcEvent } from "../contracts/btc-access";
import { hasGlobalCapability, roleBadgeLabel } from "../domain/rbac";
import { BtcShell, Checking, FailureNotice, isEventList, isPast, useBtcResource } from "./BtcSession";
import { CalendarIcon, PlusIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { FORMAT_LABELS, PosterCover } from "./PosterUi";
import { EmptyState, LoadingSkeleton, PaginationBar, SearchInput } from "./UiPrimitives";

type FilterPhase = "all" | "upcoming" | "live" | "ended" | "draft" | "cancelled";

function phaseOf(event: BtcEvent): Exclude<FilterPhase, "all"> {
  if (event.cancelled) return "cancelled";
  if (event.published === false) return "draft";
  const now = Date.now();
  if (Date.parse(event.endsAt) < now) return "ended";
  if (Date.parse(event.startsAt) <= now) return "live";
  return "upcoming";
}

const FILTERS: { id: FilterPhase; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "upcoming", label: "Sắp diễn ra" },
  { id: "live", label: "Đang diễn ra" },
  { id: "ended", label: "Đã kết thúc" },
  { id: "draft", label: "Bản nháp" },
  { id: "cancelled", label: "Đã hủy" },
];

export function BtcEventsTableView() {
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/events", isEventList);
  const [filter, setFilter] = useState<FilterPhase>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const events = data?.events ?? [];
  const filtered = events
    .filter((e) => filter === "all" || phaseOf(e) === filter)
    .filter((e) => !q.trim() || `${e.name} ${e.location} ${e.category ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)));
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const count = (id: FilterPhase) => (id === "all" ? events.length : events.filter((e) => phaseOf(e) === id).length);
  const canCreate = data
    ? hasGlobalCapability(data.principal.role, "create_event") || Boolean(data.principal.canCreateEvent)
    : false;

  return (
    <BtcShell
      principal={data?.principal}
      area="events"
      crumbs={[{ label: "Tổng quan", href: "/btc" }, { label: "Sự kiện" }]}
      busy={busy}
      onReload={data ? () => void reload() : undefined}
      onLogout={data ? () => void logout() : undefined}
    >
      {!data && !failure && (leaving ? <Checking leaving={leaving} text="Đang chuyển trang…" /> : <LoadingSkeleton variant="table" />)}
      {failure && <FailureNotice failure={failure} />}
      {data && (
        <>
          <section className="btc-hero btc-hero-row">
            <div>
              <p className="eyebrow">{roleBadgeLabel(data.principal.role)}</p>
              <PageHeading>Danh sách sự kiện</PageHeading>
              <p>Theo dõi, chỉnh sửa và quản lý người tham dự cho từng sự kiện được phân công.</p>
            </div>
            {canCreate && (
              <Link className="button primary" href="/btc/events/new">
                <PlusIcon size={16} /> Tạo sự kiện
              </Link>
            )}
          </section>

          <section className="btc-card" style={{ padding: 0, overflow: "hidden" }}>
            <div className="btc-tabs" style={{ margin: 0, padding: "0 16px" }} role="tablist">
              <ul>
                {FILTERS.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      role="tab"
                      className="btc-tab"
                      aria-selected={filter === f.id}
                      onClick={() => {
                        setFilter(f.id);
                        setPage(1);
                      }}
                    >
                      {f.label} <small className="badge neutral">{count(f.id)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="btc-toolbar" style={{ padding: "14px 16px", margin: 0, borderBottom: "1px solid var(--border)" }}>
              <SearchInput
                value={q}
                onChange={(next) => {
                  setQ(next);
                  setPage(1);
                }}
                placeholder="Tìm theo tên sự kiện, địa điểm, thể loại…"
                ariaLabel="Tìm sự kiện"
              />
            </div>

            {paged.length ? (
              <>
                <div className="btc-table-wrap" style={{ border: 0, borderRadius: 0, boxShadow: "none" }}>
                  <table className="btc-table">
                    <thead>
                      <tr>
                        <th scope="col">Sự kiện</th>
                        <th scope="col">Thời gian</th>
                        <th scope="col">Hình thức</th>
                        <th scope="col">Đăng ký</th>
                        <th scope="col">Trạng thái</th>
                        <th scope="col">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paged.map((e) => {
                        const phase = phaseOf(e);
                        const active = e.activeCount ?? 0;
                        const pct = e.capacity ? Math.min(100, Math.round((active / e.capacity) * 100)) : null;
                        return (
                          <tr key={e.eventCode}>
                            <td>
                              <div style={{ display: "flex", gap: 12, alignItems: "center", minWidth: 200 }}>
                                <PosterCover
                                  tone={e.coverTone ?? 0}
                                  category={e.category ?? "Hội thảo"}
                                  eventCode={e.eventCode}
                                  title={e.name}
                                  size="sm"
                                />
                                <div>
                                  <strong>
                                    <Link href={`/btc/events/${e.eventCode}`}>{e.name}</Link>
                                  </strong>
                                  <span>
                                    {e.category ?? "Hội thảo"} · {e.location}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <strong>
                                {new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: e.timezone }).format(new Date(e.startsAt))}
                              </strong>
                              <span>
                                {new Intl.DateTimeFormat("vi-VN", { timeStyle: "short", timeZone: e.timezone }).format(new Date(e.startsAt))} –{" "}
                                {new Intl.DateTimeFormat("vi-VN", { timeStyle: "short", timeZone: e.timezone }).format(new Date(e.endsAt))}
                              </span>
                            </td>
                            <td>{FORMAT_LABELS[e.format ?? "offline"]}</td>
                            <td>
                              <strong>
                                {active}
                                {e.capacity ? ` / ${e.capacity}` : " · tự do"}
                              </strong>
                              {pct !== null && (
                                <div className="poster-bar" style={{ maxWidth: 120 }}>
                                  <span style={{ width: `${pct}%` }} />
                                </div>
                              )}
                            </td>
                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                                <span
                                  className={`btc-phase ${
                                    phase === "live" ? "live" : phase === "ended" || phase === "cancelled" ? "past" : "open"
                                  }`}
                                >
                                  {FILTERS.find((x) => x.id === phase)?.label}
                                </span>
                                {e.approvalStatus === "pending_review" && (
                                  <span className="badge warning" style={{ fontSize: ".7rem", padding: "2px 8px" }}>Chờ Admin duyệt</span>
                                )}
                                {e.approvalStatus === "rejected" && (
                                  <span className="badge danger" style={{ fontSize: ".7rem", padding: "2px 8px" }}>Cần chỉnh sửa</span>
                                )}
                                {!e.acceptingRegistrations && !isPast(e) && (
                                  <span className="helper" style={{ margin: 0 }}>
                                    Đóng đăng ký
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: 8 }}>
                                <Link className="button secondary sm" href={`/btc/events/${e.eventCode}`}>
                                  Quản lý
                                </Link>
                                {e.permissions.includes("edit_event") && (
                                  <Link className="button secondary sm" href={`/btc/events/${e.eventCode}/edit`}>
                                    Sửa
                                  </Link>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <PaginationBar page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
              </>
            ) : (
              <div style={{ padding: 20 }}>
                <EmptyState
                  icon={<CalendarIcon size={22} />}
                  title="Không có sự kiện phù hợp"
                  description="Thử đổi bộ lọc hoặc tạo sự kiện mới."
                  action={
                    canCreate ? (
                      <Link className="button primary sm" href="/btc/events/new">
                        <PlusIcon size={14} /> Tạo sự kiện
                      </Link>
                    ) : undefined
                  }
                />
              </div>
            )}
          </section>
        </>
      )}
    </BtcShell>
  );
}
