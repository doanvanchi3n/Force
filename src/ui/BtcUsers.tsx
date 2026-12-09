"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BTC_PERMISSIONS, type BtcEvent, type BtcPermission, type BtcPrincipal, type BtcRole, type BtcUser } from "../contracts/btc-access";
import type { FieldErrors } from "../contracts/registration";
import { isBtcPermission } from "../domain/btc-access";
import { BtcShell, Checking, FailureNotice, isEventList, permissionLabels, useBtcResource } from "./BtcSession";
import { PageHeading } from "./PageHeading";

type UserList = { principal: BtcPrincipal; users: BtcUser[] };
function isUser(value: unknown): value is BtcUser {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string" && typeof row.email === "string" && typeof row.displayName === "string" && (row.role === "admin" || row.role === "member")
    && typeof row.disabled === "boolean" && typeof row.createdAt === "string" && Array.isArray(row.memberships)
    && row.memberships.every((item) => !!item && typeof item.eventCode === "string" && typeof item.eventName === "string" && Array.isArray(item.permissions) && item.permissions.every(isBtcPermission));
}
function isUserList(value: unknown): value is UserList {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const principal = row.principal as Record<string, unknown> | undefined;
  return typeof principal?.displayName === "string" && typeof principal.email === "string" && principal.role === "admin" && Array.isArray(row.users) && row.users.every(isUser);
}
type Draft = { id: string | null; email: string; displayName: string; role: BtcRole; disabled: boolean; memberships: Record<string, BtcPermission[]> };
const emptyDraft: Draft = { id: null, email: "", displayName: "", role: "member", disabled: false, memberships: {} };
function draftOf(user: BtcUser): Draft {
  return { id: user.id, email: user.email, displayName: user.displayName, role: user.role, disabled: user.disabled, memberships: Object.fromEntries(user.memberships.map((item) => [item.eventCode, item.permissions])) };
}
const fieldIds: Record<string, string> = { email: "btc-user-email", displayName: "btc-user-name", role: "btc-user-role-member", memberships: "btc-user-events", disabled: "btc-user-disabled" };

/** Quản lý người dùng BTC: chỉ quản trị. Thêm theo email, gán vai trò, phân công sự kiện + quyền, khóa/mở. */
export function BtcUsersView() {
  const router = useRouter();
  const { data, failure, busy, leaving, reload, logout } = useBtcResource("/api/btc/users", isUserList);
  const [events, setEvents] = useState<BtcEvent[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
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
      .then(async (response) => { const body = await response.json(); if (response.ok && isEventList(body?.data)) setEvents(body.data.events); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [isAdmin]);
  useEffect(() => { if (message) summary.current?.focus(); }, [message]);
  const [opened, setOpened] = useState(0);
  useEffect(() => { if (opened) heading.current?.focus(); }, [opened]);
  const open = useCallback((next: Draft) => { setDraft(next); setErrors({}); setMessage(""); setSaved(""); setOpened((value) => value + 1); }, []);
  function toggleEvent(code: string, checked: boolean) {
    setDraft((current) => { if (!current) return current; const memberships = { ...current.memberships }; if (checked) memberships[code] = ["read"]; else delete memberships[code]; return { ...current, memberships }; });
  }
  function togglePermission(code: string, permission: BtcPermission, checked: boolean) {
    setDraft((current) => {
      if (!current) return current;
      const list = new Set(current.memberships[code] ?? ["read"]);
      if (checked) list.add(permission); else list.delete(permission);
      return { ...current, memberships: { ...current.memberships, [code]: BTC_PERMISSIONS.filter((item) => item === "read" || list.has(item)) } };
    });
  }
  async function save() {
    if (!draft || saving) return;
    setSaving(true); setErrors({}); setMessage(""); setSaved("");
    const memberships = draft.role === "admin" ? [] : Object.entries(draft.memberships).map(([eventCode, permissions]) => ({ eventCode, permissions }));
    const payload = draft.id ? { displayName: draft.displayName, role: draft.role, disabled: draft.disabled, memberships } : { email: draft.email, displayName: draft.displayName, role: draft.role, memberships };
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(draft.id ? `/api/btc/users/${draft.id}` : "/api/btc/users", { method: draft.id ? "PATCH" : "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: controller.signal });
      const body = await response.json();
      if (response.status === 401) { router.replace("/btc/login?reason=expired"); return; }
      if (response.status === 403) { setMessage("Tài khoản hiện tại không còn là Ban tổ chức."); return; }
      if (response.status === 422 || response.status === 404) { setErrors(body?.fieldErrors ?? {}); setMessage(typeof body?.message === "string" ? body.message : "Kiểm tra lại thông tin."); return; }
      if (!response.ok) throw new Error("Unavailable");
      setSaved(draft.id ? `Đã lưu thay đổi cho ${draft.displayName.trim()}.` : `Đã thêm ${draft.displayName.trim()}. Người này đăng nhập bằng email ${draft.email.trim().toLowerCase()}.`);
      setDraft(null); void reload();
    } catch { setMessage("Chưa xác định kết quả lưu. Bấm “Đọc lại” để xem danh sách hiện tại rồi thử lại."); }
    finally { window.clearTimeout(timeout); setSaving(false); }
  }
  const self = data?.principal.email;
  const editingSelf = !!draft?.id && draft.email === self;
  return <BtcShell principal={data?.principal} area="users" crumbs={[{ label: "Người dùng" }]} busy={busy || saving} onReload={data ? () => void reload() : undefined} onLogout={data ? () => void logout() : undefined}>
    {!data && !failure && <Checking leaving={leaving} text="Đang xác minh quyền…" />}
    {failure === "forbidden" && <div role="alert" className="notice warning"><h2>Chỉ dành cho Ban tổ chức</h2><p>Trang này chỉ dành cho Ban tổ chức. Không có dữ liệu nào được hiển thị.</p></div>}
    {failure && failure !== "forbidden" && <FailureNotice failure={failure} />}
    {data && <>
      <section className="btc-hero btc-hero-row">
        <div><p className="eyebrow">Ban tổ chức</p><PageHeading>Người dùng</PageHeading>
          <p>Thêm Ban tổ chức hoặc cộng tác viên bằng email, phân công sự kiện và quyền. Họ đăng nhập bằng mã gửi qua email, không cần mật khẩu.</p></div>
        {!draft && <button className="button primary" onClick={() => open(emptyDraft)}>+ Thêm người dùng</button>}
      </section>
      {saved && <p className="notice success" role="status">{saved}</p>}
      {draft && <section className="btc-card btc-user-editor" aria-labelledby="btc-user-editor-title">
        <h2 id="btc-user-editor-title" ref={heading} tabIndex={-1}>{draft.id ? `Sửa ${draft.displayName}` : "Thêm người dùng"}</h2>
        {message && <div ref={summary} role="alert" tabIndex={-1} className="notice danger" aria-labelledby="btc-user-error-title"><h3 id="btc-user-error-title">Chưa lưu được</h3><p>{message}</p>
          {Object.entries(errors).map(([key, text]) => <p key={key}><a href={`#${fieldIds[key] ?? "btc-user-name"}`}>{text}</a></p>)}</div>}
        <form noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="btc-form-row">
            <div className="field"><label htmlFor="btc-user-email">Email <span>(dùng để đăng nhập)</span></label>
              <input id="btc-user-email" type="email" autoComplete="off" spellCheck={false} autoCapitalize="none" value={draft.email} readOnly={!!draft.id} disabled={saving} onChange={(e) => setDraft({ ...draft, email: e.target.value })} aria-invalid={!!errors.email} aria-describedby={errors.email ? "btc-user-email-error" : undefined} />
              {draft.id && <p className="helper">Email không đổi được sau khi thêm.</p>}{errors.email && <p id="btc-user-email-error" className="field-error">{errors.email}</p>}</div>
            <div className="field"><label htmlFor="btc-user-name">Họ tên hiển thị</label>
              <input id="btc-user-name" autoComplete="off" value={draft.displayName} disabled={saving} onChange={(e) => setDraft({ ...draft, displayName: e.target.value })} aria-invalid={!!errors.displayName} aria-describedby={errors.displayName ? "btc-user-name-error" : undefined} />
              {errors.displayName && <p id="btc-user-name-error" className="field-error">{errors.displayName}</p>}</div>
          </div>
          <fieldset className="btc-fieldset" disabled={saving || editingSelf}><legend>Vai trò</legend>
            <label className="btc-choice"><input id="btc-user-role-member" type="radio" name="role" checked={draft.role === "member"} onChange={() => setDraft({ ...draft, role: "member" })} /><span><strong>Cộng tác viên</strong>Chỉ thấy sự kiện được phân công, với quyền được chọn bên dưới (ví dụ trực cửa chỉ check-in).</span></label>
            <label className="btc-choice"><input type="radio" name="role" checked={draft.role === "admin"} onChange={() => setDraft({ ...draft, role: "admin" })} /><span><strong>Ban tổ chức</strong>Tạo và quản lý mọi sự kiện, thêm người dùng và phân công.</span></label>
            {editingSelf && <p className="helper">Bạn không thể tự đổi vai trò hoặc tự khóa tài khoản của mình.</p>}
          </fieldset>
          {draft.role === "member" && <fieldset id="btc-user-events" className="btc-fieldset" disabled={saving} tabIndex={-1}><legend>Phân công sự kiện</legend>
            {!events ? <p className="helper" role="status">Đang tải danh sách sự kiện…</p> : events.length === 0 ? <p className="helper">Chưa có sự kiện nào.</p>
              : <ul className="btc-assign-list">{events.map((event) => { const granted = draft.memberships[event.eventCode]; return <li key={event.eventCode} data-event={event.eventCode} className={granted ? "on" : undefined}>
                <label className="btc-choice"><input type="checkbox" checked={!!granted} onChange={(e) => toggleEvent(event.eventCode, e.target.checked)} /><span><strong>{event.name}</strong>{event.location}</span></label>
                {granted && <div className="btc-assign-perms" role="group" aria-label={`Quyền với ${event.name}`}>{BTC_PERMISSIONS.map((permission) => <label key={permission} className="btc-chip">
                  <input type="checkbox" checked={granted.includes(permission)} disabled={permission === "read"} onChange={(e) => togglePermission(event.eventCode, permission, e.target.checked)} />{permissionLabels[permission]}</label>)}</div>}
              </li>; })}</ul>}
            {errors.memberships && <p className="field-error">{errors.memberships}</p>}
          </fieldset>}
          {draft.id && <label className="checkbox-label btc-lock"><input id="btc-user-disabled" type="checkbox" checked={draft.disabled} disabled={saving || editingSelf} onChange={(e) => setDraft({ ...draft, disabled: e.target.checked })} />Khóa tài khoản (không đăng nhập được, phiên đang mở bị chặn)</label>}
          <div className="actions"><button className="button primary" disabled={saving}>{saving ? "Đang lưu…" : draft.id ? "Lưu thay đổi" : "Thêm người dùng"}</button><button type="button" className="button secondary" disabled={saving} onClick={() => { setDraft(null); setMessage(""); }}>Hủy</button></div>
        </form>
      </section>}
      <h2 className="btc-section-title">Danh sách <span>{data.users.length}</span></h2>
      <ul className="btc-user-list">{data.users.map((user) => <li key={user.id} className={user.disabled ? "disabled" : undefined}>
        <div className="btc-user-main"><strong>{user.displayName}{user.email === self && <small> (bạn)</small>}</strong><span>{user.email}</span></div>
        <div className="btc-user-tags"><span className={`btc-role ${user.role}`}>{user.role === "admin" ? "Ban tổ chức" : "Cộng tác viên"}</span>{user.disabled && <span className="btc-role locked">Đã khóa</span>}</div>
        <p className="btc-user-events">{user.role === "admin" ? "Mọi sự kiện · đủ quyền" : user.memberships.length ? user.memberships.map((item) => item.eventName).join(" · ") : "Chưa phân công sự kiện"}</p>
        <button className="button secondary" disabled={saving} onClick={() => open(draftOf(user))} aria-label={`Sửa ${user.displayName}`}>Sửa</button>
      </li>)}</ul>
    </>}
  </BtcShell>;
}
