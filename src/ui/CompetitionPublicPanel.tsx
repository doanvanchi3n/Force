"use client";
import { useEffect, useState } from "react";
import type {
  CompetitionPublicDto,
  CompetitionResultDto,
  SubmissionLink,
} from "../contracts/registration";
import {
  EXECUTION_MODE_LABELS,
  inspectSubmissionLink,
  PARTICIPATION_MODE_LABELS,
  PARTICIPATION_STATUS_LABELS,
  RESULT_COMPLETION_LABELS,
  RESULT_MODE_LABELS,
  SUBMISSION_LINK_KIND_LABELS,
  SUBMISSION_STATUS_LABELS,
} from "../domain/competition";
import { AwardIcon, CheckIcon, ExternalLinkIcon, FileTextIcon, PlusIcon, TrashIcon } from "./Icons";
import { PendingLink as Link } from "./PendingLink";

type LinkDraft = { label: string; url: string };

function formatResultMetric(r: CompetitionResultDto, mode: string) {
  if (mode === "time") return r.timeMetric || "—";
  if (mode === "score" || mode === "rank") return r.score !== null ? String(r.score) : "—";
  if (mode === "pass_fail") return RESULT_COMPLETION_LABELS[r.completionStatus];
  return r.awardLabel || (r.score !== null ? String(r.score) : RESULT_COMPLETION_LABELS[r.completionStatus]);
}

function competitionStatusTone(status: CompetitionResultDto["completionStatus"]) {
  if (status === "completed" || status === "advanced") return "success";
  if (status === "eliminated" || status === "disqualified" || status === "not_completed") return "danger";
  return "neutral";
}

export function CompetitionPublicPanel({ eventCode }: { eventCode: string }) {
  const [data, setData] = useState<CompetitionPublicDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRound, setActiveRound] = useState<string>("all");
  const [now] = useState(() => Date.now());

  // Submission form state
  const [subRoundId, setSubRoundId] = useState("main");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [links, setLinks] = useState<LinkDraft[]>([{ label: "", url: "" }]);
  const [accessConfirmed, setAccessConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(eventCode)}/competition`, { cache: "no-store" });
      if (!res.ok) return;
      const body = await res.json();
      const comp = (body?.data?.competition ?? null) as CompetitionPublicDto | null;
      setData(comp);
      if (comp) {
        const firstRound = comp.config.multiRound && comp.config.rounds?.length ? comp.config.rounds[0].id : "main";
        setSubRoundId((prev) => (prev === "main" ? firstRound : prev));
        if (comp.config.multiRound && comp.config.rounds?.length) {
          const roundIdsWithResults = new Set(comp.publicResults.map((r) => r.roundId));
          const latestWithData = [...comp.config.rounds].reverse().find((rd) => roundIdsWithResults.has(rd.id));
          const initialRound = latestWithData?.id ?? (roundIdsWithResults.has("final") ? "final" : comp.config.rounds[0].id);
          setActiveRound((prev) => (prev === "all" ? initialRound : prev));
        }
        const existingSub = comp.mySubmissions.find((s) => s.roundId === firstRound) ?? comp.mySubmissions[0];
        if (existingSub && !title) {
          setTitle(existingSub.title);
          setSummary(existingSub.summary);
          setLinks(existingSub.links.length ? existingSub.links.map((l) => ({ label: l.label, url: l.url })) : [{ label: "", url: "" }]);
          setAccessConfirmed(existingSub.accessConfirmed);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventCode]);

  if (loading || !data || !data.config.enabled) return null;

  const { config, myRegistration, mySubmissions, myEvaluations, publicResults, eventEnded } = data;
  const deadlinePassed = Boolean(config.submissionDeadline && Date.parse(config.submissionDeadline) < now);
  const needsAccessConfirm = links.some((l) => l.url.trim() && inspectSubmissionLink(l.url).needsAccessCheck);
  const canSubmit = Boolean(
    config.submissionEnabled &&
      !deadlinePassed &&
      myRegistration &&
      (myRegistration.registrationStatus === "registered" || myRegistration.registrationStatus === "checked"),
  );

  const roundOptions = config.multiRound && config.rounds?.length ? config.rounds : [];
  const filteredResults = roundOptions.length
    ? publicResults.filter((r) => activeRound === "all" || r.roundId === activeRound)
    : publicResults;

  async function submitEntry(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const cleanedLinks = links.map((l) => ({ label: l.label.trim(), url: l.url.trim() })).filter((l) => l.url);
      const res = await fetch(`/api/events/${encodeURIComponent(eventCode)}/competition/submission`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roundId: subRoundId,
          title: title.trim(),
          summary: summary.trim(),
          links: cleanedLinks,
          accessConfirmed,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.fieldErrors?.links || body?.fieldErrors?.accessConfirmed || body?.fieldErrors?.title || body?.message || "Chưa nộp được bài dự thi.");
      } else {
        setNotice("Đã lưu bài dự thi thành công! Bạn có thể cập nhật lại trước hạn chót.");
        await load();
      }
    } catch {
      setError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="competition" className="panel comp-public-section">
      <div className="comp-head">
        <div>
          <p className="eyebrow" style={{ marginBottom: 4 }}>Cấu trúc cuộc thi</p>
          <h2 className="icon-inline" style={{ margin: 0 }}>
            <AwardIcon size={20} /> Thông tin &amp; Thể thức cuộc thi
          </h2>
        </div>
        {config.resultsPublished && (
          <span className="badge success">
            <CheckIcon size={12} /> Đã công bố kết quả
          </span>
        )}
      </div>

      <dl className="comp-spec-grid">
        <div>
          <dt>Hình thức tham gia</dt>
          <dd>{PARTICIPATION_MODE_LABELS[config.participationMode]}</dd>
        </div>
        <div>
          <dt>Hình thức thực hiện</dt>
          <dd>{EXECUTION_MODE_LABELS[config.executionMode]}</dd>
        </div>
        <div>
          <dt>Ghi nhận kết quả</dt>
          <dd>{RESULT_MODE_LABELS[config.resultMode]}</dd>
        </div>
        {config.submissionEnabled && config.submissionDeadline && (
          <div>
            <dt>Hạn nộp sản phẩm</dt>
            <dd>{new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(config.submissionDeadline))}</dd>
          </div>
        )}
      </dl>

      {roundOptions.length > 0 && (
        <div className="comp-subblock">
          <h3>Lộ trình các vòng thi ({roundOptions.length} vòng)</h3>
          <ol className="comp-rounds-list">
            {roundOptions.map((rd) => (
              <li key={rd.id}>
                <span className="comp-round-num">{rd.order}</span>
                <div>
                  <strong>{rd.name}</strong>
                  {rd.description && <p>{rd.description}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {config.submissionBrief && (
        <div className="comp-subblock">
          <h3>Đề bài &amp; Yêu cầu</h3>
          <p className="comp-prose">{config.submissionBrief}</p>
        </div>
      )}

      {config.useJudges && config.criteria && config.criteria.length > 0 && (
        <div className="comp-subblock">
          <h3>Tiêu chí đánh giá</h3>
          <ul className="comp-criteria-list">
            {config.criteria.map((c) => (
              <li key={c.id}>
                <span>{c.name}</span>
                <strong>{c.maxScore} điểm</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {myRegistration && (
        <div className="comp-my-status">
          <strong>Hồ sơ của bạn: {myRegistration.displayCode}</strong>
          {myRegistration.teamName && <span> · Đội: <strong>{myRegistration.teamName}</strong></span>}
          <span className="badge neutral" style={{ marginLeft: 8 }}>
            {PARTICIPATION_STATUS_LABELS[myRegistration.participationStatus]}
          </span>
        </div>
      )}

      {config.submissionEnabled && (
        <div className="comp-subblock comp-submission-box">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h3 style={{ margin: 0 }}>Nộp sản phẩm dự thi</h3>
            {deadlinePassed && <span className="badge danger">Đã hết hạn nộp</span>}
          </div>

          {config.submissionInstructions && (
            <div className="notice info" style={{ margin: "10px 0" }}>
              <p style={{ margin: 0, whiteSpace: "pre-line" }}>{config.submissionInstructions}</p>
            </div>
          )}

          {mySubmissions.length > 0 && (
            <div className="comp-saved-subs">
              {mySubmissions.map((s) => (
                <article key={s.id} className="comp-saved-sub-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong>{s.title}</strong>
                    <span className={`badge ${s.status === "accepted" ? "success" : s.status === "needs_revision" ? "warning" : ""}`}>
                      {SUBMISSION_STATUS_LABELS[s.status]}
                    </span>
                  </div>
                  {s.summary && <p className="helper" style={{ margin: "4px 0 6px" }}>{s.summary}</p>}
                  <div className="comp-link-pills">
                    {(s.links as SubmissionLink[]).map((l, idx) => (
                      <a key={idx} href={l.url} target="_blank" rel="noreferrer" className="comp-link-pill">
                        <FileTextIcon size={13} /> {l.label || SUBMISSION_LINK_KIND_LABELS[l.kind]} <ExternalLinkIcon size={12} />
                      </a>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}

          {canSubmit ? (
            <form onSubmit={submitEntry} className="comp-submit-form" noValidate>
              {roundOptions.length > 1 && (
                <div className="field">
                  <label htmlFor="sub-round">Vòng nộp bài</label>
                  <select id="sub-round" value={subRoundId} onChange={(e) => setSubRoundId(e.target.value)} disabled={busy}>
                    {roundOptions.map((rd) => (
                      <option key={rd.id} value={rd.id}>{rd.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="sub-title">Tên sản phẩm / bài dự thi *</label>
                <input
                  id="sub-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  placeholder="Ví dụ: Ứng dụng hỗ trợ học nhóm VKU-Study"
                  disabled={busy}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="sub-summary">Mô tả ngắn</label>
                <textarea
                  id="sub-summary"
                  rows={2}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  maxLength={2000}
                  placeholder="Tóm tắt ý tưởng, công nghệ hoặc điểm nổi bật của sản phẩm…"
                  disabled={busy}
                />
              </div>
              <div className="field">
                <label>Liên kết sản phẩm (GitHub, Google Drive, video, tài liệu) *</label>
                <p className="helper" style={{ margin: "0 0 8px" }}>
                  Với Google Drive/Docs/Figma/Canva, hãy bật quyền <strong>“Bất kỳ ai có đường liên kết đều xem được”</strong> trước khi nộp.
                </p>
                <div style={{ display: "grid", gap: 8 }}>
                  {links.map((lk, idx) => {
                    const inspected = lk.url.trim() ? inspectSubmissionLink(lk.url) : null;
                    return (
                      <div key={idx} className="comp-link-row">
                        <input
                          placeholder="Nhãn (vd: GitHub Repo)"
                          value={lk.label}
                          onChange={(e) => setLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))}
                          disabled={busy}
                          maxLength={80}
                        />
                        <input
                          type="url"
                          placeholder="https://..."
                          value={lk.url}
                          onChange={(e) => setLinks((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))}
                          disabled={busy}
                        />
                        {links.length > 1 && (
                          <button
                            type="button"
                            className="button secondary sm"
                            aria-label="Xóa liên kết"
                            onClick={() => setLinks((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            <TrashIcon size={14} />
                          </button>
                        )}
                        {inspected && !inspected.valid && (
                          <span className="field-error" style={{ gridColumn: "1 / -1", margin: 0 }}>URL cần bắt đầu bằng http:// hoặc https://</span>
                        )}
                        {inspected?.isPrivateDriveRoot && (
                          <span className="field-error" style={{ gridColumn: "1 / -1", margin: 0 }}>
                            Đây là trang chủ Drive cá nhân. Hãy copy link chia sẻ của đúng thư mục hoặc tệp.
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {links.length < 5 && (
                    <button
                      type="button"
                      className="button secondary sm"
                      style={{ width: "fit-content" }}
                      onClick={() => setLinks((prev) => [...prev, { label: "", url: "" }])}
                    >
                      <PlusIcon size={14} /> Thêm liên kết
                    </button>
                  )}
                </div>
              </div>

              {needsAccessConfirm && (
                <label className="comp-checkbox">
                  <input
                    type="checkbox"
                    checked={accessConfirmed}
                    onChange={(e) => setAccessConfirmed(e.target.checked)}
                    disabled={busy}
                  />
                  <span>Tôi xác nhận các liên kết Google Drive / Docs / Figma / Canva đã được mở quyền xem công khai cho Ban tổ chức và Giám khảo.</span>
                </label>
              )}

              {error && <p className="notice danger" role="alert" style={{ margin: "8px 0" }}>{error}</p>}
              {notice && <p className="notice success" role="status" style={{ margin: "8px 0" }}>{notice}</p>}

              <button type="submit" className="button primary sm" disabled={busy}>
                {busy ? "Đang lưu…" : mySubmissions.length ? "Cập nhật bài dự thi" : "Nộp bài dự thi"}
              </button>
            </form>
          ) : !myRegistration ? (
            <p className="helper" style={{ margin: "8px 0 0" }}>
              Hãy <Link href="/login">đăng nhập</Link> hoặc đăng ký tham gia cuộc thi để nộp sản phẩm dự thi.
            </p>
          ) : deadlinePassed ? (
            <p className="helper" style={{ margin: "8px 0 0" }}>Đã hết thời hạn nộp hoặc chỉnh sửa bài dự thi.</p>
          ) : (
            <p className="helper" style={{ margin: "8px 0 0" }}>Chỉ thí sinh/đội đã đăng ký chính thức mới có thể nộp bài.</p>
          )}
        </div>
      )}

      <div className="comp-subblock">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h3 className="icon-inline" style={{ margin: 0 }}>
            <AwardIcon size={17} /> Kết quả cuộc thi
          </h3>
          {config.resultsPublished && roundOptions.length > 1 && (
            <div className="club-filter-chips" role="group" aria-label="Chọn vòng thi">
              {roundOptions.map((rd) => (
                <button key={rd.id} type="button" aria-pressed={activeRound === rd.id} onClick={() => setActiveRound(rd.id)}>
                  {rd.name}
                </button>
              ))}
              <button type="button" aria-pressed={activeRound === "final"} onClick={() => setActiveRound("final")}>
                Chung cuộc
              </button>
            </div>
          )}
        </div>

        {!config.resultsPublished ? (
          <p className="helper" style={{ margin: "8px 0 0" }}>
            {eventEnded
              ? "Ban tổ chức đang tổng hợp và xác nhận kết quả trước khi công bố."
              : "Kết quả sẽ được hiển thị tại đây sau khi Ban tổ chức xác nhận công bố."}
          </p>
        ) : filteredResults.length === 0 ? (
          <p className="helper" style={{ margin: "8px 0 0" }}>Chưa có bản ghi kết quả cho vòng thi này.</p>
        ) : (
          <div className="btc-table-wrap comp-table-wrap" style={{ marginTop: 12, boxShadow: "none" }}>
            <table className="btc-table">
              <thead>
                <tr>
                  {(config.resultMode === "rank" || config.resultMode === "score" || config.resultMode === "time") && <th>Hạng</th>}
                  <th>Thí sinh / Đội thi</th>
                  <th>
                    {config.resultMode === "time"
                      ? "Thời gian"
                      : config.resultMode === "score" || config.resultMode === "rank"
                        ? "Điểm"
                        : "Kết quả"}
                  </th>
                  <th>Trạng thái</th>
                  <th>Giải thưởng / Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {filteredResults.map((r) => (
                  <tr key={r.id}>
                    {(config.resultMode === "rank" || config.resultMode === "score" || config.resultMode === "time") && (
                      <td><strong>{r.rank ?? "—"}</strong></td>
                    )}
                    <td>
                      <strong>{r.teamName || r.participantName}</strong>
                      {r.teamName && <div className="helper" style={{ margin: 0 }}>{r.participantName}</div>}
                    </td>
                    <td><strong>{formatResultMetric(r, config.resultMode)}</strong></td>
                    <td>
                      <span className={`badge ${competitionStatusTone(r.completionStatus)}`}>
                        {RESULT_COMPLETION_LABELS[r.completionStatus]}
                      </span>
                    </td>
                    <td>
                      {r.awardLabel && <span className="badge warning" style={{ marginRight: 6 }}>{r.awardLabel}</span>}
                      {r.remark && <span className="helper" style={{ margin: 0 }}>{r.remark}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {config.resultsPublished && myEvaluations.length > 0 && (
          <div style={{ marginTop: 14, display: "grid", gap: 8 }}>
            <strong style={{ fontSize: ".875rem" }}>Nhận xét của Ban giám khảo dành cho bạn:</strong>
            {myEvaluations.map((ev) => (
              <div key={ev.id} className="comp-eval-note">
                <strong>{ev.judgeName}</strong>
                {ev.score !== null && <span className="badge" style={{ marginLeft: 8 }}>{ev.score} điểm</span>}
                {ev.comment && <p style={{ margin: "4px 0 0", fontSize: ".9rem" }}>{ev.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
