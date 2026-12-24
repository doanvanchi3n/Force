export type EventFormat = "offline" | "online" | "hybrid";
export type GuestRole = "Diễn giả" | "Khách mời" | "MC" | "Giám khảo";
export type GuestStatus = "invited" | "confirmed" | "declined";
export type EventApprovalStatus = "draft" | "pending_review" | "approved" | "rejected";
export type ClubStatus = "pending" | "active" | "suspended";
export type EventMaterial = { title: string; url: string };
export type EventVisibility = "public" | "unlisted";

export type CompetitionParticipationMode = "individual" | "team" | "both";
export type CompetitionExecutionMode = "submission" | "onsite" | "challenge";
export type CompetitionResultMode = "score" | "time" | "rank" | "pass_fail" | "manual";
export type SubmissionLinkKind = "drive" | "github" | "video" | "document" | "other";
export type SubmissionStatus = "draft" | "submitted" | "under_review" | "needs_revision" | "accepted";
export type EvaluationStatus = "pending" | "in_progress" | "scored";
export type ResultCompletionStatus = "pending" | "completed" | "not_completed" | "advanced" | "eliminated" | "disqualified";
export type ParticipationStatus = "not_attended" | "checked_in" | "checked_out";

export type CompetitionRound = {
  id: string;
  name: string;
  description?: string;
  order: number;
};

export type CompetitionCriterion = {
  id: string;
  name: string;
  maxScore: number;
};

export type CompetitionConfig = {
  enabled: boolean;
  participationMode: CompetitionParticipationMode;
  executionMode: CompetitionExecutionMode;
  resultMode: CompetitionResultMode;
  submissionEnabled: boolean;
  submissionDeadline?: string | null;
  submissionBrief?: string;
  submissionInstructions?: string;
  useJudges: boolean;
  criteria?: CompetitionCriterion[];
  multiRound: boolean;
  rounds?: CompetitionRound[];
  resultsPublished: boolean;
  resultsPublishedAt?: string | null;
};

export type SubmissionLink = {
  label: string;
  url: string;
  kind: SubmissionLinkKind;
};

export type CompetitionSubmissionDto = {
  id: string;
  eventCode: string;
  registrationId: string;
  roundId: string;
  title: string;
  summary: string;
  links: SubmissionLink[];
  accessConfirmed: boolean;
  status: SubmissionStatus;
  submittedAt: string;
  updatedAt: string;
};

export type CompetitionEvaluationDto = {
  id: string;
  registrationId: string;
  submissionId: string | null;
  roundId: string;
  judgePrincipalId: string;
  judgeName: string;
  score: number | null;
  criteriaScores: Record<string, number>;
  comment: string;
  status: EvaluationStatus;
  updatedAt: string;
};

export type CompetitionResultDto = {
  id: string;
  registrationId: string;
  displayCode: string;
  participantName: string;
  teamName: string | null;
  roundId: string;
  score: number | null;
  timeMetric: string;
  rank: number | null;
  awardLabel: string;
  completionStatus: ResultCompletionStatus;
  remark: string;
  updatedAt: string;
};

export type CompetitionParticipantRow = {
  registrationId: string;
  displayCode: string;
  name: string;
  email: string;
  teamName: string | null;
  teamMembers: string[];
  registrationStatus: "pending_approval" | "registered" | "waitlisted" | "checked" | "cancelled" | "rejected";
  participationStatus: ParticipationStatus;
  checkedAt: string | null;
  checkedOutAt: string | null;
  submission: CompetitionSubmissionDto | null;
  evaluations: CompetitionEvaluationDto[];
  avgJudgeScore: number | null;
  result: CompetitionResultDto | null;
};

export type CompetitionWorkspaceDto = {
  eventCode: string;
  eventName: string;
  config: CompetitionConfig;
  activeRoundId: string;
  stats: {
    totalRegistered: number;
    checkedIn: number;
    submitted: number;
    evaluated: number;
    resultsRecorded: number;
  };
  participants: CompetitionParticipantRow[];
  permissions: {
    canEdit: boolean;
    canJudge: boolean;
  };
  currentPrincipalId: string;
  policyTitle: string;
  policyContent: string;
};

export type CompetitionPublicDto = {
  eventCode: string;
  eventName: string;
  eventEnded: boolean;
  config: CompetitionConfig;
  publicResults: CompetitionResultDto[];
  myRegistration: {
    registrationId: string;
    displayCode: string;
    name: string;
    teamName: string | null;
    teamMembers: string[];
    registrationStatus: string;
    participationStatus: ParticipationStatus;
  } | null;
  mySubmissions: CompetitionSubmissionDto[];
  myResults: CompetitionResultDto[];
  myEvaluations: CompetitionEvaluationDto[];
};

export type EventGuest = {
  id: string;
  name: string;
  title: string;
  org: string;
  role: GuestRole;
  status: GuestStatus;
  email?: string;
  bio?: string;
};
export type EventAgendaItem = {
  id: string;
  start: string;
  end: string;
  title: string;
  note?: string;
};
export type EventQuestionType = "text" | "textarea" | "select" | "checkbox";
export type EventQuestion = {
  id: string;
  label: string;
  type: EventQuestionType;
  required: boolean;
  options?: string[];
  placeholder?: string;
};
export type EventSession = {
  id: string;
  name: string;
  startsAt?: string;
  endsAt?: string;
};
export type ClubSummary = {
  id: string;
  slug: string;
  name: string;
  shortName?: string;
  tagline: string;
  description: string;
  category: string;
  coverTone: number;
  logoUrl?: string;
  coverImageUrl?: string;
  contactEmail: string;
  eventCount: number;
  followerCount: number;
  status?: ClubStatus;
  verified?: boolean;
  reviewNote?: string | null;
  creatorName?: string | null;
  creatorEmail?: string | null;
};

export type EventDto = {
  id: string;
  publicCode: string;
  name: string;
  description: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  acceptingRegistrations: boolean;
  summary?: string;
  category?: string;
  format?: EventFormat;
  coverTone?: number;
  address?: string;
  onlineUrl?: string;
  capacity?: number | null;
  activeRegistrations?: number;
  registrationDeadline?: string | null;
  published?: boolean;
  cancelled?: boolean;
  approvalStatus?: EventApprovalStatus;
  approvalNote?: string | null;
  audience?: string;
  organizerName?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  tags?: string[];
  guests?: EventGuest[];
  agenda?: EventAgendaItem[];
  customQuestions?: EventQuestion[];
  requireApproval?: boolean;
  waitlistEnabled?: boolean;
  teamMode?: boolean;
  teamMin?: number;
  teamMax?: number;
  sessions?: EventSession[];
  clubSlug?: string | null;
  clubName?: string | null;
  clubVerified?: boolean;
  avgRating?: number | null;
  feedbackCount?: number;
  visibility?: EventVisibility;
  featured?: boolean;
  hiddenByAdmin?: boolean;
  materials?: EventMaterial[];
  certificateEnabled?: boolean;
  recurrenceRule?: string | null;
  policyTitle?: string;
  policyContent?: string;
  competitionConfig?: CompetitionConfig | null;
};

export type RegistrationInitialStatus = "registered" | "pending_approval" | "waitlisted";
export type TicketEmailStatus = "not_sent" | "sent" | "failed";
export type CreateRegistrationInput = {
  name: string;
  email: string;
  requestKey: string;
  accessSecret: string;
  customAnswers?: Record<string, string | boolean>;
  teamName?: string;
  teamMembers?: string[];
};
export type RegistrationReceipt = {
  registrationId: string;
  displayCode: string;
  status: RegistrationInitialStatus;
  version: 1;
  createdAt: string;
  waitlistPosition?: number | null;
  teamName?: string | null;
  ticketEmailStatus?: "sent" | "failed" | "skipped";
};
export type FieldErrors = Partial<Record<
  | "name"
  | "email"
  | "accessCode"
  | "code"
  | "displayName"
  | "role"
  | "memberships"
  | "clubMemberships"
  | "disabled"
  | "description"
  | "startsAt"
  | "endsAt"
  | "location"
  | "acceptingRegistrations"
  | "summary"
  | "category"
  | "format"
  | "capacity"
  | "registrationDeadline"
  | "onlineUrl"
  | "teamName"
  | "teamMembers"
  | "customAnswers"
  | "reason"
  | "slug"
  | "clubName"
  | "subject"
  | "body"
  | "rating"
  | "password"
  | "confirmPassword"
  | "currentPassword"
  | "newPassword"
  | "file"
  | "title"
  | "externalUrl"
  | "policyTitle"
  | "policyContent"
  | "competitionConfig"
  | "links"
  | "score"
  | "accessConfirmed",
  string
>>;
export type ErrorCode =
  | "VALIDATION"
  | "DUPLICATE_REGISTRATION"
  | "STATE_CONFLICT"
  | "REGISTRATION_CLOSED"
  | "NOT_FOUND"
  | "NOT_AUTHENTICATED"
  | "TEMPORARY_FAILURE"
  | "FORBIDDEN"
  | "RATE_LIMITED";
export type ApiError = { code: ErrorCode; message: string; fieldErrors?: FieldErrors; requestId: string };
export type ApiSuccess<T> = { data: T; requestId: string };
