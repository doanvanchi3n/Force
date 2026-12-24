import type pg from "pg";
import type {
  CompetitionConfig,
  CompetitionEvaluationDto,
  CompetitionParticipantRow,
  CompetitionPublicDto,
  CompetitionResultDto,
  CompetitionSubmissionDto,
  CompetitionWorkspaceDto,
  EvaluationStatus,
  ResultCompletionStatus,
  SubmissionLink,
  SubmissionStatus,
} from "../contracts/registration";
import {
  computeJudgeAverage,
  deriveParticipationStatus,
  type ParsedEvaluationInput,
  type ParsedResultInput,
  type ParsedSubmissionInput,
  sanitizeCompetitionConfig,
} from "../domain/competition";
import { AppError } from "../domain/registration";
import { pool } from "./postgres";

type ViewerIdentity = {
  userId: string | null;
  email: string | null;
  ownerTokenHash: string | null;
};

function mapSubmission(r: Record<string, unknown>, eventCode: string): CompetitionSubmissionDto {
  return {
    id: String(r.id),
    eventCode,
    registrationId: String(r.registration_id),
    roundId: String(r.round_id),
    title: String(r.title),
    summary: String(r.summary ?? ""),
    links: Array.isArray(r.links) ? (r.links as SubmissionLink[]) : [],
    accessConfirmed: Boolean(r.access_confirmed),
    status: r.status as SubmissionStatus,
    submittedAt: (r.submitted_at as Date).toISOString(),
    updatedAt: (r.updated_at as Date).toISOString(),
  };
}

function mapEvaluation(r: Record<string, unknown>): CompetitionEvaluationDto {
  return {
    id: String(r.id),
    registrationId: String(r.registration_id),
    submissionId: r.submission_id === null || r.submission_id === undefined ? null : String(r.submission_id),
    roundId: String(r.round_id),
    judgePrincipalId: String(r.judge_principal_id),
    judgeName: String(r.judge_name ?? "Giám khảo"),
    score: r.score === null || r.score === undefined ? null : Number(r.score),
    criteriaScores:
      r.criteria_scores && typeof r.criteria_scores === "object" && !Array.isArray(r.criteria_scores)
        ? (r.criteria_scores as Record<string, number>)
        : {},
    comment: String(r.comment ?? ""),
    status: r.status as EvaluationStatus,
    updatedAt: (r.updated_at as Date).toISOString(),
  };
}

function mapResult(r: Record<string, unknown>): CompetitionResultDto {
  return {
    id: String(r.id),
    registrationId: String(r.registration_id),
    displayCode: String(r.display_code ?? `FORCE-${String(r.registration_id).padStart(3, "0")}`),
    participantName: String(r.participant_name ?? ""),
    teamName: r.team_name ? String(r.team_name) : null,
    roundId: String(r.round_id),
    score: r.score === null || r.score === undefined ? null : Number(r.score),
    timeMetric: String(r.time_metric ?? ""),
    rank: r.rank === null || r.rank === undefined ? null : Number(r.rank),
    awardLabel: String(r.award_label ?? ""),
    completionStatus: r.completion_status as ResultCompletionStatus,
    remark: String(r.remark ?? ""),
    updatedAt: (r.updated_at as Date).toISOString(),
  };
}

export class PostgresCompetitionStore {
  constructor(private db: pg.Pool = pool) {}

  private async getEventRow(eventCode: string) {
    const { rows: [ev] } = await this.db.query(
      `SELECT id, public_code, name, ends_at, policy_title, policy_content, competition_config
       FROM events WHERE public_code = $1`,
      [eventCode],
    );
    if (!ev) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
    return ev;
  }

  private async findViewerRegistration(eventId: string, viewer: ViewerIdentity) {
    if (viewer.userId || viewer.email) {
      const { rows: [reg] } = await this.db.query(
        `SELECT id, display_code, name, team_name, team_members, status, checked_at, checked_out_at
         FROM registrations
         WHERE event_id = $1 AND (
           ($2::bigint IS NOT NULL AND user_id = $2::bigint)
           OR ($3::text IS NOT NULL AND normalized_email = $3::text)
         )
         ORDER BY id DESC LIMIT 1`,
        [eventId, viewer.userId, viewer.email ? viewer.email.trim().toLowerCase() : null],
      );
      if (reg) return reg;
    }
    if (viewer.ownerTokenHash) {
      const { rows: [reg] } = await this.db.query(
        `SELECT r.id, r.display_code, r.name, r.team_name, r.team_members, r.status, r.checked_at, r.checked_out_at
         FROM owner_sessions os
         JOIN registrations r ON r.id = os.registration_id
         WHERE os.token_hash = $1 AND os.revoked_at IS NULL AND os.expires_at > clock_timestamp() AND r.event_id = $2
         ORDER BY r.id DESC LIMIT 1`,
        [viewer.ownerTokenHash, eventId],
      );
      if (reg) return reg;
    }
    return null;
  }

  async getEventConfig(eventCode: string): Promise<CompetitionConfig> {
    const ev = await this.getEventRow(eventCode);
    const config = sanitizeCompetitionConfig(ev.competition_config);
    if (!config) {
      return {
        enabled: false,
        participationMode: "individual",
        executionMode: "onsite",
        resultMode: "manual",
        submissionEnabled: false,
        submissionDeadline: null,
        submissionBrief: "",
        submissionInstructions: "",
        useJudges: false,
        criteria: [],
        multiRound: false,
        rounds: [],
        resultsPublished: false,
        resultsPublishedAt: null,
      };
    }
    return config;
  }

  async getPublicOverview(eventCode: string, viewer: ViewerIdentity): Promise<CompetitionPublicDto | null> {
    const ev = await this.getEventRow(eventCode);
    const config = sanitizeCompetitionConfig(ev.competition_config);
    if (!config?.enabled) return null;

    const eventEnded = (ev.ends_at as Date).getTime() < Date.now();

    let publicResults: CompetitionResultDto[] = [];
    if (config.resultsPublished) {
      const { rows } = await this.db.query(
        `SELECT cr.*, r.display_code, r.name AS participant_name, r.team_name
         FROM competition_results cr
         JOIN registrations r ON r.id = cr.registration_id
         WHERE cr.event_id = $1 AND r.status NOT IN ('cancelled', 'rejected')
         ORDER BY cr.round_id ASC, cr.rank ASC NULLS LAST, cr.score DESC NULLS LAST, r.id ASC`,
        [ev.id],
      );
      publicResults = rows.map(mapResult);
    }

    const myReg = await this.findViewerRegistration(String(ev.id), viewer);
    let mySubmissions: CompetitionSubmissionDto[] = [];
    let myResults: CompetitionResultDto[] = [];
    let myEvaluations: CompetitionEvaluationDto[] = [];

    if (myReg) {
      const { rows: subRows } = await this.db.query(
        `SELECT * FROM competition_submissions WHERE event_id = $1 AND registration_id = $2 ORDER BY submitted_at DESC`,
        [ev.id, myReg.id],
      );
      mySubmissions = subRows.map((r) => mapSubmission(r, eventCode));

      if (config.resultsPublished) {
        const { rows: resRows } = await this.db.query(
          `SELECT cr.*, r.display_code, r.name AS participant_name, r.team_name
           FROM competition_results cr
           JOIN registrations r ON r.id = cr.registration_id
           WHERE cr.event_id = $1 AND cr.registration_id = $2
           ORDER BY cr.round_id ASC`,
          [ev.id, myReg.id],
        );
        myResults = resRows.map(mapResult);

        const { rows: evalRows } = await this.db.query(
          `SELECT ce.*, p.display_name AS judge_name
           FROM competition_evaluations ce
           JOIN btc_principals p ON p.id = ce.judge_principal_id
           WHERE ce.event_id = $1 AND ce.registration_id = $2 AND ce.status = 'scored'
           ORDER BY ce.updated_at DESC`,
          [ev.id, myReg.id],
        );
        myEvaluations = evalRows.map(mapEvaluation);
      }
    }

    return {
      eventCode: String(ev.public_code),
      eventName: String(ev.name),
      eventEnded,
      config,
      publicResults,
      myRegistration: myReg
        ? {
            registrationId: String(myReg.id),
            displayCode: String(myReg.display_code),
            name: String(myReg.name),
            teamName: myReg.team_name ? String(myReg.team_name) : null,
            teamMembers: Array.isArray(myReg.team_members) ? (myReg.team_members as string[]) : [],
            registrationStatus: String(myReg.status),
            participationStatus: deriveParticipationStatus({
              status: String(myReg.status),
              checkedAt: myReg.checked_at as Date | null,
              checkedOutAt: myReg.checked_out_at as Date | null,
            }),
          }
        : null,
      mySubmissions,
      myResults,
      myEvaluations,
    };
  }

  async upsertParticipantSubmission(
    eventCode: string,
    viewer: ViewerIdentity,
    input: ParsedSubmissionInput,
  ): Promise<CompetitionSubmissionDto> {
    const ev = await this.getEventRow(eventCode);
    const myReg = await this.findViewerRegistration(String(ev.id), viewer);
    if (!myReg) {
      throw new AppError("NOT_AUTHENTICATED", 401, "Đăng nhập hoặc mở hồ sơ đăng ký hợp lệ để nộp bài dự thi.");
    }
    if (myReg.status !== "registered" && myReg.status !== "checked") {
      throw new AppError("FORBIDDEN", 403, "Chỉ thí sinh/đội đã đăng ký chính thức mới có thể nộp sản phẩm dự thi.");
    }

    const { rows: [saved] } = await this.db.query(
      `INSERT INTO competition_submissions(
         event_id, registration_id, round_id, title, summary, links, access_confirmed, status, submitted_by
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, 'submitted', $8)
       ON CONFLICT (event_id, registration_id, round_id) DO UPDATE SET
         title = EXCLUDED.title,
         summary = EXCLUDED.summary,
         links = EXCLUDED.links,
         access_confirmed = EXCLUDED.access_confirmed,
         status = CASE
           WHEN competition_submissions.status = 'needs_revision' THEN 'submitted'
           ELSE competition_submissions.status
         END,
         updated_at = now()
       RETURNING *`,
      [
        ev.id,
        myReg.id,
        input.roundId,
        input.title,
        input.summary,
        JSON.stringify(input.links),
        input.accessConfirmed,
        viewer.userId,
      ],
    );
    return mapSubmission(saved, eventCode);
  }

  async getBtcWorkspace(
    eventCode: string,
    principalId: string,
    perms: { canEdit: boolean; canJudge: boolean },
    requestedRoundId?: string | null,
  ): Promise<CompetitionWorkspaceDto> {
    const ev = await this.getEventRow(eventCode);
    const config = sanitizeCompetitionConfig(ev.competition_config) ?? {
      enabled: false,
      participationMode: "individual",
      executionMode: "onsite",
      resultMode: "manual",
      submissionEnabled: false,
      submissionDeadline: null,
      submissionBrief: "",
      submissionInstructions: "",
      useJudges: false,
      criteria: [],
      multiRound: false,
      rounds: [],
      resultsPublished: false,
      resultsPublishedAt: null,
    };

    const activeRoundId =
      requestedRoundId && requestedRoundId.trim()
        ? requestedRoundId.trim()
        : config.multiRound && config.rounds?.length
          ? config.rounds[0].id
          : "main";
    const resultRoundId = config.multiRound ? activeRoundId : "final";

    const { rows: regRows } = await this.db.query(
      `SELECT id, display_code, name, normalized_email, status, team_name, team_members, checked_at, checked_out_at
       FROM registrations
       WHERE event_id = $1 AND status IN ('pending_approval', 'registered', 'waitlisted', 'checked')
       ORDER BY created_at ASC, id ASC`,
      [ev.id],
    );

    const { rows: subRows } = await this.db.query(
      `SELECT * FROM competition_submissions WHERE event_id = $1`,
      [ev.id],
    );
    const subByRegRound = new Map<string, CompetitionSubmissionDto>();
    for (const r of subRows) {
      subByRegRound.set(`${r.registration_id}:${r.round_id}`, mapSubmission(r, eventCode));
    }

    const { rows: evalRows } = await this.db.query(
      `SELECT ce.*, p.display_name AS judge_name
       FROM competition_evaluations ce
       JOIN btc_principals p ON p.id = ce.judge_principal_id
       WHERE ce.event_id = $1
       ORDER BY ce.updated_at DESC`,
      [ev.id],
    );
    const evalsByRegRound = new Map<string, CompetitionEvaluationDto[]>();
    for (const r of evalRows) {
      const dto = mapEvaluation(r);
      // Giám khảo chỉ có quyền chấm (không có edit_event) chỉ xem điểm của chính mình để đảm bảo khách quan.
      if (!perms.canEdit && perms.canJudge && dto.judgePrincipalId !== principalId) continue;
      const key = `${r.registration_id}:${r.round_id}`;
      const list = evalsByRegRound.get(key) ?? [];
      list.push(dto);
      evalsByRegRound.set(key, list);
    }

    const { rows: resRows } = await this.db.query(
      `SELECT cr.*, r.display_code, r.name AS participant_name, r.team_name
       FROM competition_results cr
       JOIN registrations r ON r.id = cr.registration_id
       WHERE cr.event_id = $1`,
      [ev.id],
    );
    const resByRegRound = new Map<string, CompetitionResultDto>();
    for (const r of resRows) {
      resByRegRound.set(`${r.registration_id}:${r.round_id}`, mapResult(r));
    }

    let checkedIn = 0;
    let submitted = 0;
    let evaluated = 0;
    let resultsRecorded = 0;

    const participants: CompetitionParticipantRow[] = regRows.map((reg) => {
      const regId = String(reg.id);
      const participationStatus = deriveParticipationStatus({
        status: String(reg.status),
        checkedAt: reg.checked_at as Date | null,
        checkedOutAt: reg.checked_out_at as Date | null,
      });
      if (participationStatus !== "not_attended") checkedIn++;

      const submission = subByRegRound.get(`${regId}:${activeRoundId}`) ?? subByRegRound.get(`${regId}:main`) ?? null;
      if (submission) submitted++;

      const evaluations = evalsByRegRound.get(`${regId}:${activeRoundId}`) ?? evalsByRegRound.get(`${regId}:main`) ?? [];
      if (evaluations.some((e) => e.status === "scored")) evaluated++;

      const result = resByRegRound.get(`${regId}:${resultRoundId}`) ?? null;
      if (result && result.completionStatus !== "pending") resultsRecorded++;

      return {
        registrationId: regId,
        displayCode: String(reg.display_code),
        name: String(reg.name),
        email: String(reg.normalized_email),
        teamName: reg.team_name ? String(reg.team_name) : null,
        teamMembers: Array.isArray(reg.team_members) ? (reg.team_members as string[]) : [],
        registrationStatus: reg.status as CompetitionParticipantRow["registrationStatus"],
        participationStatus,
        checkedAt: reg.checked_at ? (reg.checked_at as Date).toISOString() : null,
        checkedOutAt: reg.checked_out_at ? (reg.checked_out_at as Date).toISOString() : null,
        submission,
        evaluations,
        avgJudgeScore: computeJudgeAverage(evaluations),
        result,
      };
    });

    return {
      eventCode: String(ev.public_code),
      eventName: String(ev.name),
      config,
      activeRoundId,
      stats: {
        totalRegistered: regRows.length,
        checkedIn,
        submitted,
        evaluated,
        resultsRecorded,
      },
      participants,
      permissions: perms,
      currentPrincipalId: principalId,
      policyTitle: String(ev.policy_title ?? ""),
      policyContent: String(ev.policy_content ?? ""),
    };
  }

  async updateConfigOrPublish(
    eventCode: string,
    patch: {
      config?: unknown;
      resultsPublished?: boolean;
      policyTitle?: string;
      policyContent?: string;
    },
  ): Promise<CompetitionConfig> {
    const ev = await this.getEventRow(eventCode);
    let nextConfig = sanitizeCompetitionConfig(patch.config !== undefined ? patch.config : ev.competition_config);
    if (!nextConfig) {
      throw new AppError("VALIDATION", 422, "Cấu hình cuộc thi không hợp lệ.");
    }
    if (typeof patch.resultsPublished === "boolean") {
      nextConfig = {
        ...nextConfig,
        resultsPublished: patch.resultsPublished,
        resultsPublishedAt: patch.resultsPublished ? new Date().toISOString() : null,
      };
    }

    const nextPolicyTitle = patch.policyTitle !== undefined ? patch.policyTitle.trim().slice(0, 160) : String(ev.policy_title ?? "");
    const nextPolicyContent = patch.policyContent !== undefined ? patch.policyContent.trim().slice(0, 10_000) : String(ev.policy_content ?? "");
    const teamMode = nextConfig.enabled && nextConfig.participationMode === "team";

    await this.db.query(
      `UPDATE events SET competition_config = $2::jsonb, policy_title = $3, policy_content = $4, team_mode = $5 WHERE id = $1`,
      [ev.id, JSON.stringify(nextConfig), nextPolicyTitle, nextPolicyContent, teamMode],
    );
    return nextConfig;
  }

  async updateSubmissionStatus(eventCode: string, submissionId: string, status: SubmissionStatus): Promise<CompetitionSubmissionDto> {
    if (!/^\d+$/.test(submissionId)) throw new AppError("VALIDATION", 422, "Mã bài nộp không hợp lệ.");
    const ev = await this.getEventRow(eventCode);
    const { rows: [updated] } = await this.db.query(
      `UPDATE competition_submissions SET status = $3, updated_at = now()
       WHERE id = $1 AND event_id = $2
       RETURNING *`,
      [submissionId, ev.id, status],
    );
    if (!updated) throw new AppError("NOT_FOUND", 404, "Không tìm thấy bài dự thi này.");
    return mapSubmission(updated, eventCode);
  }

  async upsertJudgeEvaluation(
    eventCode: string,
    judgePrincipalId: string,
    input: ParsedEvaluationInput,
  ): Promise<CompetitionEvaluationDto> {
    const ev = await this.getEventRow(eventCode);
    const { rows: [reg] } = await this.db.query(
      `SELECT id FROM registrations WHERE id = $1 AND event_id = $2`,
      [input.registrationId, ev.id],
    );
    if (!reg) throw new AppError("NOT_FOUND", 404, "Không tìm thấy thí sinh/đội trong cuộc thi này.");

    const { rows: [sub] } = await this.db.query(
      `SELECT id, status FROM competition_submissions WHERE event_id = $1 AND registration_id = $2 AND round_id = $3`,
      [ev.id, reg.id, input.roundId],
    );

    const { rows: [saved] } = await this.db.query(
      `INSERT INTO competition_evaluations(
         event_id, registration_id, submission_id, round_id, judge_principal_id, score, criteria_scores, comment, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
       ON CONFLICT (event_id, registration_id, round_id, judge_principal_id) DO UPDATE SET
         submission_id = COALESCE(EXCLUDED.submission_id, competition_evaluations.submission_id),
         score = EXCLUDED.score,
         criteria_scores = EXCLUDED.criteria_scores,
         comment = EXCLUDED.comment,
         status = EXCLUDED.status,
         updated_at = now()
       RETURNING id`,
      [
        ev.id,
        reg.id,
        sub?.id ?? null,
        input.roundId,
        judgePrincipalId,
        input.score,
        JSON.stringify(input.criteriaScores),
        input.comment,
        input.status,
      ],
    );

    if (sub && sub.status === "submitted") {
      await this.db.query(`UPDATE competition_submissions SET status = 'under_review', updated_at = now() WHERE id = $1`, [sub.id]);
    }

    const { rows: [full] } = await this.db.query(
      `SELECT ce.*, p.display_name AS judge_name
       FROM competition_evaluations ce
       JOIN btc_principals p ON p.id = ce.judge_principal_id
       WHERE ce.id = $1`,
      [saved.id],
    );
    return mapEvaluation(full);
  }

  async upsertResult(eventCode: string, recorderPrincipalId: string, input: ParsedResultInput): Promise<CompetitionResultDto> {
    const ev = await this.getEventRow(eventCode);
    const { rows: [reg] } = await this.db.query(
      `SELECT id, display_code, name, team_name FROM registrations WHERE id = $1 AND event_id = $2`,
      [input.registrationId, ev.id],
    );
    if (!reg) throw new AppError("NOT_FOUND", 404, "Không tìm thấy thí sinh/đội trong cuộc thi này.");

    const { rows: [saved] } = await this.db.query(
      `INSERT INTO competition_results(
         event_id, registration_id, round_id, score, time_metric, rank, award_label, completion_status, remark, recorded_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (event_id, registration_id, round_id) DO UPDATE SET
         score = EXCLUDED.score,
         time_metric = EXCLUDED.time_metric,
         rank = EXCLUDED.rank,
         award_label = EXCLUDED.award_label,
         completion_status = EXCLUDED.completion_status,
         remark = EXCLUDED.remark,
         recorded_by = EXCLUDED.recorded_by,
         updated_at = now()
       RETURNING *`,
      [
        ev.id,
        reg.id,
        input.roundId,
        input.score,
        input.timeMetric,
        input.rank,
        input.awardLabel,
        input.completionStatus,
        input.remark,
        recorderPrincipalId,
      ],
    );

    return mapResult({
      ...saved,
      display_code: reg.display_code,
      participant_name: reg.name,
      team_name: reg.team_name,
    });
  }

  async aggregateResultsFromJudges(eventCode: string, recorderPrincipalId: string, roundId: string): Promise<number> {
    const ev = await this.getEventRow(eventCode);
    const config = sanitizeCompetitionConfig(ev.competition_config);
    const targetResultRound = config?.multiRound ? roundId : "final";
    const { rows } = await this.db.query(
      `SELECT registration_id, round(avg(score)::numeric, 2) AS avg_score
       FROM competition_evaluations
       WHERE event_id = $1 AND round_id = $2 AND status = 'scored' AND score IS NOT NULL
       GROUP BY registration_id
       ORDER BY avg_score DESC, registration_id ASC`,
      [ev.id, roundId],
    );
    let count = 0;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rank = config && (config.resultMode === "score" || config.resultMode === "rank") ? i + 1 : null;
      await this.db.query(
        `INSERT INTO competition_results(
           event_id, registration_id, round_id, score, rank, completion_status, recorded_by
         )
         VALUES ($1, $2, $3, $4, $5, 'completed', $6)
         ON CONFLICT (event_id, registration_id, round_id) DO UPDATE SET
           score = EXCLUDED.score,
           rank = COALESCE(EXCLUDED.rank, competition_results.rank),
           completion_status = CASE
             WHEN competition_results.completion_status = 'pending' THEN 'completed'
             ELSE competition_results.completion_status
           END,
           recorded_by = EXCLUDED.recorded_by,
           updated_at = now()`,
        [ev.id, row.registration_id, targetResultRound, row.avg_score, rank, recorderPrincipalId],
      );
      count++;
    }
    return count;
  }
}

export const competitionStore = new PostgresCompetitionStore();
