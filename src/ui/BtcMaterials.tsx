"use client";
import { useCallback, useState } from "react";
import type {
  EventMaterialDto,
  MaterialAccessLevel,
  MaterialCategory,
  MaterialReleaseTiming,
  MaterialSourceType,
} from "../contracts/btc-access";
import {
  formatFileSize,
  MATERIAL_ACCESS_LABELS,
  MATERIAL_ACCESS_LEVELS,
  MATERIAL_CATEGORIES,
  MATERIAL_CATEGORY_LABELS,
  MATERIAL_RELEASE_LABELS,
  MATERIAL_RELEASE_TIMINGS,
} from "../domain/materials";
import { useWorkspace } from "./BtcEvent";
import { Checking, FailureNotice, useBtcResource } from "./BtcSession";
import { DownloadIcon, EditIcon, ExternalLinkIcon, FileTextIcon, InboxIcon, PlusIcon, TrashIcon } from "./Icons";
import { ConfirmDialog, EmptyState } from "./UiPrimitives";

function isMaterialList(value: unknown): value is { materials: EventMaterialDto[] } {
  return !!value && typeof value === "object" && Array.isArray((value as { materials?: unknown }).materials);
}

export function BtcMaterialsView() {
  const { event } = useWorkspace();
  const canEdit = event.permissions.includes("edit_event");
  const accept = useCallback((v: unknown): v is { materials: EventMaterialDto[] } => isMaterialList(v), []);
  const { data, failure, reload } = useBtcResource(
    `/api/btc/events/${encodeURIComponent(event.eventCode)}/materials`,
    accept,
    { keepOnError: true },
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EventMaterialDto | null>(null);
  const [sourceType, setSourceType] = useState<MaterialSourceType>("file");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<MaterialCategory>("slide");
  const [accessLevel, setAccessLevel] = useState<MaterialAccessLevel>("registered");
  const [releaseTiming, setReleaseTiming] = useState<MaterialReleaseTiming>("before");
  const [externalUrl, setExternalUrl] = useState("");
  const [published, setPublished] = useState(true);
  const [file, setFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<EventMaterialDto | null>(null);

  function openCreate() {
    setEditing(null);
    setSourceType("file");
    setTitle("");
    setDescription("");
    setCategory("slide");
    setAccessLevel("registered");
    setReleaseTiming("before");
    setExternalUrl("");
    setPublished(true);
    setFile(null);
    setError("");
    setFormOpen(true);
  }

  function openEdit(m: EventMaterialDto) {
    setEditing(m);
    setSourceType(m.sourceType);
    setTitle(m.title);
    setDescription(m.description);
    setCategory(m.category);
    setAccessLevel(m.accessLevel);
    setReleaseTiming(m.releaseTiming);
    setExternalUrl(m.externalUrl ?? "");
    setPublished(m.published);
    setFile(null);
    setError("");
    setFormOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    if (title.trim().length < 2) {
      setError("Nhập tên tài liệu (tối thiểu 2 ký tự).");
      return;
    }
    if (!editing && sourceType === "file" && !file) {
      setError("Vui lòng chọn file từ máy tính (PDF, PPTX, DOCX, XLSX, PNG, JPG, TXT, ZIP ≤ 10 MB).");
      return;
    }
    if (sourceType === "link" && !/^https?:\/\//i.test(externalUrl.trim())) {
      setError("Nhập đường dẫn hợp lệ bắt đầu bằng http:// hoặc https://.");
      return;
    }

    setBusy(true);
    try {
      const url = editing
        ? `/api/btc/events/${encodeURIComponent(event.eventCode)}/materials/${encodeURIComponent(editing.id)}`
        : `/api/btc/events/${encodeURIComponent(event.eventCode)}/materials`;
      const method = editing ? "PATCH" : "POST";

      let res: Response;
      if (sourceType === "file") {
        const fd = new FormData();
        fd.set("title", title.trim());
        fd.set("description", description.trim());
        fd.set("category", category);
        fd.set("accessLevel", accessLevel);
        fd.set("releaseTiming", releaseTiming);
        fd.set("published", String(published));
        if (file) fd.set("file", file);
        res = await fetch(url, { method, body: fd });
      } else {
        res = await fetch(url, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim(),
            category,
            sourceType: "link",
            externalUrl: externalUrl.trim(),
            accessLevel,
            releaseTiming,
            published,
          }),
        });
      }

      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.file || body?.fieldErrors?.externalUrl || body?.fieldErrors?.title || body?.message || "Chưa lưu được tài liệu.");
      } else {
        setNotice(editing ? `Đã cập nhật tài liệu “${title.trim()}”.` : `Đã thêm tài liệu “${title.trim()}”.`);
        setFormOpen(false);
        setEditing(null);
        setFile(null);
        await reload();
      }
    } catch {
      setError("Mất kết nối máy chủ khi tải tài liệu.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `/api/btc/events/${encodeURIComponent(event.eventCode)}/materials/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" },
      );
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Không xóa được tài liệu.");
      } else {
        setNotice(`Đã xóa tài liệu “${deleteTarget.title}”.`);
        await reload();
      }
    } finally {
      setBusy(false);
      setDeleteTarget(null);
    }
  }

  if (failure === "forbidden") return <FailureNotice failure="forbidden" />;
  if (!data && !failure) return <Checking leaving={false} text="Đang tải danh sách tài liệu…" />;

  const materials = data?.materials ?? [];

  return (
    <section className="btc-card">
      <div className="btc-section-row">
        <div>
          <h2 style={{ margin: 0 }}>Tài liệu hội thảo ({materials.length})</h2>
          <p className="helper" style={{ margin: 0 }}>
            Chia sẻ slide, tài liệu tham khảo, bài tập và bản ghi theo quyền truy cập & thời điểm công bố.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            className="button primary sm"
            onClick={() => (formOpen ? setFormOpen(false) : openCreate())}
          >
            {formOpen ? "Đóng form" : <><PlusIcon size={15} /> Thêm tài liệu</>}
          </button>
        )}
      </div>

      {notice && (
        <p className="notice success" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="notice danger" role="alert">
          {error}
        </p>
      )}

      {formOpen && canEdit && (
        <form
          onSubmit={submit}
          style={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 16, padding: 20, marginBottom: 20 }}
        >
          <h3 style={{ margin: "0 0 12px" }}>{editing ? `Chỉnh sửa: ${editing.title}` : "Đăng tải tài liệu mới"}</h3>

          <div className="auth-segmented" role="tablist" aria-label="Nguồn tài liệu" style={{ maxWidth: 360, marginBottom: 14 }}>
            <button type="button" role="tab" aria-selected={sourceType === "file"} onClick={() => setSourceType("file")}>
              Tải file từ máy
            </button>
            <button type="button" role="tab" aria-selected={sourceType === "link"} onClick={() => setSourceType("link")}>
              Liên kết bên ngoài
            </button>
          </div>

          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="mat-title">Tên tài liệu *</label>
              <input id="mat-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Slide buổi chia sẻ — Chương 1" maxLength={160} />
            </div>
            <div className="field">
              <label htmlFor="mat-cat">Phân loại</label>
              <select id="mat-cat" value={category} onChange={(e) => setCategory(e.target.value as MaterialCategory)}>
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{MATERIAL_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="mat-desc">Mô tả ngắn</label>
            <textarea id="mat-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Tóm tắt nội dung tài liệu, lưu ý khi sử dụng…" maxLength={1000} />
          </div>

          {sourceType === "file" ? (
            <div className="field">
              <label htmlFor="mat-file">
                Chọn file tải lên {editing?.fileName ? <span>(bỏ trống để giữ file cũ: {editing.fileName})</span> : <span>*</span>}
              </label>
              <input
                id="mat-file"
                type="file"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.md,.zip"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <p className="helper">Hỗ trợ PDF, Office (PPT/DOC/XLS), ảnh (PNG/JPG/WEBP), TXT/MD, ZIP. Tối đa 10 MB.</p>
            </div>
          ) : (
            <div className="field">
              <label htmlFor="mat-url">Đường dẫn tài liệu (https://) *</label>
              <input id="mat-url" type="url" value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="https://drive.google.com/..." />
            </div>
          )}

          <div className="btc-form-row">
            <div className="field">
              <label htmlFor="mat-access">Quyền truy cập</label>
              <select id="mat-access" value={accessLevel} onChange={(e) => setAccessLevel(e.target.value as MaterialAccessLevel)}>
                {MATERIAL_ACCESS_LEVELS.map((a) => (
                  <option key={a} value={a}>{MATERIAL_ACCESS_LABELS[a]}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="mat-release">Thời điểm công bố</label>
              <select id="mat-release" value={releaseTiming} onChange={(e) => setReleaseTiming(e.target.value as MaterialReleaseTiming)}>
                {MATERIAL_RELEASE_TIMINGS.map((t) => (
                  <option key={t} value={t}>{MATERIAL_RELEASE_LABELS[t]}</option>
                ))}
              </select>
            </div>
          </div>
          {category === "policy" && (
            <p className="helper" style={{ margin: "-6px 0 8px" }}>
              Gợi ý: với tệp <strong>Chính sách / Thể lệ</strong>, hãy chọn quyền <strong>Công khai</strong> và thời điểm <strong>Trước sự kiện</strong> để người tham gia đọc trước khi đăng ký.
            </p>
          )}

          <label className="checkbox-label">
            <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
            Hiển thị tài liệu cho người dùng đủ điều kiện (bỏ chọn để tạm ẩn)
          </label>

          <div className="actions" style={{ marginBottom: 0 }}>
            <button type="submit" className="button primary sm" disabled={busy}>
              {busy ? "Đang lưu…" : editing ? "Lưu cập nhật" : "Đăng tài liệu"}
            </button>
            <button type="button" className="button secondary sm" disabled={busy} onClick={() => setFormOpen(false)}>
              Hủy
            </button>
          </div>
        </form>
      )}

      {materials.length === 0 ? (
        <EmptyState
          icon={<InboxIcon size={24} />}
          title="Chưa có tài liệu nào"
          description="Đăng slide, handout hoặc link bài tập để người tham dự xem trước và tải về đúng thời điểm."
          action={
            canEdit ? (
              <button type="button" className="button primary sm" onClick={openCreate}>
                <PlusIcon size={14} /> Thêm tài liệu đầu tiên
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="btc-table-wrap" style={{ boxShadow: "none" }}>
          <table className="btc-table">
            <thead>
              <tr>
                <th>Tài liệu</th>
                <th>Quyền truy cập</th>
                <th>Thời điểm mở</th>
                <th>Lượt tải</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong className="icon-inline">
                      <FileTextIcon size={14} /> {m.title}
                    </strong>
                    <span>
                      {MATERIAL_CATEGORY_LABELS[m.category]} ·{" "}
                      {m.sourceType === "file"
                        ? `${m.fileName ?? "Tệp"}${m.fileSize ? ` (${formatFileSize(m.fileSize)})` : ""}`
                        : "Liên kết ngoài"}
                    </span>
                    {m.hiddenByAdmin && (
                      <span style={{ color: "var(--danger)", fontWeight: 600 }}>
                        Đã bị Admin ẩn{m.adminNote ? `: ${m.adminNote}` : ""}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${m.accessLevel === "public" ? "success" : m.accessLevel === "checked_in" ? "warning" : ""}`}>
                      {MATERIAL_ACCESS_LABELS[m.accessLevel]}
                    </span>
                  </td>
                  <td>{MATERIAL_RELEASE_LABELS[m.releaseTiming]}</td>
                  <td className="btc-code">{m.downloadCount}</td>
                  <td>
                    {m.hiddenByAdmin ? (
                      <span className="badge danger">Admin đã ẩn</span>
                    ) : m.published ? (
                      <span className="badge success">Đang mở</span>
                    ) : (
                      <span className="badge neutral">Đang ẩn</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {m.sourceType === "file" ? (
                        <a
                          className="button secondary sm"
                          href={`/api/events/${encodeURIComponent(event.eventCode)}/materials/${encodeURIComponent(m.id)}/access?mode=download`}
                        >
                          <DownloadIcon size={13} /> Tải
                        </a>
                      ) : (
                        m.externalUrl && (
                          <a className="button secondary sm" href={m.externalUrl} target="_blank" rel="noreferrer">
                            <ExternalLinkIcon size={13} /> Mở
                          </a>
                        )
                      )}
                      {canEdit && (
                        <>
                          <button type="button" className="button secondary sm" onClick={() => openEdit(m)}>
                            <EditIcon size={13} /> Sửa
                          </button>
                          <button type="button" className="button danger-action sm" onClick={() => setDeleteTarget(m)}>
                            <TrashIcon size={13} /> Xóa
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `Xóa tài liệu “${deleteTarget.title}”?` : "Xóa tài liệu?"}
        description="File hoặc liên kết tài liệu sẽ bị gỡ khỏi sự kiện ngay lập tức và người tham gia không thể tải nữa."
        confirmLabel="Xóa tài liệu"
        tone="danger"
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </section>
  );
}
