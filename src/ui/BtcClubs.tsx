"use client";
import { useState } from "react";
import type { ClubRole, ClubWorkspaceDetail } from "../contracts/btc-access";
import { CLUB_ROLE_LABELS, hasGlobalCapability } from "../domain/rbac";
import { BtcShell, Checking, FailureNotice, isEventList, useBtcResource } from "./BtcSession";
import { BuildingIcon, CheckIcon, EditIcon, ExternalLinkIcon, PlusIcon, StarIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { PendingLink as Link } from "./PendingLink";
import { PosterCover } from "./PosterUi";
import { ColorSwatchPicker, ConfirmDialog, EmptyState } from "./UiPrimitives";

function isWorkspaceClubs(value: unknown): value is { clubs: ClubWorkspaceDetail[] } {
  return !!value && typeof value === "object" && Array.isArray((value as { clubs: ClubWorkspaceDetail[] }).clubs);
}

export function BtcClubsView() {
  const { data: sessionData, failure: sessionFail, busy, leaving, logout } = useBtcResource("/api/btc/events", isEventList);
  const { data: clubsData, reload: reloadClubs } = useBtcResource(
    sessionData ? "/api/btc/clubs/workspace" : "",
    isWorkspaceClubs,
  );
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Kỹ năng");
  const [contactEmail, setContactEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Edit profile state per selected club
  const [editingClub, setEditingClub] = useState<ClubWorkspaceDetail | null>(null);
  const [editTone, setEditTone] = useState(0);
  const [inviteEmail, setInviteEmail] = useState<Record<string, string>>({});
  const [inviteRole, setInviteRole] = useState<Record<string, ClubRole>>({});
  const [removeTarget, setRemoveTarget] = useState<{ club: ClubWorkspaceDetail; principalId: string; displayName: string } | null>(null);

  const canManageAll = sessionData ? hasGlobalCapability(sessionData.principal.role, "manage_clubs") : false;
  const clubs = clubsData?.clubs ?? [];

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/btc/clubs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, tagline, description, category, contactEmail }),
      });
      const body = await res.json();
      if (!res.ok) setErr(body?.fieldErrors?.clubName || body?.fieldErrors?.slug || body?.message || "Không tạo được CLB.");
      else {
        setMsg(`Đã tạo câu lạc bộ ${name}.`);
        setCreating(false);
        setName("");
        setTagline("");
        setDescription("");
        setContactEmail("");
        await reloadClubs();
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveClubProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingClub) return;
    const fd = new FormData(e.currentTarget);
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/btc/clubs/${encodeURIComponent(editingClub.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(fd.get("name") ?? ""),
          tagline: String(fd.get("tagline") ?? ""),
          description: String(fd.get("description") ?? ""),
          category: String(fd.get("category") ?? ""),
          contactEmail: String(fd.get("contactEmail") ?? ""),
          coverTone: editTone,
        }),
      });
      const body = await res.json();
      if (!res.ok) setErr(body?.message || "Không cập nhật được hồ sơ CLB.");
      else {
        setMsg(`Đã cập nhật hồ sơ CLB “${String(fd.get("name"))}”.`);
        setEditingClub(null);
        await reloadClubs();
      }
    } finally {
      setSaving(false);
    }
  }

  async function inviteMember(club: ClubWorkspaceDetail) {
    const email = (inviteEmail[club.slug] ?? "").trim();
    const clubRole = inviteRole[club.slug] ?? "staff";
    if (!email) return;
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/btc/clubs/${encodeURIComponent(club.slug)}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, clubRole }),
      });
      const body = await res.json();
      if (!res.ok) setErr(body?.fieldErrors?.email || body?.message || "Chưa thêm được thành viên.");
      else {
        setMsg(`Đã phân công ${email} (${CLUB_ROLE_LABELS[clubRole]}) vào ${club.name}.`);
        setInviteEmail((prev) => ({ ...prev, [club.slug]: "" }));
        await reloadClubs();
      }
    } finally {
      setSaving(false);
    }
  }

  async function removeMember(club: ClubWorkspaceDetail, principalId: string, displayName: string) {
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch(`/api/btc/clubs/${encodeURIComponent(club.slug)}/members`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ principalId }),
      });
      const body = await res.json();
      if (!res.ok) setErr(body?.message || "Chưa gỡ được thành viên.");
      else {
        setMsg(`Đã gỡ ${displayName} khỏi ${club.name}.`);
        await reloadClubs();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <BtcShell
      principal={sessionData?.principal}
      area="clubs"
      crumbs={[{ label: "Tổng quan", href: "/btc" }, { label: "CLB của tôi" }]}
      busy={busy || saving}
      onReload={sessionData ? () => void reloadClubs() : undefined}
      onLogout={sessionData ? () => void logout() : undefined}
    >
      {!sessionData && !sessionFail && <Checking leaving={leaving} text="Đang tải không gian câu lạc bộ…" />}
      {sessionFail && <FailureNotice failure={sessionFail} />}
      {sessionData && (
        <>
          <section className="btc-hero btc-hero-row">
            <div>
              <p className="eyebrow">Không gian Câu lạc bộ (Club Workspace)</p>
              <PageHeading>CLB & Đội ngũ quản trị</PageHeading>
              <p>Quản lý hồ sơ, uy tín câu lạc bộ và phân quyền thành viên (Chủ nhiệm / Ban điều hành / CTV) — cô lập hoàn toàn giữa các CLB.</p>
            </div>
            {canManageAll && (
              <button type="button" className="button primary" onClick={() => setCreating((v) => !v)}>
                {creating ? "Đóng form" : <><PlusIcon size={16} /> Thêm câu lạc bộ</>}
              </button>
            )}
          </section>

          {msg && <p className="notice success" role="status">{msg}</p>}
          {err && <p className="notice danger" role="alert">{err}</p>}

          {creating && canManageAll && (
            <form className="btc-card" style={{ marginBottom: 20, maxWidth: 680 }} onSubmit={create}>
              <h2>Tạo câu lạc bộ mới</h2>
              <div className="btc-form-row">
                <div className="field">
                  <label htmlFor="club-name">Tên CLB</label>
                  <input id="club-name" required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="club-cat">Lĩnh vực</label>
                  <input id="club-cat" value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label htmlFor="club-tagline">Khẩu hiệu / Giới thiệu ngắn</label>
                <input id="club-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="club-desc">Mô tả chi tiết</label>
                <textarea id="club-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="club-email">Email liên hệ</label>
                <input id="club-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
              </div>
              <button className="button primary" disabled={saving}>
                {saving ? "Đang tạo…" : "Lưu câu lạc bộ"}
              </button>
            </form>
          )}

          {editingClub && (
            <form className="btc-card" style={{ marginBottom: 20, maxWidth: 720, borderColor: "var(--primary)" }} onSubmit={saveClubProfile}>
              <h2>Chỉnh sửa hồ sơ: {editingClub.name}</h2>
              <div className="btc-form-row">
                <div className="field">
                  <label>Tên CLB</label>
                  <input name="name" required defaultValue={editingClub.name} />
                </div>
                <div className="field">
                  <label>Lĩnh vực</label>
                  <input name="category" defaultValue={editingClub.category} />
                </div>
              </div>
              <div className="btc-form-row">
                <div className="field">
                  <label>Email liên hệ</label>
                  <input name="contactEmail" type="email" defaultValue={editingClub.contactEmail} />
                </div>
              <div className="field">
                <label>Tông màu bìa CLB</label>
                <ColorSwatchPicker value={editTone} onChange={setEditTone} label="Tông màu bìa CLB" />
              </div>
              </div>
              <div className="field">
                <label>Khẩu hiệu ngắn</label>
                <input name="tagline" defaultValue={editingClub.tagline} />
              </div>
              <div className="field">
                <label>Mô tả chi tiết</label>
                <textarea name="description" rows={3} defaultValue={editingClub.description} />
              </div>
              <div className="actions">
                <button className="button primary sm" disabled={saving}>Lưu hồ sơ CLB</button>
                <button type="button" className="button secondary sm" onClick={() => setEditingClub(null)}>Hủy</button>
              </div>
            </form>
          )}

          {clubs.length === 0 ? (
            <EmptyState
              icon={<BuildingIcon size={24} />}
              title="Bạn chưa thuộc câu lạc bộ nào"
              description="Gửi đề xuất mở CLB mới hoặc nhờ Chủ nhiệm CLB mời email của bạn."
              action={<Link className="button primary sm" href="/clubs/register"><PlusIcon size={14} /> Đề xuất mở CLB mới</Link>}
            />
          ) : (
            <div style={{ display: "grid", gap: 20 }}>
              {clubs.map((c, i) => {
                const canEdit = c.myClubRole === "admin" || c.myClubRole === "lead";
                return (
                  <article key={c.slug} className="btc-card" style={{ display: "grid", gap: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                        <PosterCover tone={c.coverTone ?? i} category={c.category} size="sm" />
                        <div>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                            <span className="poster-tag orange">{c.category}</span>
                            {c.verified && (
                              <span className="badge success">
                                <CheckIcon size={12} /> Đã xác minh
                              </span>
                            )}
                            <span className="badge neutral">
                              {c.myClubRole === "admin" ? "Quản trị hệ thống" : CLUB_ROLE_LABELS[c.myClubRole]}
                            </span>
                          </div>
                          <h2 style={{ margin: "6px 0 2px" }}>{c.name}</h2>
                          <p className="helper" style={{ margin: 0 }}>{c.tagline || c.description || "Chưa có mô tả."}</p>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {canEdit && (
                          <button
                            type="button"
                            className="button secondary sm"
                            onClick={() => {
                              setEditingClub(c);
                              setEditTone(c.coverTone ?? 0);
                            }}
                          >
                            <EditIcon size={14} /> Sửa hồ sơ CLB
                          </button>
                        )}
                        <Link className="button secondary sm" href={`/clubs/${c.slug}`}>
                          Trang công khai <ExternalLinkIcon size={14} />
                        </Link>
                      </div>
                    </div>

                    <ul className="club-metrics-strip">
                      <li>
                        <span>Sự kiện đã tạo</span>
                        <strong>{c.eventCount}</strong>
                      </li>
                      <li>
                        <span>Người theo dõi</span>
                        <strong>{c.followerCount}</strong>
                      </li>
                      <li>
                        <span>Tỷ lệ check-in</span>
                        <strong style={{ color: "var(--success)" }}>{c.attendanceRate}%</strong>
                      </li>
                      <li>
                        <span>Uy tín ({c.feedbackCount} nhận xét)</span>
                        <strong>
                          {c.avgRating !== null ? (
                            <>
                              <StarIcon size={16} filled /> {c.avgRating}
                            </>
                          ) : (
                            "—"
                          )}
                        </strong>
                      </li>
                    </ul>

                    <div>
                      <h3 style={{ marginBottom: 8 }}>Thành viên ban quản trị CLB ({c.members.length})</h3>
                      {canEdit && (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                          <input
                            style={{ flex: "1 1 220px", minHeight: 38 }}
                            type="email"
                            placeholder="Email tài khoản Force cần mời (đã đăng ký tại /login)…"
                            value={inviteEmail[c.slug] ?? ""}
                            onChange={(e) => setInviteEmail((prev) => ({ ...prev, [c.slug]: e.target.value }))}
                          />
                          <select
                            style={{ width: "auto", minHeight: 38 }}
                            value={inviteRole[c.slug] ?? "staff"}
                            onChange={(e) => setInviteRole((prev) => ({ ...prev, [c.slug]: e.target.value as ClubRole }))}
                          >
                            <option value="staff">Thành viên / CTV CLB</option>
                            <option value="coordinator">Ban điều hành CLB</option>
                            <option value="lead">Chủ nhiệm CLB</option>
                          </select>
                          <button type="button" className="button primary sm" disabled={saving} onClick={() => void inviteMember(c)}>
                            + Mời / Cập nhật
                          </button>
                        </div>
                      )}
                      {c.members.length === 0 ? (
                        <p className="helper">Chưa có thành viên nào được gán trực tiếp.</p>
                      ) : (
                        <div className="btc-table-wrap" style={{ boxShadow: "none" }}>
                          <table className="btc-table">
                            <thead>
                              <tr>
                                <th>Thành viên</th>
                                <th>Chức vụ trong CLB</th>
                                {canEdit && <th>Thao tác</th>}
                              </tr>
                            </thead>
                            <tbody>
                              {c.members.map((m) => (
                                <tr key={m.principalId}>
                                  <td>
                                    <strong>{m.displayName}</strong>
                                    <span>{m.email}</span>
                                  </td>
                                  <td>
                                    <span className="badge">{CLUB_ROLE_LABELS[m.clubRole]}</span>
                                  </td>
                                  {canEdit && (
                                    <td>
                                      <button
                                        type="button"
                                        className="button secondary sm"
                                        disabled={saving}
                                        onClick={() => setRemoveTarget({ club: c, principalId: m.principalId, displayName: m.displayName })}
                                      >
                                        Gỡ
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={removeTarget ? `Gỡ ${removeTarget.displayName} khỏi CLB?` : "Gỡ thành viên khỏi CLB?"}
        description={
          removeTarget
            ? `Thành viên sẽ mất quyền quản trị trong “${removeTarget.club.name}”. Bạn có thể mời lại sau bất cứ lúc nào.`
            : ""
        }
        confirmLabel="Xác nhận gỡ"
        tone="danger"
        busy={saving}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={async () => {
          if (!removeTarget) return;
          const target = removeTarget;
          setRemoveTarget(null);
          await removeMember(target.club, target.principalId, target.displayName);
        }}
      />
    </BtcShell>
  );
}
