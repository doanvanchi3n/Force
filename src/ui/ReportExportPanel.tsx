"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExportSnapshotDto } from "../contracts/export";
import { exportFilename, isExportSnapshot } from "../domain/export";
import { clearPendingBtcMutations } from "./BtcSession";

type ExportError =
  | { kind: "forbidden"; message: string }
  | { kind: "rate_limited"; message: string }
  | { kind: "unavailable"; message: string }
  | { kind: "download_failed"; message: string };

function formatSnapshotTime(iso: string, timezone: string) {
  try {
    const formatted = new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: timezone || "Asia/Ho_Chi_Minh",
    }).format(new Date(iso));
    const tzLabel = timezone === "Asia/Ho_Chi_Minh" ? "Asia/Ho_Chi_Minh (UTC+07:00)" : timezone;
    return `${formatted} · ${tzLabel}`;
  } catch {
    return iso;
  }
}

function statusClass(label: ExportSnapshotDto["rows"][number]["statusLabel"]) {
  if (label === "Đã tham dự") return "btc-status checked";
  if (label === "Đã hủy") return "btc-status cancelled";
  return "btc-status";
}

export function ReportExportPanel({
  eventCode,
  canExport,
  timezone,
}: {
  eventCode: string;
  canExport: boolean;
  timezone: string;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<ExportSnapshotDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ExportError | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [nowTick, setNowTick] = useState(0);

  const mounted = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);
  const requestSeq = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= cooldownUntil) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const cooldownSeconds = cooldownUntil > nowTick ? Math.max(1, Math.ceil((cooldownUntil - nowTick) / 1000)) : 0;

  const fetchSnapshot = useCallback(async () => {
    if (!canExport) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    const seq = ++requestSeq.current;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);

    setBusy(true);
    setError(null);
    setStatusNote("Đang chuẩn bị bản xem trước CSV…");

    try {
      const response = await fetch(`/api/btc/events/${encodeURIComponent(eventCode)}/exports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store",
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null);
      if (!mounted.current || requestSeq.current !== seq) return;

      if (response.status === 401) {
        clearPendingBtcMutations();
        setSnapshot(null);
        setError(null);
        setStatusNote("");
        router.replace("/btc/login?reason=expired");
        return;
      }

      if (response.status === 403) {
        setSnapshot(null);
        setError({
          kind: "forbidden",
          message: "Bạn chưa có quyền thực hiện thao tác này.",
        });
        setStatusNote("");
        return;
      }

      if (response.status === 429) {
        const retryHeader = Number(response.headers.get("Retry-After") ?? "5");
        const waitSeconds = Number.isFinite(retryHeader) && retryHeader > 0 ? Math.ceil(retryHeader) : 5;
        const now = Date.now();
        setNowTick(now);
        setCooldownUntil(now + waitSeconds * 1000);
        setError({
          kind: "rate_limited",
          message: `Bạn đang tạo bản xem trước quá nhanh. Hãy thử lại sau ${waitSeconds} giây; bản xem trước hiện tại (nếu có) vẫn được giữ nguyên.`,
        });
        setStatusNote("");
        return;
      }

      if (!response.ok || !isExportSnapshot(body?.data, eventCode)) {
        setError({
          kind: "unavailable",
          message: "Chưa thể tải bản xem trước CSV mới từ máy chủ. Nếu đã có bản xem trước trước đó, dữ liệu đang hiển thị chưa được làm mới.",
        });
        setStatusNote("");
        return;
      }

      setSnapshot(body.data);
      setError(null);
      setStatusNote(
        body.data.rowCount === 0
          ? "Đã tải bản xem trước CSV: 0 bản ghi (chỉ gồm dòng tiêu đề)."
          : `Đã tải bản xem trước CSV gồm ${body.data.rowCount} bản ghi.`,
      );
    } catch {
      if (!mounted.current || requestSeq.current !== seq) return;
      setError({
        kind: "unavailable",
        message: "Đang mất kết nối hoặc hết thời gian chờ. Bản xem trước hiện tại (nếu có) chưa được làm mới; hãy thử lại.",
      });
      setStatusNote("");
    } finally {
      window.clearTimeout(timeout);
      if (mounted.current && requestSeq.current === seq) setBusy(false);
    }
  }, [canExport, eventCode, router]);

  useEffect(() => {
    if (!canExport) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Tải snapshot xuất CSV sau hydration; state cập nhật khi fetch hoàn tất.
    void fetchSnapshot();
  }, [canExport, fetchSnapshot]);

  function handleDownload() {
    if (!snapshot || busy) return;
    try {
      const blob = new Blob(["\uFEFF", snapshot.csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = exportFilename(snapshot.eventCode, snapshot.snapshotAt);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setError((current) => (current?.kind === "download_failed" ? null : current));
      setStatusNote(`Đã tải tệp CSV từ bản xem trước lúc ${formatSnapshotTime(snapshot.snapshotAt, timezone)}.`);
    } catch {
      setError({
        kind: "download_failed",
        message: "Chưa thể tạo hoặc tải tệp CSV trên trình duyệt. Bản xem trước vẫn được giữ nguyên, hãy thử tải lại.",
      });
      setStatusNote("");
    }
  }

  return (
    <section className="btc-card btc-export-panel" aria-labelledby="btc-export-title">
      <div className="btc-export-head">
        <div>
          <p className="btc-card-label">Xuất báo cáo CSV</p>
          <h3 id="btc-export-title">Xem trước và tải tệp báo cáo</h3>
        </div>
        {canExport ? (
          <div className="btc-export-actions">
            <button
              type="button"
              className="button secondary"
              onClick={() => void fetchSnapshot()}
              disabled={busy || cooldownSeconds > 0}
            >
              {busy
                ? "Đang tải xem trước…"
                : cooldownSeconds > 0
                  ? `Chờ ${cooldownSeconds} giây`
                  : "Làm mới xem trước"}
            </button>
            <button
              type="button"
              className="button"
              onClick={handleDownload}
              disabled={busy || !snapshot}
            >
              Tải tệp CSV
            </button>
          </div>
        ) : (
          <div className="btc-export-actions">
            <button type="button" className="button" disabled aria-describedby="btc-export-no-perm">
              Tải tệp CSV
            </button>
          </div>
        )}
      </div>

      {!canExport ? (
        <p id="btc-export-no-perm" className="btc-stat-note" role="status">
          Bạn chưa có quyền <strong>Xuất dữ liệu</strong> cho sự kiện này. Không có dữ liệu xuất nào được cấp.
        </p>
      ) : (
        <>
          <p className="btc-export-live" role="status" aria-live="polite">
            {statusNote}
          </p>

          {error && (
            <div className={`notice ${error.kind === "forbidden" ? "danger" : "warning"} btc-export-notice`} role="alert">
              <p>{error.message}</p>
              {error.kind === "unavailable" && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => void fetchSnapshot()}
                  disabled={busy}
                >
                  Thử tải lại xem trước
                </button>
              )}
              {error.kind === "download_failed" && snapshot && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={handleDownload}
                  disabled={busy}
                >
                  Thử tải lại tệp CSV
                </button>
              )}
            </div>
          )}

          {!snapshot && busy && (
            <p className="btc-stat-note" aria-busy="true">
              Đang tạo snapshot xem trước từ toàn bộ hồ sơ sự kiện…
            </p>
          )}

          {snapshot && (
            <div className="btc-export-body">
              <div className="btc-export-meta">
                <span>
                  <strong>Phạm vi:</strong> Toàn bộ hồ sơ sự kiện (gồm đã hủy) · 4 cột core · UTF-8
                </span>
                <span>
                  <strong>Số bản ghi:</strong> <span className="btc-code">{snapshot.rowCount}</span>
                </span>
                <span>
                  <strong>Thời điểm snapshot:</strong> {formatSnapshotTime(snapshot.snapshotAt, timezone)}
                </span>
              </div>

              {snapshot.rowCount === 0 && (
                <div className="notice info btc-export-empty" role="status">
                  <p>
                    Sự kiện hiện có <strong>0 bản ghi</strong>. Tệp CSV tải về sẽ chỉ gồm dòng tiêu đề 4 cột (không tạo hàng giả).
                  </p>
                </div>
              )}

              <div className="btc-table-wrap">
                <table className="btc-table btc-export-table">
                  <thead>
                    <tr>
                      {snapshot.columns.map((column) => (
                        <th key={column} scope="col">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.rows.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="btc-export-empty-cell">
                          0 bản ghi trong snapshot này.
                        </td>
                      </tr>
                    ) : (
                      snapshot.rows.map((row) => (
                        <tr key={row.displayCode}>
                          <td className="btc-code">{row.displayCode}</td>
                          <td><strong>{row.name}</strong></td>
                          <td className="btc-export-email">{row.email}</td>
                          <td>
                            <span className={statusClass(row.statusLabel)}>{row.statusLabel}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="btc-csv-box">
                <p className="btc-card-label">Nội dung CSV nguyên văn sẽ tải</p>
                <pre className="btc-csv-preview" tabIndex={0} aria-label="Nội dung CSV sẽ tải">
                  {snapshot.csv}
                </pre>
              </div>

              <p className="btc-detail-note">
                Nút <strong>Tải tệp CSV</strong> luôn xuất đúng bản xem trước đang hiển thị ở trên mà không tự truy vấn lại dữ liệu mới. Nếu hồ sơ vừa thay đổi, hãy bấm <strong>Làm mới xem trước</strong> trước khi tải.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
