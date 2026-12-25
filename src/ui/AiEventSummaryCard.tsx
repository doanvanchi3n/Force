"use client";
import { useState } from "react";
import type { AiEventSummaryDto } from "../contracts/ai";
import { CheckIcon, RefreshIcon, SparklesIcon } from "./Icons";

export function AiEventSummaryCard({
  eventCode,
  isCompetition = false,
}: {
  eventCode: string;
  isCompetition?: boolean;
}) {
  const [summary, setSummary] = useState<AiEventSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadSummary(refresh = false) {
    setLoading(true);
    setError("");
    try {
      const url = `/api/events/${encodeURIComponent(eventCode)}/ai-summary${refresh ? "?refresh=1" : ""}`;
      const res = await fetch(url, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError(body?.message || "Chưa tạo được bản tóm tắt AI. Vui lòng thử lại.");
        return;
      }
      setSummary(body.data as AiEventSummaryDto);
    } catch {
      setError("Không thể kết nối máy chủ để tóm tắt sự kiện.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel ai-summary-card" aria-labelledby={`ai-sum-title-${eventCode}`}>
      <div className="ai-summary-head">
        <div className="ai-summary-title-wrap">
          <span className="ai-badge-icon" aria-hidden="true">
            <SparklesIcon size={16} />
          </span>
          <div>
            <h2 id={`ai-sum-title-${eventCode}`} className="ai-summary-heading">
              Tóm tắt nhanh bằng Gemini AI
            </h2>
            <p className="ai-summary-sub">
              {isCompetition
                ? "Tổng hợp nhanh mục tiêu, điều kiện, thể lệ cuộc thi, hạn nộp và nội dung cần chuẩn bị."
                : "Cô đọng thông tin sự kiện dài thành các ý chính dễ đọc, chỉ từ dữ liệu chính thức."}
            </p>
          </div>
        </div>
        <div className="ai-summary-actions">
          {summary ? (
            <button
              type="button"
              className="button secondary sm"
              disabled={loading}
              onClick={() => void loadSummary(true)}
            >
              <RefreshIcon size={14} /> {loading ? "Đang cập nhật…" : "Làm mới"}
            </button>
          ) : (
            <button
              type="button"
              className="button primary sm"
              disabled={loading}
              onClick={() => void loadSummary(false)}
            >
              <SparklesIcon size={14} /> {loading ? "Đang tóm tắt…" : "Tóm tắt nhanh"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="notice danger" style={{ marginTop: 12 }}>
          <p style={{ margin: 0 }}>{error}</p>
        </div>
      )}

      {loading && !summary && (
        <div className="ai-summary-skeleton" aria-busy="true" aria-label="Đang tạo bản tóm tắt AI">
          <span />
          <span />
          <span className="short" />
        </div>
      )}

      {summary && (
        <div className="ai-summary-body">
          <div className="ai-summary-meta">
            <span className={`ai-provider-pill${summary.provider === "gemini" ? " is-gemini" : ""}`}>
              {summary.provider === "gemini"
                ? `Gemini AI (${summary.model})${summary.cached ? " · Đã cache" : ""}`
                : "Tổng hợp cục bộ"}
            </span>
          </div>

          <p className="ai-summary-overview">{summary.overview}</p>

          <div className="ai-summary-grid">
            {summary.goals.length > 0 && (
              <div className="ai-summary-block">
                <h3>Mục tiêu</h3>
                <ul>
                  {summary.goals.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.eligibility.length > 0 && (
              <div className="ai-summary-block">
                <h3>Điều kiện tham gia</h3>
                <ul>
                  {summary.eligibility.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.competitionHighlights.length > 0 && (
              <div className="ai-summary-block">
                <h3>Thể lệ &amp; Điểm chính</h3>
                <ul>
                  {summary.competitionHighlights.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.keyDatesAndNotes.length > 0 && (
              <div className="ai-summary-block">
                <h3>Thời hạn &amp; Lưu ý</h3>
                <ul>
                  {summary.keyDatesAndNotes.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.preparation.length > 0 && (
              <div className="ai-summary-block">
                <h3>Cần chuẩn bị</h3>
                <ul>
                  {summary.preparation.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {summary.missingInfoNote && (
            <p className="ai-summary-missing">{summary.missingInfoNote}</p>
          )}

          <p className="ai-summary-disclaimer">
            <CheckIcon size={13} /> Tổng hợp từ dữ liệu chính thức trên Force — không thay thế thông báo từ Ban tổ chức.
          </p>
        </div>
      )}
    </section>
  );
}
