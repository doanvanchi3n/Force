"use client";
import { useCallback, useState } from "react";
import type { BtcExportSnapshot, BtcSummary } from "../contracts/btc-access";
import { useWorkspace } from "./BtcEvent";
import { Checking, FailureNotice, isSummary, useBtcResource } from "./BtcSession";
import { DownloadIcon, PrinterIcon, StarIcon } from "./Icons";
import { PaginationBar } from "./UiPrimitives";

function isSnapshot(value: unknown): value is BtcExportSnapshot {
  return (
    !!value &&
    typeof value === "object" &&
    Array.isArray((value as BtcExportSnapshot).columns) &&
    Array.isArray((value as BtcExportSnapshot).rows) &&
    typeof (value as BtcExportSnapshot).csvText === "string"
  );
}

export function BtcReportView() {
  const { event } = useWorkspace();
  const canReport = event.permissions.includes("report");
  const canExport = event.permissions.includes("export");
  const [csvPage, setCsvPage] = useState(1);
  const CSV_PAGE_SIZE = 20;

  const acceptSummary = useCallback((v: unknown): v is BtcSummary => isSummary(v), []);
  const { data: summary, failure: sumFail } = useBtcResource(
    canReport ? `/api/btc/events/${encodeURIComponent(event.eventCode)}/summary` : "",
    acceptSummary,
  );

  const acceptExport = useCallback((v: unknown): v is BtcExportSnapshot => isSnapshot(v), []);
  const { data: snapshot, failure: expFail, reload: reloadSnapshot } = useBtcResource(
    canExport ? `/api/btc/events/${encodeURIComponent(event.eventCode)}/export` : "",
    acceptExport,
  );

  if (!canReport) {
    return (
      <div className="notice warning">
        <h2>Chưa có quyền xem báo cáo</h2>
        <p>Tài khoản của bạn cần quyền “Xem báo cáo” để xem thống kê sự kiện này.</p>
      </div>
    );
  }

  if (sumFail === "forbidden") return <FailureNotice failure="forbidden" />;
  if (!summary && !sumFail) return <Checking leaving={false} text="Đang tổng hợp số liệu báo cáo…" />;

  const active = summary?.active ?? (summary ? summary.registered + summary.checked : 0);
  const rate = summary?.attendanceRate ?? (active > 0 && summary ? Math.round((100 * summary.checked) / active) : 0);
  const cancelRate = summary?.cancelRate ?? (summary && summary.total > 0 ? Math.round((100 * summary.cancelled) / summary.total) : 0);
  const noShowRate = summary?.noShowRate ?? (active > 0 && summary ? Math.round((100 * summary.registered) / active) : 0);

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {summary && (
        <>
          <ul className="btc-stats" aria-label="Báo cáo tổng hợp">
            <li className="btc-stat total">
              <span className="btc-stat-label">Tổng hồ sơ</span>
              <strong>{summary.total}</strong>
              <span className="btc-stat-hint">Gồm cả hồ sơ đã hủy</span>
            </li>
            <li className="btc-stat checked">
              <span className="btc-stat-label">Tỷ lệ Check-in</span>
              <strong>{rate}%</strong>
              <span className="btc-stat-hint">
                {summary.checked} / {active} đăng ký hiệu lực
              </span>
            </li>
            <li className="btc-stat">
              <span className="btc-stat-label">Tỷ lệ Vắng mặt (No-show)</span>
              <strong>{noShowRate}%</strong>
              <span className="btc-stat-hint">{summary.registered} người đã ĐK nhưng chưa đến</span>
            </li>
            <li className="btc-stat cancelled">
              <span className="btc-stat-label">Tỷ lệ Hủy đăng ký</span>
              <strong>{cancelRate}%</strong>
              <span className="btc-stat-hint">{summary.cancelled} lượt đã hủy</span>
            </li>
          </ul>

          <section className="btc-card">
            <h2>Phân bố trạng thái chi tiết</h2>
            {summary.total > 0 && (() => {
              const other = (summary.pendingApproval ?? 0) + (summary.waitlisted ?? 0) + (summary.rejected ?? 0);
              const pct = (n: number) => `${Math.max(0, (n / summary.total) * 100)}%`;
              return (
                <div className="report-dist-bar" role="img" aria-label={`Đã tham dự ${summary.checked}, Đã đăng ký ${summary.registered}, Đã hủy ${summary.cancelled}, Khác ${other}`}>
                  {summary.checked > 0 && <i className="seg-checked" style={{ width: pct(summary.checked) }} />}
                  {summary.registered > 0 && <i className="seg-registered" style={{ width: pct(summary.registered) }} />}
                  {other > 0 && <i className="seg-other" style={{ width: pct(other) }} />}
                  {summary.cancelled > 0 && <i className="seg-cancelled" style={{ width: pct(summary.cancelled) }} />}
                </div>
              );
            })()}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <span className="badge">Đã đăng ký: {summary.registered}</span>
              <span className="badge success">Đã tham dự: {summary.checked}</span>
              <span className="badge warning">Chờ duyệt: {summary.pendingApproval ?? 0}</span>
              <span className="badge warning">Hàng chờ: {summary.waitlisted ?? 0}</span>
              <span className="badge danger">Đã hủy: {summary.cancelled}</span>
              <span className="badge danger">Từ chối: {summary.rejected ?? 0}</span>
              {summary.feedbackCount !== undefined && summary.feedbackCount > 0 && summary.avgRating !== null && summary.avgRating !== undefined && (
                <span className="badge warning">
                  <StarIcon size={12} filled /> Đánh giá trung bình: {summary.avgRating}/5 ({summary.feedbackCount} lượt)
                </span>
              )}
            </div>
          </section>
        </>
      )}

      {canExport ? (
        <section className="btc-card">
          <div className="btc-section-row">
            <div>
              <h2 style={{ margin: 0 }}>Xem trước và xuất tệp CSV</h2>
              <p className="helper" style={{ margin: 0 }}>
                {snapshot
                  ? `Snapshot ${snapshot.rows.length} bản ghi (gồm cả đã hủy), tạo lúc ${new Intl.DateTimeFormat("vi-VN", {
                      dateStyle: "short",
                      timeStyle: "medium",
                      timeZone: event.timezone,
                    }).format(new Date(snapshot.snapshotAt))}.`
                  : "Đang tạo bản xem trước…"}
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} className="no-print">
              <button type="button" className="button secondary sm" onClick={() => void reloadSnapshot()}>
                Làm mới snapshot
              </button>
              <button type="button" className="button secondary sm" onClick={() => window.print()}>
                <PrinterIcon size={14} /> In / Lưu PDF
              </button>
              <a className="button primary sm" href={`/api/btc/events/${encodeURIComponent(event.eventCode)}/export?format=csv`}>
                <DownloadIcon size={14} /> Tải CSV / Excel (UTF-8)
              </a>
            </div>
          </div>

          {expFail && <FailureNotice failure={expFail} />}
          {snapshot && (() => {
            const safePage = Math.min(csvPage, Math.max(1, Math.ceil(snapshot.rows.length / CSV_PAGE_SIZE)));
            const pagedRows = snapshot.rows.slice((safePage - 1) * CSV_PAGE_SIZE, safePage * CSV_PAGE_SIZE);
            return (
              <div className="btc-table-wrap" style={{ boxShadow: "none", marginTop: 12 }}>
                <table className="btc-table">
                  <thead>
                    <tr>
                      {snapshot.columns.map((col) => (
                        <th key={col} scope="col">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pagedRows.length ? (
                      pagedRows.map((cells, idx) => (
                        <tr key={idx}>
                          <td className="btc-code">{cells[0]}</td>
                          <td>{cells[1]}</td>
                          <td>{cells[2]}</td>
                          <td>{cells[3]}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} style={{ textAlign: "center", color: "var(--muted)" }}>
                          Chưa có bản ghi nào (tệp tải xuống sẽ chỉ gồm dòng tiêu đề).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                <PaginationBar page={safePage} pageSize={CSV_PAGE_SIZE} total={snapshot.rows.length} onPageChange={setCsvPage} />
              </div>
            );
          })()}
          {snapshot && snapshot.feedbacks && snapshot.feedbacks.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <h3>Đánh giá từ người tham dự ({snapshot.feedbacks.length})</h3>
              <ul className="btc-list">
                {snapshot.feedbacks.map((fb) => (
                  <li key={fb.displayCode}>
                    <span className="badge warning">
                      <StarIcon size={12} filled /> {fb.rating}/5
                    </span>
                    <div>
                      <strong>
                        {fb.name} ({fb.displayCode})
                      </strong>
                      <span>{fb.comment || "Không có nhận xét thêm."}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ) : (
        <div className="notice info">
          <h2>Xuất dữ liệu CSV</h2>
          <p>Bạn cần quyền “Xuất dữ liệu” để xem trước và tải tệp CSV.</p>
        </div>
      )}
    </div>
  );
}
