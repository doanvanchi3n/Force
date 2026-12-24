"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from "./Icons";
import { COVERS } from "./PosterUi";

export const COVER_NAMES = [
  "Xanh Electric",
  "Cam Năng lượng",
  "Vàng Rực rỡ",
  "Xanh Ngọc",
  "Tím Sáng tạo",
  "Đen Poster",
];

export type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  maxReasonLength?: number;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  tone = "danger",
  requireReason = false,
  reasonLabel = "Lý do (bắt buộc)",
  reasonPlaceholder = "Nhập lý do cụ thể…",
  maxReasonLength = 300,
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const reasonId = useId();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const prevFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      prevFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      prevFocus.current?.focus();
    }
  }, [open]);

  function handleClose() {
    setReason("");
    setReasonError("");
    onCancel();
    prevFocus.current?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const trimmed = reason.trim();
    if (requireReason && !trimmed) {
      setReasonError("Vui lòng nhập lý do trước khi xác nhận.");
      return;
    }
    setReasonError("");
    await onConfirm(trimmed);
    setReason("");
  }

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) handleClose();
      }}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="btn-icon-only"
            aria-label="Đóng hộp thoại"
            disabled={busy}
            onClick={handleClose}
          >
            <XIcon size={18} />
          </button>
        </div>
        <p id={descId} className="dialog-desc">
          {description}
        </p>
        {requireReason && (
          <div className="field" style={{ margin: "14px 0 0" }}>
            <label htmlFor={reasonId}>{reasonLabel}</label>
            <textarea
              id={reasonId}
              rows={3}
              value={reason}
              maxLength={maxReasonLength}
              placeholder={reasonPlaceholder}
              disabled={busy}
              aria-invalid={!!reasonError}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError("");
              }}
            />
            {reasonError && <p className="field-error">{reasonError}</p>}
          </div>
        )}
        <div className="actions" style={{ justifyContent: "flex-end", marginBottom: 0 }}>
          <button type="button" className="button secondary sm" disabled={busy} onClick={handleClose}>
            {cancelLabel}
          </button>
          <button
            type="submit"
            className={`button sm ${tone === "danger" ? "danger-action" : "primary"}`}
            disabled={busy}
          >
            {busy ? "Đang xử lý…" : confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Tìm kiếm…",
  ariaLabel = "Tìm kiếm",
  id,
  maxLength = 100,
  className = "",
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  id?: string;
  maxLength?: number;
  className?: string;
}) {
  return (
    <div className={`search-input-wrap${className ? ` ${className}` : ""}`}>
      <SearchIcon size={16} className="search-input-icon" />
      <input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        maxLength={maxLength}
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <button
          type="button"
          className="search-input-clear"
          aria-label="Xóa từ khóa tìm kiếm"
          onClick={() => onChange("")}
        >
          <XIcon size={14} />
        </button>
      )}
    </div>
  );
}

export function PaginationBar({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  if (total <= pageSize) return null;
  const from = (safePage - 1) * pageSize + 1;
  const to = Math.min(total, safePage * pageSize);

  return (
    <nav className="pagination-bar" aria-label="Phân trang">
      <span className="pagination-meta">
        Đang xem <strong>{from}–{to}</strong> / {total}
      </span>
      <div className="pagination-btns">
        <button
          type="button"
          className="button secondary sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeftIcon size={15} /> Trước
        </button>
        <span className="pagination-page">
          Trang {safePage} / {totalPages}
        </span>
        <button
          type="button"
          className="button secondary sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Sau <ChevronRightIcon size={15} />
        </button>
      </div>
    </nav>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-ic" aria-hidden="true">
        {icon}
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ variant = "cards" }: { variant?: "cards" | "table" | "profile" }) {
  if (variant === "profile") {
    return (
      <div className="profile-layout" role="status" aria-label="Đang tải dữ liệu">
        <div className="panel" style={{ display: "grid", gap: 14, justifyItems: "center" }}>
          <div className="skeleton" style={{ width: 72, height: 72, borderRadius: "50%" }} />
          <div className="skeleton skeleton-line" style={{ width: "60%", height: 20 }} />
          <div className="skeleton skeleton-line" style={{ width: "80%" }} />
          <div className="skeleton skeleton-line" style={{ width: "100%", height: 60, borderRadius: 14 }} />
          <div className="skeleton skeleton-line" style={{ width: "100%", height: 38, borderRadius: 999 }} />
        </div>
        <div className="panel" style={{ display: "grid", gap: 14 }}>
          <div className="skeleton skeleton-line" style={{ width: "42%", height: 30 }} />
          <div className="skeleton skeleton-line" style={{ width: "100%", height: 36, borderRadius: 999 }} />
          <div className="skeleton skeleton-card" style={{ height: 92 }} />
          <div className="skeleton skeleton-card" style={{ height: 92 }} />
          <div className="skeleton skeleton-card" style={{ height: 92 }} />
        </div>
      </div>
    );
  }
  if (variant === "table") {
    return (
      <div className="btc-card" style={{ display: "grid", gap: 12 }} role="status" aria-label="Đang tải bảng dữ liệu">
        <div className="skeleton skeleton-line" style={{ width: "36%", height: 22 }} />
        <div className="skeleton skeleton-line" style={{ width: "100%", height: 40, borderRadius: 10 }} />
        <div className="skeleton skeleton-line" style={{ width: "100%", height: 48, borderRadius: 10 }} />
        <div className="skeleton skeleton-line" style={{ width: "100%", height: 48, borderRadius: 10 }} />
        <div className="skeleton skeleton-line" style={{ width: "100%", height: 48, borderRadius: 10 }} />
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gap: 18 }} role="status" aria-label="Đang tải nội dung">
      <div className="skeleton skeleton-line" style={{ width: "38%", height: 32 }} />
      <div className="btc-stats" style={{ marginBottom: 0 }}>
        <div className="skeleton skeleton-card" style={{ height: 104 }} />
        <div className="skeleton skeleton-card" style={{ height: 104 }} />
        <div className="skeleton skeleton-card" style={{ height: 104 }} />
        <div className="skeleton skeleton-card" style={{ height: 104 }} />
      </div>
      <div className="btc-event-grid">
        <div className="skeleton skeleton-card" style={{ height: 128 }} />
        <div className="skeleton skeleton-card" style={{ height: 128 }} />
        <div className="skeleton skeleton-card" style={{ height: 128 }} />
      </div>
    </div>
  );
}

export function ColorSwatchPicker({
  value,
  onChange,
  label = "Tông màu bìa",
}: {
  value: number;
  onChange: (tone: number) => void;
  label?: string;
}) {
  const safeVal = Math.abs(value) % COVERS.length;
  return (
    <div className="swatch-picker" role="group" aria-label={label}>
      <div className="swatch-grid">
        {COVERS.map((bg, idx) => {
          const active = safeVal === idx;
          return (
            <button
              key={idx}
              type="button"
              className={`swatch-btn${active ? " active" : ""}`}
              style={{ background: bg }}
              aria-pressed={active}
              aria-label={COVER_NAMES[idx] ?? `Màu ${idx + 1}`}
              title={COVER_NAMES[idx] ?? `Màu ${idx + 1}`}
              onClick={() => onChange(idx)}
            >
              {active && <CheckIcon size={16} strokeWidth={2.5} />}
            </button>
          );
        })}
      </div>
      <span className="helper" style={{ margin: "6px 0 0" }}>
        Đang chọn: <strong>{COVER_NAMES[safeVal] ?? `Màu #${safeVal + 1}`}</strong>
      </span>
    </div>
  );
}
