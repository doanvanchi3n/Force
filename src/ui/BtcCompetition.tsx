"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CompetitionParticipantRow,
  CompetitionWorkspaceDto,
  ResultCompletionStatus,
  SubmissionLink,
  SubmissionStatus,
} from "../contracts/registration";
import {
  EXECUTION_MODE_LABELS,
  PARTICIPATION_MODE_LABELS,
  PARTICIPATION_STATUS_LABELS,
  RESULT_COMPLETION_LABELS,
  RESULT_MODE_LABELS,
  SUBMISSION_LINK_KIND_LABELS,
  SUBMISSION_STATUS_LABELS,
  VALID_COMPLETION_STATUSES,
  VALID_SUBMISSION_STATUSES,
} from "../domain/competition";
import { useWorkspace } from "./BtcEvent";
import { Checking, FailureNotice, useBtcResource } from "./BtcSession";
import { AwardIcon, CheckIcon, ExternalLinkIcon, InboxIcon, XIcon } from "./Icons";
import { ConfirmDialog, EmptyState, SearchInput } from "./UiPrimitives";

const REG_STATUS_LABELS: Record<string, string> = {
  pending_approval: "Chờ duyệt",
  registered: "Đã đăng ký",
  waitlisted: "Hàng chờ",
  checked: "Đã check-in",
  cancelled: "Đã hủy",
  rejected: "Từ chối",
};

function isCompetitionWorkspace(v: unknown): v is CompetitionWorkspaceDto {
  return !!v && typeof v === "object" && "config" in v && "participants" in v;
}

export function BtcCompetitionView() {
  const { event, reloadWorkspace } = useWorkspace();
  const [selectedRound, setSelectedRound] = useState<string>("");
  const accept = useCallback((v: unknown): v is CompetitionWorkspaceDto => isCompetitionWorkspace(v), []);
  const roundQuery = selectedRound ? `?round=${encodeURIComponent(selectedRound)}` : "";
  const { data, failure, reload } = useBtcResource(
    `/api/btc/events/${encodeURIComponent(event.eventCode)}/competition${roundQuery}`,
    accept,
    { keepOnError: true },
  );

  const [q, setQ] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);

  // Judge dialog
  const [judgeTarget, setJudgeTarget] = useState<CompetitionParticipantRow | null>(null);
  const [judgeScore, setJudgeScore] = useState("");
  const [judgeCriteria, setJudgeCriteria] = useState<Record<string, string>>({});
  const [judgeComment, setJudgeComment] = useState("");
  const [subStatus, setSubStatus] = useState<SubmissionStatus>("under_review");
  const judgeDialogRef = useRef<HTMLDialogElement>(null);

  // Result dialog
  const [resultTarget, setResultTarget] = useState<CompetitionParticipantRow | null>(null);
  const [resScore, setResScore] = useState("");
  const [resTime, setResTime] = useState("");
  const [resRank, setResRank] = useState("");
  const [resAward, setResAward] = useState("");
  const [resStatus, setResStatus] = useState<ResultCompletionStatus>("completed");
  const [resRemark, setResRemark] = useState("");
  const resultDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = judgeDialogRef.current;
    if (!d) return;
    if (judgeTarget && !d.open) d.showModal();
    if (!judgeTarget && d.open) d.close();
  }, [judgeTarget]);

  useEffect(() => {
    const d = resultDialogRef.current;
    if (!d) return;
    if (resultTarget && !d.open) d.showModal();
    if (!resultTarget && d.open) d.close();
  }, [resultTarget]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.participants.filter(
      (p) =>
        !needle ||
        `${p.displayCode} ${p.name} ${p.email} ${p.teamName ?? ""} ${p.submission?.title ?? ""}`
          .toLowerCase()
          .includes(needle),
    );
  }, [data, q]);

  if (failure) return <FailureNotice failure={failure} />;
  if (!data) return <Checking leaving={false} text="Đang tải dữ liệu cuộc thi…" />;

  const { config, stats, permissions, currentPrincipalId } = data;
  const activeRoundId = data.activeRoundId;
  const roundOptions = config.multiRound && config.rounds?.length ? config.rounds : [];

  function openJudge(row: CompetitionParticipantRow) {
    const mine = row.evaluations.find((e) => e.judgePrincipalId === currentPrincipalId);
    setJudgeScore(mine?.score !== null && mine?.score !== undefined ? String(mine.score) : "");
    const mapped: Record<string, string> = {};
    if (mine?.criteriaScores) {
      for (const [k, v] of Object.entries(mine.criteriaScores)) mapped[k] = String(v);
    }
    setJudgeCriteria(mapped);
    setJudgeComment(mine?.comment ?? "");
    setSubStatus(row.submission?.status ?? "under_review");
    setError("");
    setJudgeTarget(row);
  }

  function openResult(row: CompetitionParticipantRow) {
    setResScore(row.result?.score !== null && row.result?.score !== undefined ? String(row.result.score) : (row.avgJudgeScore !== null ? String(row.avgJudgeScore) : ""));
    setResTime(row.result?.timeMetric ?? "");
    setResRank(row.result?.rank !== null && row.result?.rank !== undefined ? String(row.result.rank) : "");
    setResAward(row.result?.awardLabel ?? "");
    setResStatus(row.result?.completionStatus ?? "completed");
    setResRemark(row.result?.remark ?? "");
    setError("");
    setResultTarget(row);
  }

  async function saveEvaluation(e: React.FormEvent) {
    e.preventDefault();
    if (!judgeTarget || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const criteriaScores: Record<string, number> = {};
      for (const [k, v] of Object.entries(judgeCriteria)) {
        if (v.trim() !== "") criteriaScores[k] = Number(v);
      }
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/competition/evaluations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: judgeTarget.registrationId,
          roundId: activeRoundId,
          score: judgeScore.trim() === "" ? null : Number(judgeScore),
          criteriaScores,
          comment: judgeComment,
          status: "scored",
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Chưa lưu được điểm đánh giá.");
        return;
      }
      if (judgeTarget.submission && subStatus !== judgeTarget.submission.status) {
        await fetch(
          `/api/btc/events/${encodeURIComponent(event.eventCode)}/competition/submissions/${encodeURIComponent(judgeTarget.submission.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: subStatus }),
          },
        );
      }
      setNotice(`Đã lưu đánh giá cho ${judgeTarget.teamName || judgeTarget.name}.`);
      setJudgeTarget(null);
      await reload();
    } catch {
      setError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function saveResult(e: React.FormEvent) {
    e.preventDefault();
    if (!resultTarget || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/competition/results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationId: resultTarget.registrationId,
          roundId: config.multiRound ? activeRoundId : "final",
          score: resScore.trim() === "" ? null : Number(resScore),
          timeMetric: resTime.trim(),
          rank: resRank.trim() === "" ? null : Number(resRank),
          awardLabel: resAward.trim(),
          completionStatus: resStatus,
          remark: resRemark.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.message || "Chưa lưu được kết quả.");
        return;
      }
      setNotice(`Đã cập nhật kết quả cho ${resultTarget.teamName || resultTarget.name}.`);
      setResultTarget(null);
      await reload();
    } catch {
      setError("Mất kết nối máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  async function aggregateScores() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/competition/results`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "aggregate_from_judges", roundId: activeRoundId }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Chưa tổng hợp được điểm từ Giám khảo.");
      else {
        setNotice(`Đã tổng hợp điểm trung bình cho ${body?.data?.updatedCount ?? 0} thí sinh/đội (ở trạng thái nháp, chưa công bố).`);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish() {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const next = !config.resultsPublished;
      const res = await fetch(`/api/btc/events/${encodeURIComponent(event.eventCode)}/competition`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resultsPublished: next }),
      });
      const body = await res.json();
      if (!res.ok) setError(body?.message || "Chưa cập nhật được trạng thái công bố.");
      else {
        setNotice(next ? "Đã công bố kết quả ra trang công khai." : "Đã thu hồi công bố kết quả.");
        setPublishConfirmOpen(false);
        await reload();
        await reloadWorkspace();
      }
    } finally {
      setBusy(false);
    }
  }

  if (!config.enabled) {
    return (
      <section className="btc-card">
        <EmptyState
          icon={<AwardIcon size={24} />}
          title="Chưa bật cấu hình Cuộc thi"
          description="Mở mục Chỉnh sửa sự kiện để bật chế độ Cuộc thi và chọn hình thức tham gia, thực hiện, chấm điểm phù hợp."
        />
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <section className="btc-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 className="icon-inline" style={{ margin: 0 }}>
              <AwardIcon size={19} /> Vận hành Cuộc thi
            </h2>
            <p className="helper" style={{ margin: "6px 0 0" }}>
              {PARTICIPATION_MODE_LABELS[config.participationMode]} · {EXECUTION_MODE_LABELS[config.executionMode]} · Kết quả: {RESULT_MODE_LABELS[config.resultMode]}
              {config.submissionEnabled ? " · Có nộp sản phẩm" : " · Không yêu cầu nộp sản phẩm"}
              {config.useJudges ? " · Có Giám khảo" : ""}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span className={`badge ${config.resultsPublished ? "success" : "warning"}`}>
              {config.resultsPublished ? "Đã công bố kết quả" : "Chưa công bố"}
            </span>
            {permissions.canEdit && config.useJudges && (
              <button type="button" className="button secondary sm" disabled={busy} onClick={() => void aggregateScores()}>
                Tổng hợp điểm GK
              </button>
            )}
            {permissions.canEdit && (
              <button
                type="button"
                className={`button sm ${config.resultsPublished ? "secondary" : "primary"}`}
                disabled={busy}
                onClick={() => setPublishConfirmOpen(true)}
              >
                {config.resultsPublished ? "Thu hồi công bố" : "Công bố kết quả"}
              </button>
            )}
          </div>
        </div>

        <ul className="club-metrics-strip" style={{ marginTop: 14, gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
          <li><span>Đăng ký</span><strong>{stats.totalRegistered}</strong></li>
          <li><span>Đã check-in</span><strong>{stats.checkedIn}</strong></li>
          {config.submissionEnabled && <li><span>Đã nộp bài</span><strong>{stats.submitted}</strong></li>}
          {config.useJudges && <li><span>Đã chấm</span><strong>{stats.evaluated}</strong></li>}
          <li><span>Đã ghi kết quả</span><strong>{stats.resultsRecorded}</strong></li>
        </ul>

        {!permissions.canEdit && permissions.canJudge && (
          <p className="notice info" style={{ marginTop: 12 }}>
            Bạn đang truy cập với quyền <strong>Giám khảo</strong>: xem bài dự thi, chấm điểm và nhận xét. Việc tổng hợp và công bố kết quả do Ban tổ chức xác nhận.
          </p>
        )}
      </section>

      {notice && <p className="notice success" role="status">{notice}</p>}
      {error && <p className="notice danger" role="alert">{error}</p>}

      <section className="btc-card">
        <div className="club-filter-bar" style={{ marginBottom: 14 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Tìm mã vé, thí sinh, tên đội hoặc bài dự thi…" ariaLabel="Tìm thí sinh" />
          {roundOptions.length > 0 && (
            <div className="club-filter-chips" role="group" aria-label="Chọn vòng thi">
              {roundOptions.map((rd) => (
                <button
                  key={rd.id}
                  type="button"
                  aria-pressed={activeRoundId === rd.id}
                  onClick={() => setSelectedRound(rd.id)}
                >
                  {rd.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<InboxIcon size={22} />}
            title="Chưa có thí sinh hoặc đội thi phù hợp"
            description="Danh sách tự động đồng bộ từ hồ sơ đăng ký của sự kiện."
          />
        ) : (
          <div className="btc-table-wrap comp-table-wrap" style={{ boxShadow: "none" }}>
            <table className="btc-table">
              <thead>
                <tr>
                  <th>Thí sinh / Đội thi</th>
                  <th>Đăng ký</th>
                  <th>Tham dự</th>
                  {config.submissionEnabled && <th>Bài nộp</th>}
                  {config.useJudges && <th>Đánh giá GK</th>}
                  <th>Kết quả</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const myEval = row.evaluations.find((e) => e.judgePrincipalId === currentPrincipalId);
                  return (
                    <tr key={row.registrationId}>
                      <td>
                        <strong>{row.teamName || row.name}</strong>
                        <div className="helper" style={{ margin: 0 }}>
                          {row.displayCode}{row.teamName ? ` · ${row.name}` : ""}
                        </div>
                        {row.teamMembers.length > 0 && (
                          <div className="helper" style={{ margin: 0 }}>{row.teamMembers.length + 1} thành viên</div>
                        )}
                      </td>
                      <td>
                        <span className={`badge ${row.registrationStatus === "checked" || row.registrationStatus === "registered" ? "success" : "neutral"}`}>
                          {REG_STATUS_LABELS[row.registrationStatus] ?? row.registrationStatus}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${row.participationStatus !== "not_attended" ? "success" : "neutral"}`}>
                          {PARTICIPATION_STATUS_LABELS[row.participationStatus]}
                        </span>
                      </td>
                      {config.submissionEnabled && (
                        <td>
                          {row.submission ? (
                            <div style={{ display: "grid", gap: 4 }}>
                              <strong style={{ fontSize: ".84rem" }}>{row.submission.title}</strong>
                              <span className={`badge ${row.submission.status === "accepted" ? "success" : row.submission.status === "needs_revision" ? "warning" : ""}`} style={{ width: "fit-content" }}>
                                {SUBMISSION_STATUS_LABELS[row.submission.status]}
                              </span>
                              <div className="comp-link-pills">
                                {(row.submission.links as SubmissionLink[]).slice(0, 3).map((l, idx) => (
                                  <a key={idx} href={l.url} target="_blank" rel="noreferrer" className="comp-link-pill">
                                    {l.label || SUBMISSION_LINK_KIND_LABELS[l.kind]} <ExternalLinkIcon size={11} />
                                  </a>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <span className="helper" style={{ margin: 0 }}>Chưa nộp</span>
                          )}
                        </td>
                      )}
                      {config.useJudges && (
                        <td>
                          {row.avgJudgeScore !== null ? (
                            <div>
                              <strong>{row.avgJudgeScore}</strong>
                              <div className="helper" style={{ margin: 0 }}>{row.evaluations.length} lượt chấm</div>
                            </div>
                          ) : myEval ? (
                            <span className="badge">Đã lưu nháp</span>
                          ) : (
                            <span className="helper" style={{ margin: 0 }}>Chưa chấm</span>
                          )}
                        </td>
                      )}
                      <td>
                        {row.result ? (
                          <div style={{ display: "grid", gap: 2 }}>
                            <strong>
                              {config.resultMode === "time"
                                ? row.result.timeMetric || "—"
                                : row.result.score !== null
                                  ? `${row.result.score} đ`
                                  : row.result.awardLabel || "—"}
                              {row.result.rank ? ` (#${row.result.rank})` : ""}
                            </strong>
                            <span className="helper" style={{ margin: 0 }}>
                              {RESULT_COMPLETION_LABELS[row.result.completionStatus]}
                            </span>
                          </div>
                        ) : (
                          <span className="helper" style={{ margin: 0 }}>Chưa cập nhật</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {permissions.canJudge && config.useJudges && (
                            <button type="button" className="button secondary sm" onClick={() => openJudge(row)}>
                              {myEval ? "Sửa điểm" : "Chấm điểm"}
                            </button>
                          )}
                          {permissions.canEdit && (
                            <button type="button" className="button primary sm" onClick={() => openResult(row)}>
                              Kết quả
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <dialog ref={judgeDialogRef} className="btc-dialog" onClose={() => setJudgeTarget(null)}>
        {judgeTarget && (
          <form onSubmit={saveEvaluation} className="comp-dialog-form">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h2 style={{ margin: 0 }}>Chấm điểm: {judgeTarget.teamName || judgeTarget.name}</h2>
              <button type="button" className="btc-icon-btn" onClick={() => setJudgeTarget(null)} aria-label="Đóng">
                <XIcon size={18} />
              </button>
            </div>

            {judgeTarget.submission && (
              <div className="notice info" style={{ margin: "12px 0" }}>
                <strong>{judgeTarget.submission.title}</strong>
                {judgeTarget.submission.summary && <p style={{ margin: "4px 0" }}>{judgeTarget.submission.summary}</p>}
                <div className="comp-link-pills" style={{ marginTop: 6 }}>
                  {(judgeTarget.submission.links as SubmissionLink[]).map((l, idx) => (
                    <a key={idx} href={l.url} target="_blank" rel="noreferrer" className="comp-link-pill">
                      {l.label || SUBMISSION_LINK_KIND_LABELS[l.kind]} <ExternalLinkIcon size={11} />
                    </a>
                  ))}
                </div>
                <div className="field" style={{ marginTop: 10, marginBottom: 0 }}>
                  <label htmlFor="judge-sub-status">Trạng thái bài nộp</label>
                  <select id="judge-sub-status" value={subStatus} onChange={(e) => setSubStatus(e.target.value as SubmissionStatus)}>
                    {VALID_SUBMISSION_STATUSES.map((st) => (
                      <option key={st} value={st}>{SUBMISSION_STATUS_LABELS[st]}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {config.criteria && config.criteria.length > 0 ? (
              <div style={{ display: "grid", gap: 8 }}>
                {config.criteria.map((c) => (
                  <div key={c.id} className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor={`crit-${c.id}`}>{c.name} (0–{c.maxScore} điểm)</label>
                    <input
                      id={`crit-${c.id}`}
                      type="number"
                      step="0.5"
                      min={0}
                      max={c.maxScore}
                      value={judgeCriteria[c.id] ?? ""}
                      onChange={(e) => setJudgeCriteria((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="field">
                <label htmlFor="judge-score">Điểm tổng (0–1000)</label>
                <input
                  id="judge-score"
                  type="number"
                  step="0.25"
                  min={0}
                  max={1000}
                  value={judgeScore}
                  onChange={(e) => setJudgeScore(e.target.value)}
                />
              </div>
            )}

            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="judge-comment">Nhận xét của Giám khảo</label>
              <textarea id="judge-comment" rows={3} value={judgeComment} onChange={(e) => setJudgeComment(e.target.value)} />
            </div>

            {error && <p className="field-error">{error}</p>}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" className="button secondary sm" onClick={() => setJudgeTarget(null)}>Hủy</button>
              <button type="submit" className="button primary sm" disabled={busy}>
                <CheckIcon size={14} /> {busy ? "Đang lưu…" : "Lưu đánh giá"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <dialog ref={resultDialogRef} className="btc-dialog" onClose={() => setResultTarget(null)}>
        {resultTarget && (
          <form onSubmit={saveResult} className="comp-dialog-form">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h2 style={{ margin: 0 }}>Cập nhật kết quả: {resultTarget.teamName || resultTarget.name}</h2>
              <button type="button" className="btc-icon-btn" onClick={() => setResultTarget(null)} aria-label="Đóng">
                <XIcon size={18} />
              </button>
            </div>

            <div className="btc-form-row" style={{ marginTop: 12 }}>
              {(config.resultMode === "score" || config.resultMode === "rank" || config.resultMode === "manual") && (
                <div className="field">
                  <label htmlFor="res-score">Điểm số</label>
                  <input id="res-score" type="number" step="0.01" min={0} value={resScore} onChange={(e) => setResScore(e.target.value)} />
                </div>
              )}
              {config.resultMode === "time" && (
                <div className="field">
                  <label htmlFor="res-time">Thời gian hoàn thành</label>
                  <input id="res-time" placeholder="VD: 24:18" value={resTime} onChange={(e) => setResTime(e.target.value)} />
                </div>
              )}
              {(config.resultMode === "rank" || config.resultMode === "score" || config.resultMode === "time") && (
                <div className="field">
                  <label htmlFor="res-rank">Thứ hạng (tùy chọn)</label>
                  <input id="res-rank" type="number" min={1} value={resRank} onChange={(e) => setResRank(e.target.value)} />
                </div>
              )}
            </div>

            <div className="btc-form-row">
              <div className="field">
                <label htmlFor="res-status">Trạng thái kết quả</label>
                <select id="res-status" value={resStatus} onChange={(e) => setResStatus(e.target.value as ResultCompletionStatus)}>
                  {VALID_COMPLETION_STATUSES.map((st) => (
                    <option key={st} value={st}>{RESULT_COMPLETION_LABELS[st]}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="res-award">Giải thưởng / Danh hiệu</label>
                <input id="res-award" placeholder="VD: Giải Nhất, Hoàn thành cự ly" value={resAward} onChange={(e) => setResAward(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="res-remark">Ghi chú kết quả</label>
              <textarea id="res-remark" rows={2} value={resRemark} onChange={(e) => setResRemark(e.target.value)} />
            </div>

            {error && <p className="field-error">{error}</p>}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" className="button secondary sm" onClick={() => setResultTarget(null)}>Hủy</button>
              <button type="submit" className="button primary sm" disabled={busy}>
                <CheckIcon size={14} /> {busy ? "Đang lưu…" : "Lưu kết quả"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      <ConfirmDialog
        open={publishConfirmOpen}
        title={config.resultsPublished ? "Thu hồi công bố kết quả?" : "Xác nhận công bố kết quả?"}
        description={
          config.resultsPublished
            ? "Bảng kết quả sẽ tạm ẩn khỏi trang sự kiện công khai cho tới khi bạn công bố lại."
            : `Hệ thống sẽ hiển thị công khai ${stats.resultsRecorded} kết quả đã ghi nhận trên trang chi tiết sự kiện.`
        }
        confirmLabel={config.resultsPublished ? "Thu hồi" : "Công bố ngay"}
        busy={busy}
        onCancel={() => setPublishConfirmOpen(false)}
        onConfirm={() => void togglePublish()}
      />
    </div>
  );
}
