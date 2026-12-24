"use client";
import { useEffect, useRef, useState } from "react";
import type { EventMaterialDto, MaterialCategory } from "../contracts/btc-access";
import {
  formatFileSize,
  MATERIAL_ACCESS_LABELS,
  MATERIAL_CATEGORY_LABELS,
  MATERIAL_RELEASE_LABELS,
} from "../domain/materials";
import { DownloadIcon, ExternalLinkIcon, EyeIcon, FileTextIcon, InboxIcon, LockIcon, XIcon } from "./Icons";
import { EmptyState } from "./UiPrimitives";

export function MaterialListPanel({
  eventCode,
  heading = "Tài liệu hội thảo",
  compact = false,
  includeCategories,
  excludeCategories,
  hideWhenEmpty = false,
}: {
  eventCode: string;
  heading?: string;
  compact?: boolean;
  includeCategories?: MaterialCategory[];
  excludeCategories?: MaterialCategory[];
  hideWhenEmpty?: boolean;
}) {
  const [rawMaterials, setRawMaterials] = useState<EventMaterialDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewItem, setPreviewItem] = useState<EventMaterialDto | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/events/${encodeURIComponent(eventCode)}/materials`, { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        const body = await res.json();
        if (!res.ok) {
          setError(body?.message || "Chưa tải được danh sách tài liệu.");
          return;
        }
        setRawMaterials((body?.data?.materials ?? []) as EventMaterialDto[]);
      })
      .catch(() => {
        if (active) setError("Chưa kết nối được máy chủ để tải tài liệu.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventCode]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (previewItem && !d.open) d.showModal();
    if (!previewItem && d.open) d.close();
  }, [previewItem]);

  async function openPreview(item: EventMaterialDto) {
    setPreviewText(null);
    setPreviewItem(item);
    const base = (item.mimeType ?? "").split(";")[0].trim().toLowerCase();
    if (base === "text/plain" || base === "text/markdown") {
      try {
        const res = await fetch(
          `/api/events/${encodeURIComponent(eventCode)}/materials/${encodeURIComponent(item.id)}/access?mode=preview`,
          { cache: "no-store" },
        );
        if (res.ok) setPreviewText(await res.text());
        else setPreviewText("Không thể xem trước nội dung tài liệu này.");
      } catch {
        setPreviewText("Mất kết nối khi đọc nội dung xem trước.");
      }
    }
  }

  async function openExternalLink(item: EventMaterialDto) {
    const res = await fetch(
      `/api/events/${encodeURIComponent(eventCode)}/materials/${encodeURIComponent(item.id)}/access?mode=download`,
      { cache: "no-store" },
    );
    const body = await res.json().catch(() => null);
    if (res.ok && body?.data?.redirectUrl) {
      window.open(String(body.data.redirectUrl), "_blank", "noopener,noreferrer");
    } else {
      setError(body?.message || "Bạn chưa đủ quyền mở tài liệu này.");
    }
  }

  const materials = rawMaterials.filter((m) => {
    if (includeCategories?.length && !includeCategories.includes(m.category)) return false;
    if (excludeCategories?.length && excludeCategories.includes(m.category)) return false;
    return true;
  });

  if (hideWhenEmpty && !loading && !error && materials.length === 0) return null;

  const content = (
    <>
      {!compact && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>{heading}</h2>
          {!loading && materials.length > 0 && (
            <span className="helper" style={{ margin: 0 }}>
              {materials.length} tài liệu
            </span>
          )}
        </div>
      )}

      {loading ? (
        <div style={{ display: "grid", gap: 10 }} role="status" aria-label="Đang tải tài liệu">
          <div className="skeleton skeleton-card" style={{ height: 68 }} />
          <div className="skeleton skeleton-card" style={{ height: 68 }} />
        </div>
      ) : error ? (
        <div className="notice warning" role="alert">
          <p>{error}</p>
        </div>
      ) : materials.length === 0 ? (
        <EmptyState
          icon={<InboxIcon size={22} />}
          title="Chưa có tài liệu nào được chia sẻ"
          description="Ban tổ chức sẽ đăng slide, tài liệu tham khảo hoặc bài tập tại đây trước, trong hoặc sau sự kiện."
        />
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {materials.map((m) => {
            const accessUrl = `/api/events/${encodeURIComponent(eventCode)}/materials/${encodeURIComponent(m.id)}/access`;
            const isLocked = !m.accessible;
            return (
              <article
                key={m.id}
                style={{
                  border: `1px solid ${isLocked ? "var(--border)" : "#C7C9F6"}`,
                  background: isLocked ? "var(--background)" : "#FAF9FF",
                  borderRadius: 14,
                  padding: "14px 16px",
                  display: "grid",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 4 }}>
                      <span className="badge neutral">{MATERIAL_CATEGORY_LABELS[m.category]}</span>
                      <span className={`badge ${m.accessLevel === "public" ? "success" : m.accessLevel === "checked_in" ? "warning" : ""}`}>
                        {MATERIAL_ACCESS_LABELS[m.accessLevel]}
                      </span>
                      <span className="helper" style={{ margin: 0 }}>
                        Mở: {MATERIAL_RELEASE_LABELS[m.releaseTiming]}
                      </span>
                    </div>
                    <strong className="icon-inline" style={{ fontSize: "0.95rem" }}>
                      {isLocked ? <LockIcon size={15} /> : <FileTextIcon size={15} />}
                      <span>{m.title}</span>
                    </strong>
                    {m.description && (
                      <p className="helper" style={{ margin: "4px 0 0", color: "#4C4957" }}>
                        {m.description}
                      </p>
                    )}
                    <p className="helper" style={{ margin: "4px 0 0" }}>
                      {m.sourceType === "file"
                        ? `${m.fileName || "Tệp đính kèm"}${m.fileSize ? ` · ${formatFileSize(m.fileSize)}` : ""}`
                        : "Liên kết tài liệu bên ngoài"}
                      {m.downloadCount > 0 ? ` · ${m.downloadCount} lượt tải/mở` : ""}
                    </p>
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    {isLocked ? (
                      <span className="badge neutral">
                        <LockIcon size={12} /> Chưa mở quyền
                      </span>
                    ) : m.sourceType === "link" ? (
                      <button type="button" className="button primary sm" onClick={() => void openExternalLink(m)}>
                        <ExternalLinkIcon size={14} /> Mở tài liệu
                      </button>
                    ) : (
                      <>
                        {m.canPreview && (
                          <button type="button" className="button secondary sm" onClick={() => void openPreview(m)}>
                            <EyeIcon size={14} /> Xem trước
                          </button>
                        )}
                        <a className="button primary sm" href={`${accessUrl}?mode=download`}>
                          <DownloadIcon size={14} /> Tải về
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {isLocked && m.lockReason && (
                  <p className="helper icon-inline" style={{ margin: 0, color: "var(--warning)", fontWeight: 600 }}>
                    <LockIcon size={13} /> {m.lockReason}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        style={{ width: "min(860px, calc(100vw - 24px))", maxHeight: "90vh" }}
        onClose={() => {
          setPreviewItem(null);
          setPreviewText(null);
        }}
      >
        {previewItem && (
          <div style={{ display: "grid", gap: 12 }}>
            <div className="dialog-head">
              <h2 style={{ margin: 0 }}>{previewItem.title}</h2>
              <button
                type="button"
                className="btn-icon-only"
                aria-label="Đóng xem trước"
                onClick={() => setPreviewItem(null)}
              >
                <XIcon size={18} />
              </button>
            </div>
            {(() => {
              const url = `/api/events/${encodeURIComponent(eventCode)}/materials/${encodeURIComponent(previewItem.id)}/access?mode=preview`;
              const base = (previewItem.mimeType ?? "").split(";")[0].trim().toLowerCase();
              if (base === "application/pdf") {
                return <iframe title={previewItem.title} src={url} style={{ width: "100%", height: "64vh", border: "1px solid var(--border)", borderRadius: 12 }} />;
              }
              if (base.startsWith("image/")) {
                return (
                  <div style={{ textAlign: "center", maxHeight: "64vh", overflow: "auto", background: "var(--background)", borderRadius: 12, padding: 12 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- File preview served via authenticated API stream */}
                    <img src={url} alt={previewItem.title} style={{ maxWidth: "100%", maxHeight: "60vh", borderRadius: 8 }} />
                  </div>
                );
              }
              return (
                <pre style={{ maxHeight: "60vh", overflow: "auto", margin: 0, padding: 16, background: "var(--background)", borderRadius: 12, border: "1px solid var(--border)", whiteSpace: "pre-wrap", fontSize: ".875rem" }}>
                  {previewText ?? "Đang tải nội dung xem trước…"}
                </pre>
              );
            })()}
            <div className="actions" style={{ justifyContent: "flex-end", marginBottom: 0 }}>
              <a className="button primary sm" href={`/api/events/${encodeURIComponent(eventCode)}/materials/${encodeURIComponent(previewItem.id)}/access?mode=download`}>
                <DownloadIcon size={14} /> Tải về máy
              </a>
              <button type="button" className="button secondary sm" onClick={() => setPreviewItem(null)}>
                Đóng
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );

  if (compact) return content;
  return (
    <section className="panel" id="tai-lieu">
      {content}
    </section>
  );
}
