"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BTC_PERMISSIONS,
  type BtcEvent,
  type BtcPermission,
  type BtcPrincipal,
  type BtcRole,
  type BtcUser,
  type ClubRole,
} from "../contracts/btc-access";
import type { ClubSummary, FieldErrors } from "../contracts/registration";
import { isBtcPermission, isBtcRole } from "../domain/btc-access";
import {
  PERMISSION_PRESETS,
  ROLE_DEFINITIONS,
  roleBadgeLabel,
  togglePermissionWithDependencies,
} from "../domain/rbac";
import { BtcShell, Checking, FailureNotice, isEventList, permissionLabels, useBtcResource } from "./BtcSession";
import { PlusIcon, UsersIcon } from "./Icons";
import { PageHeading } from "./PageHeading";
import { EmptyState, SearchInput } from "./UiPrimitives";

type UserList = { principal: BtcPrincipal; users: BtcUser[] };
function isUser(value: unknown): value is BtcUser {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.email === "string" &&
    typeof row.displayName === "string" &&
    isBtcRole(row.role) &&
    typeof row.disabled === "boolean" &&
    typeof row.createdAt === "string" &&
    Array.isArray(row.memberships) &&
    row.memberships.every(
      (item) =>
        !!item &&
        typeof item.eventCode === "string" &&
        typeof item.eventName === "string" &&
        Array.isArray(item.permissions) &&
        item.permissions.every(isBtcPermission),
    )
  );
}
function isUserList(value: unknown): value is UserList {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const principal = row.principal as Record<string, unknown> | undefined;
  return (
    typeof principal?.displayName === "string" &&
    typeof principal.email === "string" &&
    principal.role === "admin" &&
    Array.isArray(row.users) &&
    row.users.every(isUser)
  );
}

type Draft = {
  id: string | null;
  email: string;
  displayName: string;
  password: string;
  role: BtcRole;
  disabled: boolean;
  memberships: Record<string, BtcPermission[]>;
  clubMemberships: Record<string, ClubRole>;
};
const emptyDraft: Draft = { id: null, email: "", displayName: "", password: "", role: "member", disabled: false, memberships: {}, clubMemberships: {} };
function draftOf(user: BtcUser): Draft {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    password: "",
    role: user.role,
    disabled: user.disabled,
    memberships: Object.fromEntries(user.memberships.map((item) => [item.eventCode, item.permissions])),
    clubMemberships: Object.fromEntries((user.clubMemberships ?? []).map((item) => [item.clubSlug, item.clubRole])),
  };
}
const fieldIds: Record<string, string> = {
  email: "btc-user-email",
  displayName: "btc-user-name",
  role: "btc-user-role-member",
  memberships: "btc-user-events",
  disabled: "btc-user-disabled",
};

/** Quản lý người dùng và ma trận phân quyền RBAC: chỉ Ban tổ chức (admin). */
export function BtcUsersView() {
  const router = useRouter();
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/users", isUserList);
  const [events, setEvents] = useState<BtcEvent[] | null>(null);
  const [clubs, setClubs] = useState<ClubSummary[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [roleFilter, setRoleFilter] = useState<BtcRole | "all">("all");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const summary = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const isAdmin = !!data;

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    fetch("/api/btc/events", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (response.ok && isEventList(body?.data)) setEvents(body.data.events);
      })
      .catch(() => undefined);
    fetch("/api/btc/clubs", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (response.ok && Array.isArray(body?.data?.clubs)) setClubs(body.data.clubs);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [isAdmin]);

  useEffect(() => {
    if (message) summary.current?.focus();
  }, [message]);
  const [opened, setOpened] = useState(0);
  useEffect(() => {
    if (opened) heading.current?.focus();
  }, [opened]);

  const open = useCallback((next: Draft) => {
    setDraft(next);
    setErrors({});
    setMessage("");
    setSaved("");
    setOpened((value) => value + 1);
  }, []);

  function toggleEvent(code: string, checked: boolean) {
    setDraft((current) => {
      if (!current) return current;
      const memberships = { ...current.memberships };
      if (checked) memberships[code] = ["read"];
      else delete memberships[code];
      return { ...current, memberships };
    });
  }

  function applyPreset(code: string, permissions: BtcPermission[]) {
    setDraft((current) => {
      if (!current) return current;
      return { ...current, memberships: { ...current.memberships, [code]: [...permissions] } };
    });
  }

  function togglePermission(code: string, permission: BtcPermission, checked: boolean) {
    setDraft((current) => {
      if (!current) return current;
      const currentPerms = current.memberships[code] ?? ["read"];
      const nextPerms = togglePermissionWithDependencies(currentPerms, permission, checked);
      return { ...current, memberships: { ...current.memberships, [code]: nextPerms } };
    });
  }

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setErrors({});
    setMessage("");
    setSaved("");
    const memberships =
      draft.role === "admin" || draft.role === "participant"
        ? []
        : Object.entries(draft.memberships).map(([eventCode, permissions]) => ({ eventCode, permissions }));
    const clubMemberships =
      draft.role === "admin" || draft.role === "participant"
        ? []
        : Object.entries(draft.clubMemberships).map(([clubSlug, clubRole]) => ({ clubSlug, clubRole }));
    const payload = draft.id
      ? {
          displayName: draft.displayName,
          role: draft.role,
          disabled: draft.disabled,
          memberships,
          clubMemberships,
          ...(draft.password.trim() ? { password: draft.password } : {}),
        }
      : {
          email: draft.email,
          displayName: draft.displayName,
          role: draft.role,
          memberships,
          clubMemberships,
          ...(draft.password.trim() ? { password: draft.password } : {}),
        };
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(draft.id ? `/api/btc/users/${draft.id}` : "/api/btc/users", {
        method: draft.id ? "PATCH" : "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const body = await response.json();
      if (response.status === 401) {
        router.replace("/btc/login?reason=expired");
        return;
      }
      if (response.status === 403) {
        setMessage("Tài khoản hiện tại không còn là Ban tổ chức.");
        return;
      }
      if (response.status === 422 || response.status === 404) {
        setErrors(body?.fieldErrors ?? {});
        setMessage(typeof body?.message === "string" ? body.message : "Kiểm tra lại thông tin.");
        return;
      }
      if (!response.ok) throw new Error("Unavailable");
      setSaved(
        draft.id
          ? `Đã lưu thay đổi cho ${draft.displayName.trim()}.`
          : `Đã thêm ${draft.displayName.trim()}. Người này đăng nhập bằng email ${draft.email.trim().toLowerCase()}.`,
      );
      setDraft(null);
      void reload();
    } catch {
      setMessage("Chưa xác định kết quả lưu. Bấm “Đọc lại” để xem danh sách hiện tại rồi thử lại.");
    } finally {
      window.clearTimeout(timeout);
      setSaving(false);
    }
  }

  const self = data?.principal.email;
  const editingSelf = !!draft?.id && draft.email === self;
  const users = data?.users ?? [];
  const filteredUsers = users
    .filter((u) => roleFilter === "all" || u.role === roleFilter)
    .filter((u) => !search.trim() || `${u.displayName} ${u.email}`.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <BtcShell
      principal={data?.principal}
      area="users"
      crumbs={[{ label: "Người dùng" }]}
      busy={busy || saving}
      onReload={data ? () => void reload() : undefined}
      onLogout={data ? () => void logout() : undefined}
    >
      {!data && !failure && <Checking leaving={leaving} text="Đang xác minh quyền…" />}
      {failure === "forbidden" && (
        <div role="alert" className="notice warning">
          <h2>Chỉ dành cho Ban tổ chức</h2>
          <p>Trang này chỉ dành cho Ban tổ chức. Không có dữ liệu nào được hiển thị.</p>
        </div>
      )}
      {failure && failure !== "forbidden" && <FailureNotice failure={failure} />}
      {data && (
        <>
          <section className="btc-hero btc-hero-row">
            <div>
              <p className="eyebrow">Phân quyền & Thành viên</p>
              <PageHeading>Người dùng</PageHeading>
              <p>Phân tách rõ vai trò hệ thống (Ban tổ chức, Trưởng ban sự kiện, Cộng tác viên) và quyền chi tiết theo từng sự kiện.</p>
            </div>
            {!draft && (
              <button className="button primary" onClick={() => open(emptyDraft)}>
                <PlusIcon size={16} /> Thêm người dùng
              </button>
            )}
          </section>

          <ul className="btc-stats" aria-label="Thống kê người dùng">
            <li className="btc-stat total">
              <span className="btc-stat-label">Ban tổ chức</span>
              <strong>{users.filter((u) => u.role === "admin").length}</strong>
              <span className="btc-stat-hint">Toàn quyền hệ thống</span>
            </li>
            <li className="btc-stat">
              <span className="btc-stat-label">Trưởng ban sự kiện</span>
              <strong>{users.filter((u) => u.role === "organizer").length}</strong>
              <span className="btc-stat-hint">Tạo & quản lý sự kiện được giao</span>
            </li>
            <li className="btc-stat checked">
              <span className="btc-stat-label">Cộng tác viên</span>
              <strong>{users.filter((u) => u.role === "member").length}</strong>
              <span className="btc-stat-hint">Phân quyền theo sự kiện</span>
            </li>
            <li className="btc-stat cancelled">
              <span className="btc-stat-label">Đã khóa</span>
              <strong>{users.filter((u) => u.disabled).length}</strong>
              <span className="btc-stat-hint">Không thể đăng nhập</span>
            </li>
          </ul>

          {saved && (
            <p className="notice success" role="status">
              {saved}
            </p>
          )}

          {draft && (
            <section className="btc-card btc-user-editor poster-card" aria-labelledby="btc-user-editor-title">
              <h2 id="btc-user-editor-title" ref={heading} tabIndex={-1}>
                {draft.id ? `Sửa ${draft.displayName}` : "Thêm người dùng"}
              </h2>
              {message && (
                <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-user-error-title">
                  <h3 id="btc-user-error-title">Chưa lưu được</h3>
                  <p>{message}</p>
                  {Object.entries(errors).map(([key, text]) => (
                    <p key={key}>
                      <a href={`#${fieldIds[key] ?? "btc-user-name"}`}>{text}</a>
                    </p>
                  ))}
                </div>
              )}
              <form
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void save();
                }}
              >
                <div className="btc-form-row">
                  <div className="field">
                    <label htmlFor="btc-user-email">
                      Email <span>(dùng để đăng nhập)</span>
                    </label>
                    <input
                      id="btc-user-email"
                      type="email"
                      autoComplete="off"
                      spellCheck={false}
                      autoCapitalize="none"
                      value={draft.email}
                      readOnly={!!draft.id}
                      disabled={saving}
                      onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                      aria-invalid={!!errors.email}
                      aria-describedby={errors.email ? "btc-user-email-error" : undefined}
                    />
                    {draft.id && <p className="helper">Email không đổi được sau khi thêm.</p>}
                    {errors.email && (
                      <p id="btc-user-email-error" className="field-error">
                        {errors.email}
                      </p>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor="btc-user-name">Họ tên hiển thị</label>
                    <input
                      id="btc-user-name"
                      autoComplete="off"
                      value={draft.displayName}
                      disabled={saving}
                      onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                      aria-invalid={!!errors.displayName}
                      aria-describedby={errors.displayName ? "btc-user-name-error" : undefined}
                    />
                    {errors.displayName && (
                      <p id="btc-user-name-error" className="field-error">
                        {errors.displayName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="field" style={{ maxWidth: 420 }}>
                  <label htmlFor="btc-user-password">
                    Mật khẩu đăng nhập <span>(tùy chọn, ≥ 6 ký tự{draft.id ? "; bỏ trống nếu giữ nguyên" : ""})</span>
                  </label>
                  <input
                    id="btc-user-password"
                    type="password"
                    autoComplete="new-password"
                    value={draft.password}
                    disabled={saving}
                    onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                    placeholder={draft.id ? "Chỉ nhập khi muốn đặt lại mật khẩu" : "Cấp mật khẩu để đăng nhập tại /login"}
                    aria-invalid={!!errors.password}
                  />
                  {errors.password && <p className="field-error">{errors.password}</p>}
                </div>

                <fieldset className="btc-fieldset" disabled={saving || editingSelf}>
                  <legend>Vai trò hệ thống (3 Actor)</legend>
                  {(["participant", "member", "organizer", "admin"] as BtcRole[]).map((roleKey) => {
                    const def = ROLE_DEFINITIONS[roleKey];
                    return (
                      <label key={roleKey} className="btc-choice">
                        <input
                          id={roleKey === "member" ? "btc-user-role-member" : undefined}
                          type="radio"
                          name="role"
                          checked={draft.role === roleKey}
                          onChange={() => setDraft({ ...draft, role: roleKey })}
                        />
                        <span>
                          <strong>{def.badge}</strong>
                          {def.description}
                        </span>
                      </label>
                    );
                  })}
                  {editingSelf && <p className="helper">Bạn không thể tự đổi vai trò hoặc tự khóa tài khoản của mình.</p>}
                </fieldset>

                {(draft.role === "organizer" || draft.role === "member") && clubs.length > 0 && (
                  <fieldset className="btc-fieldset" disabled={saving}>
                    <legend>Câu lạc bộ phụ trách (Cô lập dữ liệu theo CLB)</legend>
                    <p className="helper" style={{ marginTop: 0 }}>
                      Chọn CLB mà tài khoản này phụ trách. Vai trò <strong>Chủ nhiệm CLB</strong> được tạo và quản lý toàn bộ sự kiện thuộc CLB đó.
                    </p>
                    <ul className="btc-assign-list">
                      {clubs.map((club) => {
                        const assignedRole = draft.clubMemberships[club.slug];
                        return (
                          <li key={club.slug}>
                            <div className="btc-choice" style={{ justifyContent: "space-between", alignItems: "center" }}>
                              <label style={{ display: "flex", gap: 10, alignItems: "center", margin: 0, cursor: "pointer" }}>
                                <input
                                  type="checkbox"
                                  checked={Boolean(assignedRole)}
                                  onChange={(e) => {
                                    const next = { ...draft.clubMemberships };
                                    if (e.target.checked) next[club.slug] = draft.role === "organizer" ? "lead" : "staff";
                                    else delete next[club.slug];
                                    setDraft({ ...draft, clubMemberships: next });
                                  }}
                                />
                                <span>
                                  <strong>{club.name}</strong>
                                  <span>{club.category}</span>
                                </span>
                              </label>
                              {assignedRole && (
                                <select
                                  style={{ width: "auto", minHeight: 34, padding: "4px 10px" }}
                                  value={assignedRole}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      clubMemberships: { ...draft.clubMemberships, [club.slug]: e.target.value as ClubRole },
                                    })
                                  }
                                >
                                  <option value="lead">Chủ nhiệm CLB (Lead)</option>
                                  <option value="staff">Thành viên CLB (Staff)</option>
                                </select>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                )}

                {draft.role !== "admin" && draft.role !== "participant" && (
                  <fieldset id="btc-user-events" className="btc-fieldset" disabled={saving} tabIndex={-1}>
                    <legend>Phân công sự kiện & quyền chi tiết</legend>
                    <p className="helper" style={{ marginTop: 0 }}>
                      Các quyền phụ thuộc (VD: Hoàn tác cần Ghi nhận tham dự; Xuất dữ liệu cần Xem báo cáo) sẽ tự động đồng bộ.
                    </p>
                    {!events ? (
                      <p className="helper" role="status">
                        Đang tải danh sách sự kiện…
                      </p>
                    ) : events.length === 0 ? (
                      <p className="helper">Chưa có sự kiện nào.</p>
                    ) : (
                      <ul className="btc-assign-list">
                        {events.map((event) => {
                          const granted = draft.memberships[event.eventCode];
                          return (
                            <li key={event.eventCode} data-event={event.eventCode} className={granted ? "on" : undefined}>
                              <label className="btc-choice">
                                <input
                                  type="checkbox"
                                  checked={!!granted}
                                  onChange={(e) => toggleEvent(event.eventCode, e.target.checked)}
                                />
                                <span>
                                  <strong>{event.name}</strong>
                                  {event.location}
                                </span>
                              </label>
                              {granted && (
                                <div style={{ paddingLeft: 44, paddingTop: 8 }}>
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                                    {PERMISSION_PRESETS.map((preset) => (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        className="button secondary sm"
                                        onClick={() => applyPreset(event.eventCode, preset.permissions)}
                                      >
                                        {preset.label}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="btc-assign-perms" style={{ paddingLeft: 0 }} role="group" aria-label={`Quyền với ${event.name}`}>
                                    {BTC_PERMISSIONS.map((permission) => (
                                      <label key={permission} className="btc-chip">
                                        <input
                                          type="checkbox"
                                          checked={granted.includes(permission)}
                                          disabled={permission === "read"}
                                          onChange={(e) => togglePermission(event.eventCode, permission, e.target.checked)}
                                        />
                                        {permissionLabels[permission]}
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    {errors.memberships && <p className="field-error">{errors.memberships}</p>}
                  </fieldset>
                )}

                {draft.id && (
                  <label className="checkbox-label btc-lock">
                    <input
                      id="btc-user-disabled"
                      type="checkbox"
                      checked={draft.disabled}
                      disabled={saving || editingSelf}
                      onChange={(e) => setDraft({ ...draft, disabled: e.target.checked })}
                    />
                    Khóa tài khoản (không đăng nhập được, phiên đang mở bị chặn)
                  </label>
                )}
                <div className="actions">
                  <button className="button primary" disabled={saving}>
                    {saving ? "Đang lưu…" : draft.id ? "Lưu thay đổi" : "Thêm người dùng"}
                  </button>
                  <button
                    type="button"
                    className="button secondary"
                    disabled={saving}
                    onClick={() => {
                      setDraft(null);
                      setMessage("");
                    }}
                  >
                    Hủy
                  </button>
                </div>
              </form>
            </section>
          )}

          <div className="btc-toolbar">
            <h2 className="btc-section-title" style={{ margin: 0 }}>
              Danh sách <span>{filteredUsers.length}</span>
            </h2>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Tìm theo tên hoặc email…"
              ariaLabel="Tìm người dùng"
            />
            <div className="btc-filter" role="group" aria-label="Lọc theo vai trò">
              {(
                [
                  ["all", "Tất cả"],
                  ["admin", "Quản trị"],
                  ["organizer", "Chủ nhiệm CLB"],
                  ["member", "Cộng tác viên"],
                  ["participant", "Sinh viên"],
                ] as const
              ).map(([r, l]) => (
                <button key={r} type="button" className="btc-filter-chip" aria-pressed={roleFilter === r} onClick={() => setRoleFilter(r)}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <EmptyState
              icon={<UsersIcon size={22} />}
              title="Không tìm thấy người dùng phù hợp"
              description="Thử đổi từ khóa tìm kiếm hoặc chọn lại vai trò."
            />
          ) : (
            <ul className="btc-user-list">
              {filteredUsers.map((user) => (
                <li key={user.id} className={user.disabled ? "disabled" : undefined}>
                  <div className="btc-user-main">
                    <strong>
                      {user.displayName}
                      {user.email === self && <small> (bạn)</small>}
                    </strong>
                    <span>{user.email}</span>
                  </div>
                  <div className="btc-user-tags">
                    <span className={`btc-role ${user.role}`}>{roleBadgeLabel(user.role)}</span>
                    {user.disabled && <span className="btc-role locked">Đã khóa</span>}
                  </div>
                  <p className="btc-user-events">
                    {user.role === "admin"
                      ? "Mọi CLB & sự kiện · toàn quyền hệ thống"
                      : user.role === "participant"
                        ? "Người tham gia công khai (/me)"
                        : [
                            ...(user.clubMemberships ?? []).map((c) => `CLB: ${c.clubName} (${c.clubRole === "lead" ? "Chủ nhiệm" : "TV"})`),
                            ...user.memberships.map((item) => item.eventName),
                          ].join(" · ") || "Chưa gán CLB / sự kiện"}
                  </p>
                  <button
                    className="button secondary"
                    disabled={saving}
                    onClick={() => open(draftOf(user))}
                    aria-label={`Sửa ${user.displayName}`}
                  >
                    Sửa
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </BtcShell>
  );
}
