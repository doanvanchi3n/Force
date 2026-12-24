import type {
  CompetitionConfig,
  CompetitionCriterion,
  CompetitionExecutionMode,
  CompetitionParticipationMode,
  CompetitionResultMode,
  CompetitionRound,
  EvaluationStatus,
  ParticipationStatus,
  ResultCompletionStatus,
  SubmissionLink,
  SubmissionLinkKind,
  SubmissionStatus,
} from "../contracts/registration";
import { AppError } from "./registration";

export const PARTICIPATION_MODE_LABELS: Record<CompetitionParticipationMode, string> = {
  individual: "Cá nhân",
  team: "Theo đội",
  both: "Cá nhân hoặc theo đội",
};

export const EXECUTION_MODE_LABELS: Record<CompetitionExecutionMode, string> = {
  submission: "Nộp sản phẩm",
  onsite: "Trực tiếp / ngoài trời",
  challenge: "Thử thách / thi trực tiếp",
};

export const RESULT_MODE_LABELS: Record<CompetitionResultMode, string> = {
  score: "Chấm điểm",
  time: "Thời gian hoàn thành",
  rank: "Điểm và thứ hạng",
  pass_fail: "Hoàn thành / Đạt",
  manual: "BTC nhập kết quả thủ công",
};

export const PARTICIPATION_STATUS_LABELS: Record<ParticipationStatus, string> = {
  not_attended: "Chưa check-in",
  checked_in: "Đã check-in",
  checked_out: "Đã hoàn tất/ra về",
};

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  draft: "Bản nháp",
  submitted: "Đã nộp bài",
  under_review: "Đang chấm",
  needs_revision: "Cần bổ sung",
  accepted: "Hợp lệ",
};

export const EVALUATION_STATUS_LABELS: Record<EvaluationStatus, string> = {
  pending: "Chưa chấm",
  in_progress: "Đang đánh giá",
  scored: "Đã chấm điểm",
};

export const RESULT_COMPLETION_LABELS: Record<ResultCompletionStatus, string> = {
  pending: "Chưa cập nhật",
  completed: "Hoàn thành",
  not_completed: "Không hoàn thành",
  advanced: "Đi tiếp",
  eliminated: "Dừng bước",
  disqualified: "Bị loại",
};

export const SUBMISSION_LINK_KIND_LABELS: Record<SubmissionLinkKind, string> = {
  drive: "Google Drive",
  github: "GitHub",
  video: "Video",
  document: "Tài liệu / Web",
  other: "Liên kết khác",
};

const VALID_PARTICIPATION: CompetitionParticipationMode[] = ["individual", "team", "both"];
const VALID_EXECUTION: CompetitionExecutionMode[] = ["submission", "onsite", "challenge"];
const VALID_RESULT: CompetitionResultMode[] = ["score", "time", "rank", "pass_fail", "manual"];
export const VALID_SUBMISSION_STATUSES: SubmissionStatus[] = ["draft", "submitted", "under_review", "needs_revision", "accepted"];
export const VALID_COMPLETION_STATUSES: ResultCompletionStatus[] = [
  "pending",
  "completed",
  "not_completed",
  "advanced",
  "eliminated",
  "disqualified",
];

export function defaultCompetitionConfig(): CompetitionConfig {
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

export function deriveParticipationStatus(reg: {
  status: string;
  checkedAt?: string | Date | null;
  checkedOutAt?: string | Date | null;
}): ParticipationStatus {
  if (reg.checkedOutAt) return "checked_out";
  if (reg.status === "checked" || reg.checkedAt) return "checked_in";
  return "not_attended";
}

function cleanText(val: unknown, max: number): string {
  return typeof val === "string" ? val.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

function cleanMultiline(val: unknown, max: number): string {
  return typeof val === "string" ? val.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
}

function slugId(raw: unknown, fallback: string): string {
  if (typeof raw === "string") {
    const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
    if (cleaned) return cleaned;
  }
  return fallback;
}

export function sanitizeCompetitionConfig(raw: unknown): CompetitionConfig | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const enabled = Boolean(r.enabled);
  const participationMode: CompetitionParticipationMode =
    typeof r.participationMode === "string" && VALID_PARTICIPATION.includes(r.participationMode as CompetitionParticipationMode)
      ? (r.participationMode as CompetitionParticipationMode)
      : "individual";
  const executionMode: CompetitionExecutionMode =
    typeof r.executionMode === "string" && VALID_EXECUTION.includes(r.executionMode as CompetitionExecutionMode)
      ? (r.executionMode as CompetitionExecutionMode)
      : "onsite";
  const resultMode: CompetitionResultMode =
    typeof r.resultMode === "string" && VALID_RESULT.includes(r.resultMode as CompetitionResultMode)
      ? (r.resultMode as CompetitionResultMode)
      : "manual";

  // Không ép bật nộp bài nếu BTC không chọn hình thức nộp sản phẩm (trừ khi bật tường minh).
  const submissionEnabled = typeof r.submissionEnabled === "boolean"
    ? r.submissionEnabled
    : executionMode === "submission";

  let submissionDeadline: string | null = null;
  if (typeof r.submissionDeadline === "string" && r.submissionDeadline.trim()) {
    const ms = Date.parse(r.submissionDeadline.trim());
    if (Number.isFinite(ms)) submissionDeadline = new Date(ms).toISOString();
    else {
      const vn = Date.parse(`${r.submissionDeadline.trim()}:00+07:00`);
      if (Number.isFinite(vn)) submissionDeadline = new Date(vn).toISOString();
    }
  }

  const useJudges = Boolean(r.useJudges);
  const criteria: CompetitionCriterion[] = Array.isArray(r.criteria)
    ? r.criteria
        .slice(0, 10)
        .flatMap((c, idx): CompetitionCriterion[] => {
          if (!c || typeof c !== "object" || Array.isArray(c)) return [];
          const cr = c as Record<string, unknown>;
          const name = cleanText(cr.name, 80);
          const maxScore = Number(cr.maxScore);
          if (!name) return [];
          return [{
            id: slugId(cr.id, `crit_${idx + 1}`),
            name,
            maxScore: Number.isFinite(maxScore) && maxScore > 0 && maxScore <= 1000 ? Math.round(maxScore * 100) / 100 : 10,
          }];
        })
    : [];

  const multiRound = Boolean(r.multiRound);
  const rounds: CompetitionRound[] = Array.isArray(r.rounds)
    ? r.rounds
        .slice(0, 10)
        .flatMap((rd, idx): CompetitionRound[] => {
          if (!rd || typeof rd !== "object" || Array.isArray(rd)) return [];
          const rr = rd as Record<string, unknown>;
          const name = cleanText(rr.name, 80);
          if (!name) return [];
          return [{
            id: slugId(rr.id, `round_${idx + 1}`),
            name,
            description: cleanText(rr.description, 240) || undefined,
            order: idx + 1,
          }];
        })
    : [];

  const resultsPublished = Boolean(r.resultsPublished);
  let resultsPublishedAt: string | null = null;
  if (resultsPublished && typeof r.resultsPublishedAt === "string" && Number.isFinite(Date.parse(r.resultsPublishedAt))) {
    resultsPublishedAt = new Date(r.resultsPublishedAt).toISOString();
  }

  return {
    enabled,
    participationMode,
    executionMode,
    resultMode,
    submissionEnabled,
    submissionDeadline,
    submissionBrief: cleanMultiline(r.submissionBrief, 3000),
    submissionInstructions: cleanMultiline(r.submissionInstructions, 2000),
    useJudges,
    criteria: useJudges ? criteria : [],
    multiRound: multiRound && rounds.length > 0,
    rounds: multiRound ? rounds : [],
    resultsPublished,
    resultsPublishedAt,
  };
}

export function inspectSubmissionLink(rawUrl: string): {
  valid: boolean;
  kind: SubmissionLinkKind;
  isPrivateDriveRoot: boolean;
  needsAccessCheck: boolean;
  normalizedUrl: string;
} {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, kind: "other", isPrivateDriveRoot: false, needsAccessCheck: false, normalizedUrl: trimmed };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, kind: "other", isPrivateDriveRoot: false, needsAccessCheck: false, normalizedUrl: trimmed };
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  // Chặn liên kết trang chủ Drive cá nhân (người khác chắc chắn không mở được).
  const isPrivateDriveRoot =
    host === "drive.google.com" &&
    (/^\/drive(\/u\/\d+)?\/(my-drive|recent|starred|trash)\/?$/.test(path) || path === "/drive/" || path === "/");

  if (host === "drive.google.com" || host === "docs.google.com") {
    return { valid: true, kind: "drive", isPrivateDriveRoot, needsAccessCheck: true, normalizedUrl: parsed.toString() };
  }
  if (host === "github.com" || host === "gitlab.com" || host === "bitbucket.org") {
    return { valid: true, kind: "github", isPrivateDriveRoot: false, needsAccessCheck: false, normalizedUrl: parsed.toString() };
  }
  if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "youtu.be" ||
    host === "vimeo.com" ||
    host === "loom.com" ||
    host === "www.loom.com"
  ) {
    return { valid: true, kind: "video", isPrivateDriveRoot: false, needsAccessCheck: false, normalizedUrl: parsed.toString() };
  }
  if (host.includes("onedrive.live.com") || host.endsWith("sharepoint.com") || host.endsWith("notion.so") || host.endsWith("notion.site") || host.includes("figma.com") || host.includes("canva.com")) {
    return { valid: true, kind: "document", isPrivateDriveRoot: false, needsAccessCheck: true, normalizedUrl: parsed.toString() };
  }
  return { valid: true, kind: "other", isPrivateDriveRoot: false, needsAccessCheck: false, normalizedUrl: parsed.toString() };
}

export type ParsedSubmissionInput = {
  roundId: string;
  title: string;
  summary: string;
  links: SubmissionLink[];
  accessConfirmed: boolean;
};

export function parseSubmissionInput(input: unknown, config: CompetitionConfig): ParsedSubmissionInput {
  if (!config.enabled || !config.submissionEnabled) {
    throw new AppError("VALIDATION", 422, "Cuộc thi này không yêu cầu nộp sản phẩm.");
  }
  if (config.submissionDeadline && Date.parse(config.submissionDeadline) < Date.now()) {
    throw new AppError("REGISTRATION_CLOSED", 409, "Đã hết hạn nộp sản phẩm cho cuộc thi này.");
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError("VALIDATION", 422, "Dữ liệu bài dự thi không hợp lệ.");
  }
  const r = input as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  const title = cleanText(r.title, 160);
  if (title.length < 2) fieldErrors.title = "Nhập tên bài dự thi / sản phẩm (tối thiểu 2 ký tự).";

  const summary = cleanMultiline(r.summary, 2000);

  const validRounds = (config.multiRound && config.rounds?.length) ? config.rounds.map((rd) => rd.id) : ["main"];
  const requestedRound = typeof r.roundId === "string" && r.roundId.trim() ? r.roundId.trim() : validRounds[0];
  const roundId = validRounds.includes(requestedRound) ? requestedRound : validRounds[0];

  const rawLinks = Array.isArray(r.links) ? r.links : [];
  if (rawLinks.length === 0 || rawLinks.length > 5) {
    fieldErrors.links = "Thêm từ 1 đến 5 liên kết sản phẩm (GitHub, Google Drive, video, tài liệu…).";
  }

  const links: SubmissionLink[] = [];
  let needsAccessCheck = false;
  for (let i = 0; i < Math.min(rawLinks.length, 5); i++) {
    const item = rawLinks[i];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const lr = item as Record<string, unknown>;
    const rawUrl = typeof lr.url === "string" ? lr.url.trim() : "";
    const inspected = inspectSubmissionLink(rawUrl);
    if (!inspected.valid || inspected.normalizedUrl.length > 600) {
      fieldErrors.links = `Liên kết #${i + 1} không hợp lệ (cần bắt đầu bằng http:// hoặc https://).`;
      break;
    }
    if (inspected.isPrivateDriveRoot) {
      fieldErrors.links = "Liên kết Google Drive cá nhân (my-drive) không thể mở được. Hãy chia sẻ đúng thư mục/tệp với quyền 'Bất kỳ ai có liên kết đều xem được'.";
      break;
    }
    if (inspected.needsAccessCheck) needsAccessCheck = true;
    const defaultLabel = SUBMISSION_LINK_KIND_LABELS[inspected.kind];
    links.push({
      label: cleanText(lr.label, 80) || defaultLabel,
      url: inspected.normalizedUrl,
      kind: inspected.kind,
    });
  }

  if (!fieldErrors.links && links.length === 0) {
    fieldErrors.links = "Vui lòng nhập ít nhất 1 liên kết sản phẩm hợp lệ.";
  }

  const accessConfirmed = Boolean(r.accessConfirmed);
  if (needsAccessCheck && !accessConfirmed) {
    fieldErrors.accessConfirmed = "Vui lòng xác nhận đã bật quyền xem ('Bất kỳ ai có liên kết') cho Google Drive / Docs / Figma / Canva.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new AppError("VALIDATION", 422, Object.values(fieldErrors)[0], fieldErrors);
  }

  return { roundId, title, summary, links, accessConfirmed };
}

export type ParsedEvaluationInput = {
  registrationId: string;
  roundId: string;
  score: number | null;
  criteriaScores: Record<string, number>;
  comment: string;
  status: EvaluationStatus;
};

export function parseEvaluationInput(input: unknown, config: CompetitionConfig): ParsedEvaluationInput {
  if (!config.enabled) {
    throw new AppError("VALIDATION", 422, "Sự kiện này chưa bật cấu hình cuộc thi.");
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError("VALIDATION", 422, "Dữ liệu chấm điểm không hợp lệ.");
  }
  const r = input as Record<string, unknown>;
  const registrationId = typeof r.registrationId === "string" || typeof r.registrationId === "number"
    ? String(r.registrationId).trim()
    : "";
  if (!/^\d+$/.test(registrationId)) {
    throw new AppError("VALIDATION", 422, "Mã đăng ký thí sinh/đội không hợp lệ.");
  }

  const roundId = slugId(r.roundId, config.multiRound && config.rounds?.length ? config.rounds[0].id : "main");
  const comment = cleanMultiline(r.comment, 2000);
  const criteriaScores: Record<string, number> = {};
  let criteriaSum = 0;
  let hasCriteriaScore = false;

  if (config.criteria?.length && r.criteriaScores && typeof r.criteriaScores === "object" && !Array.isArray(r.criteriaScores)) {
    const rawMap = r.criteriaScores as Record<string, unknown>;
    for (const crit of config.criteria) {
      if (rawMap[crit.id] === undefined || rawMap[crit.id] === "" || rawMap[crit.id] === null) continue;
      const val = Number(rawMap[crit.id]);
      if (!Number.isFinite(val) || val < 0 || val > crit.maxScore) {
        throw new AppError("VALIDATION", 422, `Điểm tiêu chí “${crit.name}” phải nằm trong khoảng 0–${crit.maxScore}.`, {
          score: `Kiểm tra điểm tiêu chí ${crit.name}.`,
        });
      }
      const rounded = Math.round(val * 100) / 100;
      criteriaScores[crit.id] = rounded;
      criteriaSum += rounded;
      hasCriteriaScore = true;
    }
  }

  let score: number | null = null;
  if (hasCriteriaScore) {
    score = Math.round(criteriaSum * 100) / 100;
  } else if (r.score !== undefined && r.score !== null && r.score !== "") {
    const num = Number(r.score);
    if (!Number.isFinite(num) || num < 0 || num > 1000) {
      throw new AppError("VALIDATION", 422, "Điểm tổng phải nằm trong khoảng 0–1000.", { score: "Điểm không hợp lệ." });
    }
    score = Math.round(num * 100) / 100;
  }

  const status: EvaluationStatus =
    r.status === "pending" || r.status === "in_progress" || r.status === "scored"
      ? r.status
      : score !== null
        ? "scored"
        : "in_progress";

  return { registrationId, roundId, score, criteriaScores, comment, status };
}

export type ParsedResultInput = {
  registrationId: string;
  roundId: string;
  score: number | null;
  timeMetric: string;
  rank: number | null;
  awardLabel: string;
  completionStatus: ResultCompletionStatus;
  remark: string;
};

export function parseResultInput(input: unknown, config: CompetitionConfig): ParsedResultInput {
  if (!config.enabled) {
    throw new AppError("VALIDATION", 422, "Sự kiện này chưa bật cấu hình cuộc thi.");
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError("VALIDATION", 422, "Dữ liệu kết quả không hợp lệ.");
  }
  const r = input as Record<string, unknown>;
  const registrationId = typeof r.registrationId === "string" || typeof r.registrationId === "number"
    ? String(r.registrationId).trim()
    : "";
  if (!/^\d+$/.test(registrationId)) {
    throw new AppError("VALIDATION", 422, "Mã đăng ký thí sinh/đội không hợp lệ.");
  }

  const roundId = slugId(r.roundId, "final");
  let score: number | null = null;
  if (r.score !== undefined && r.score !== null && r.score !== "") {
    const num = Number(r.score);
    if (!Number.isFinite(num) || num < 0 || num > 100000) {
      throw new AppError("VALIDATION", 422, "Điểm số phải nằm trong khoảng 0–100.000.", { score: "Điểm không hợp lệ." });
    }
    score = Math.round(num * 100) / 100;
  }

  let rank: number | null = null;
  if (r.rank !== undefined && r.rank !== null && r.rank !== "") {
    const num = Number(r.rank);
    if (!Number.isInteger(num) || num < 1 || num > 10000) {
      throw new AppError("VALIDATION", 422, "Thứ hạng phải là số nguyên dương.");
    }
    rank = num;
  }

  const completionStatus: ResultCompletionStatus =
    typeof r.completionStatus === "string" && VALID_COMPLETION_STATUSES.includes(r.completionStatus as ResultCompletionStatus)
      ? (r.completionStatus as ResultCompletionStatus)
      : "completed";

  return {
    registrationId,
    roundId,
    score,
    timeMetric: cleanText(r.timeMetric, 40),
    rank,
    awardLabel: cleanText(r.awardLabel, 100),
    completionStatus,
    remark: cleanMultiline(r.remark, 1000),
  };
}

export function computeJudgeAverage(evals: readonly { score: number | null }[]): number | null {
  const scores = evals.map((e) => e.score).filter((s): s is number => typeof s === "number" && Number.isFinite(s));
  if (!scores.length) return null;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(avg * 100) / 100;
}
