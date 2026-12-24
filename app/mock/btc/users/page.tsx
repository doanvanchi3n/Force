"use client";
import { useState } from "react";
import type { UserRole } from "../../../../src/mock/data";
import { useMock } from "../../../../src/mock/store";
import { Avatar, Empty, Modal } from "../../../../src/mock/ui";

const ROLE: Record<UserRole, string> = { organizer: "Ban tổ chức", collaborator: "Cộng tác viên", participant: "Người tham gia" };

export default function UsersPage() {
  const { users, events, regs, addUser, patchUser, notify } = useMock();
  const [f, setF] = useState<UserRole | "all">("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const shown = users.filter((u) => f === "all" || u.role === f).filter((u) => !q.trim() || `${u.name} ${u.email} ${u.studentId ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));
  const c = (r: UserRole | "all") => (r === "all" ? users.length : users.filter((u) => u.role === r).length);
  const activity = (id: string, role: UserRole) => role === "participant"
    ? `${regs.filter((r) => r.userId === id && r.status !== "cancelled").length} sự kiện đã đăng ký`
    : `Phụ trách ${events.filter((e) => e.team.some((t) => t.userId === id)).length} sự kiện`;

  return (
    <>
      <div className="mk-page-head"><div><h1>Người dùng</h1><p className="mk-muted">Quản lý tài khoản, vai trò và quyền truy cập khu Ban tổ chức.</p></div><button type="button" className="mk-btn" onClick={() => setAdding(true)}>+ Thêm người dùng</button></div>
      <div className="mk-stats">
        {(["organizer", "collaborator", "participant"] as UserRole[]).map((r, i) => <div key={r} className="mk-card mk-stat"><span className="mk-stat-ic">{["🛡️", "🧑‍💼", "🎓"][i]}</span><div><strong>{c(r)}</strong><span>{ROLE[r]}</span></div></div>)}
        <div className="mk-card mk-stat"><span className="mk-stat-ic">🔒</span><div><strong>{users.filter((u) => u.locked).length}</strong><span>Đang bị khóa</span></div></div>
      </div>
      <section className="mk-card mk-table-card">
        <div className="mk-tabs" style={{ padding: "0 12px", margin: 0 }} role="tablist">{([["all", "Tất cả"], ["organizer", "Ban tổ chức"], ["collaborator", "Cộng tác viên"], ["participant", "Người tham gia"]] as const).map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={f === v} onClick={() => setF(v)}>{l}<span className="count">{c(v)}</span></button>)}</div>
        <div className="mk-table-tools"><input aria-label="Tìm người dùng" placeholder="🔎 Tên, email, MSSV…" value={q} onChange={(e) => setQ(e.target.value)} /><button type="button" className="mk-btn ghost sm" onClick={() => notify("Đã xuất danh sách người dùng — bản mẫu", "info")}>⬇ Xuất CSV</button></div>
        {shown.length ? <div className="mk-table-wrap"><table className="mk-table">
          <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Hoạt động</th><th>Tham gia</th><th>Trạng thái</th><th aria-label="Thao tác" /></tr></thead>
          <tbody>{shown.slice(0, 40).map((u, i) => <tr key={u.id} style={u.locked ? { opacity: 0.6 } : undefined}>
            <td><div className="mk-cell-main"><Avatar name={u.name} tone={i} /><div><strong>{u.name}</strong><span>{u.email}{u.studentId ? ` · ${u.studentId}` : ""}</span></div></div></td>
            <td><select aria-label={`Vai trò của ${u.name}`} value={u.role} style={{ minHeight: 32, padding: "4px 8px", fontSize: ".8125rem", width: "auto" }} onChange={(e) => { patchUser(u.id, { role: e.target.value as UserRole }); notify(`${u.name} → ${ROLE[e.target.value as UserRole]}`, "info"); }}>{(Object.keys(ROLE) as UserRole[]).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</select></td>
            <td className="mk-small mk-muted">{activity(u.id, u.role)}</td>
            <td className="mk-small">{u.joinedAt.split("-").reverse().join("/")}</td>
            <td>{u.locked ? <span className="mk-pill rs-cancelled">Đã khóa</span> : <span className="mk-pill rs-checked">Hoạt động</span>}</td>
            <td><div className="mk-row-actions"><button type="button" className={`mk-btn sm ${u.locked ? "ghost" : "danger-ghost"}`} onClick={() => { patchUser(u.id, { locked: !u.locked }); notify(u.locked ? `Đã mở khóa ${u.name}` : `Đã khóa ${u.name}`, "info"); }}>{u.locked ? "Mở khóa" : "Khóa"}</button></div></td>
          </tr>)}</tbody>
        </table></div> : <Empty icon="👥" title="Không có người dùng phù hợp" />}
        <div className="mk-table-foot"><span>Hiển thị {Math.min(40, shown.length)} / {shown.length}</span><span>Trang 1</span></div>
      </section>
      <Modal open={adding} title="Thêm người dùng" onClose={() => setAdding(false)}>
        <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); addUser({ name: String(fd.get("name")), email: String(fd.get("email")), role: fd.get("role") as UserRole }); setAdding(false); notify("Đã thêm. Người này đăng nhập bằng email + mã OTP."); }}>
          <div className="mk-modal-body">
            <div className="mk-field"><label htmlFor="nu-name">Họ tên *</label><input id="nu-name" name="name" required minLength={2} /></div>
            <div className="mk-field"><label htmlFor="nu-email">Email *</label><input id="nu-email" name="email" type="email" required /></div>
            <div className="mk-field"><label htmlFor="nu-role">Vai trò</label><select id="nu-role" name="role" defaultValue="collaborator">{(Object.keys(ROLE) as UserRole[]).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</select><p className="hint">Ban tổ chức: thấy mọi sự kiện, quản lý người dùng. Cộng tác viên: chỉ sự kiện được phân công.</p></div>
          </div>
          <div className="mk-modal-foot"><button type="button" className="mk-btn ghost" onClick={() => setAdding(false)}>Hủy</button><button className="mk-btn">Thêm</button></div>
        </form>
      </Modal>
    </>
  );
}
