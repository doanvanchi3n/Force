"use client";
import { useCallback } from "react";
import { type BtcSummary } from "../contracts/btc-access";
import { computeEventSummary } from "../domain/summary";
import { useWorkspace } from "./BtcEvent";
import { FailureNotice, isSummary, useBtcResource } from "./BtcSession";
import { ReportExportPanel } from "./ReportExportPanel";

function ReportSummaryContent({ eventCode, canExport }: { eventCode: string; canExport: boolean }) {
  const accept = useCallback((value: unknown): value is BtcSummary => isSummary(value), []);
  const { data, failure, busy, reload } = useBtcResource(
    `/api/btc/events/${encodeURIComponent(eventCode)}/summary`,
    accept,
  );

  const summary = data ? computeEventSummary(data) : null;

  return (
    <section aria-labelledby="btc-report-title">
      <div className="btc-report-head">
        <div>
          <p className="btc-card-label">Báo cáo sự kiện</p>
          <h2 id="btc-report-title">Đối chiếu số liệu với danh sách</h2>
        </div>
        <button
          type="button"
          className="button secondary"
          onClick={() => void reload()}
          disabled={busy}
        >
          {busy ? "Đang tải số liệu…" : "Làm mới số liệu"}
        </button>
      </div>

      {!data && !failure && (
        <p className="btc-stat-note" role="status" aria-live="polite">
          Đang đọc số liệu từ cùng một snapshot dữ liệu…
        </p>
      )}

      {failure && (
        <div className="btc-report-error">
          <FailureNotice failure={failure} />
          {failure === "unavailable" && (
            <button type="button" className="button" onClick={() => void reload()} disabled={busy}>
              Thử lại
            </button>
          )}
        </div>
      )}

      {summary && (
        <>
          <ul className="btc-stats btc-stats-5" aria-label="Số liệu tổng hợp sự kiện">
            <li className="btc-stat total">
              <span className="btc-stat-label">Tổng đăng ký</span>
              <strong>{summary.counts.total}</strong>
              <span className="btc-stat-hint">Chờ + Đã tham dự + Đã hủy</span>
            </li>
            <li className="btc-stat active">
              <span className="btc-stat-label">Còn hiệu lực</span>
              <strong>{summary.counts.active}</strong>
              <span className="btc-stat-hint">Chờ check-in + Đã tham dự</span>
            </li>
            <li className="btc-stat checked">
              <span className="btc-stat-label">Đã tham dự</span>
              <strong>{summary.counts.checked}</strong>
              <span className="btc-stat-hint">Đã ghi nhận check-in</span>
            </li>
            <li className="btc-stat cancelled">
              <span className="btc-stat-label">Đã hủy</span>
              <strong>{summary.counts.cancelled}</strong>
              <span className="btc-stat-hint">Không tính vào mẫu số tỷ lệ</span>
            </li>
            <li className="btc-stat rate">
              <span className="btc-stat-label">Tỷ lệ tham dự</span>
              <strong>{summary.attendanceRatePercent}%</strong>
              <span className="btc-stat-hint">
                {summary.hasActiveRegistrations
                  ? `${summary.counts.checked}/${summary.counts.active} hồ sơ còn hiệu lực`
                  : summary.zeroDenominatorLabel}
              </span>
            </li>
          </ul>

          <section className="btc-card" aria-labelledby="btc-report-table-title">
            <p className="btc-card-label">Bảng đối chiếu</p>
            <h3 id="btc-report-table-title">Chi tiết theo trạng thái hồ sơ</h3>
            <div className="btc-table-wrap">
              <table className="btc-table btc-report-table">
                <thead>
                  <tr>
                    <th scope="col">Nhóm trạng thái</th>
                    <th scope="col">Định nghĩa đối chiếu</th>
                    <th scope="col">Số lượng</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Chờ check-in</strong></td>
                    <td>Hồ sơ ở trạng thái <code>registered</code></td>
                    <td className="btc-code">{summary.counts.registered}</td>
                  </tr>
                  <tr>
                    <td><strong>Đã tham dự</strong></td>
                    <td>Hồ sơ ở trạng thái <code>checked</code></td>
                    <td className="btc-code">{summary.counts.checked}</td>
                  </tr>
                  <tr>
                    <td><strong>Còn hiệu lực</strong></td>
                    <td><code>registered + checked</code> (mẫu số tính tỷ lệ)</td>
                    <td className="btc-code">{summary.counts.active}</td>
                  </tr>
                  <tr>
                    <td><strong>Đã hủy</strong></td>
                    <td>Hồ sơ ở trạng thái <code>cancelled</code></td>
                    <td className="btc-code">{summary.counts.cancelled}</td>
                  </tr>
                  <tr>
                    <td><strong>Tổng cộng</strong></td>
                    <td><code>registered + checked + cancelled</code></td>
                    <td className="btc-code">{summary.counts.total}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="btc-detail-note">
              Số liệu được đọc trực tiếp từ một snapshot dữ liệu hồ sơ của sự kiện.{" "}
              {canExport
                ? "Bạn có thể xem trước và tải đúng tệp CSV ở mục Xuất báo cáo CSV bên dưới."
                : "Tài khoản hiện không có quyền Xuất dữ liệu."}
            </p>
          </section>
        </>
      )}
    </section>
  );
}

export function BtcReportView() {
  const { event } = useWorkspace();
  const canReport = event.permissions.includes("report");
  const canExport = event.permissions.includes("export");

  return (
    <div className="btc-report-stack">
      {canReport ? (
        <ReportSummaryContent eventCode={event.eventCode} canExport={canExport} />
      ) : (
        <p className="btc-stat-note" role="status">
          Số liệu báo cáo cần quyền <strong>Xem báo cáo</strong>. Không có dữ liệu nào được hiển thị.
        </p>
      )}
      <ReportExportPanel
        key={`${event.eventCode}:${canExport ? "1" : "0"}`}
        eventCode={event.eventCode}
        canExport={canExport}
        timezone={event.timezone}
      />
    </div>
  );
}
