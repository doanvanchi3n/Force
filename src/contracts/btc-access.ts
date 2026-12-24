import type {
  ClubStatus,
  ClubSummary,
  CompetitionConfig,
  EventAgendaItem,
  EventApprovalStatus,
  EventFormat,
  EventGuest,
  EventMaterial,
  EventQuestion,
  EventSession,
  EventVisibility,
} from "./registration";

export const BTC_PERMISSIONS = [
  "read",
  "edit_event",
  "manage_team",
  "approve_registration",
  "check_in",
  "undo_check_in",
  "report",
  "export",
  "judge",
] as const;
export type BtcPermission = typeof BTC_PERMISSIONS[number];

/** 3 Actor thống nhất: admin (Quản trị hệ thống) | organizer & member (Câu lạc bộ) | participant (Người dùng/Sinh viên) */
export type BtcRole = "admin" | "organizer" | "member" | "participant";
export type ActorGroup = "admin" | "club" | "user";
export type ClubRole = "lead" | "coordinator" | "staff";
export type GlobalCapability =
  | "manage_users"
  | "manage_clubs"
  | "approve_clubs"
  | "approve_events"
  | "view_audit_logs"
  | "create_event"
  | "view_all_events";
export type BtcPermissionPresetId = "event_lead" | "door_supervisor" | "door_staff" | "reporter" | "judge" | "viewer";

export type ClubMembershipInput = { clubSlug: string; clubRole: ClubRole };
export type ClubMembershipDto = { clubSlug: string; clubName: string; clubRole: ClubRole; clubStatus?: ClubStatus };

export type BtcLoginCodeInput = { email: string };
export type BtcSessionInput = { email: string; code: string };
export type BtcPrincipal = {
  displayName: string;
  email: string;
  role: BtcRole;
  hasClubAccess?: boolean;
  canCreateEvent?: boolean;
};

export type UserProfile = {
  id: string;
  email: string;
  displayName: string;
  role: BtcRole;
  phone: string;
  studentId: string;
  faculty: string;
  createdAt: string;
  clubs: ClubMembershipDto[];
  hasPassword?: boolean;
  privacyHideEmail?: boolean;
  interests?: string[];
};

export type MaterialCategory = "slide" | "document" | "worksheet" | "recording" | "policy" | "other";
export type MaterialAccessLevel = "public" | "registered" | "checked_in";
export type MaterialReleaseTiming = "before" | "during" | "after";
export type MaterialSourceType = "file" | "link";

export type EventMaterialDto = {
  id: string;
  eventCode: string;
  clubSlug: string | null;
  title: string;
  description: string;
  category: MaterialCategory;
  sourceType: MaterialSourceType;
  externalUrl: string | null;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  accessLevel: MaterialAccessLevel;
  releaseTiming: MaterialReleaseTiming;
  published: boolean;
  hiddenByAdmin: boolean;
  adminNote: string | null;
  downloadCount: number;
  accessible: boolean;
  lockReason: string | null;
  canPreview: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminMaterialModerationItem = {
  id: string;
  eventCode: string;
  eventName: string;
  clubName: string | null;
  title: string;
  category: MaterialCategory;
  sourceType: MaterialSourceType;
  fileName: string | null;
  accessLevel: MaterialAccessLevel;
  releaseTiming: MaterialReleaseTiming;
  published: boolean;
  downloadCount: number;
  hiddenByAdmin: boolean;
  adminNote: string | null;
  createdAt: string;
};

export type MyRegistrationItem = {
  registrationId: string;
  eventCode: string;
  eventName: string;
  category: string;
  coverTone: number;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  displayCode: string;
  status: BtcRegistrationStatus;
  version: number;
  createdAt: string;
  checkedAt: string | null;
  waitlistPosition?: number | null;
  teamName?: string | null;
  onlineUrl?: string | null;
  feedbackRating?: number | null;
  feedbackComment?: string | null;
  certificateCode?: string | null;
  certificateEnabled?: boolean;
  attendeeName?: string;
  clubName?: string | null;
  organizerName?: string;
  eventCancelled?: boolean;
  materialCount?: number;
  address?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  ticketEmailStatus?: "not_sent" | "sent" | "failed";
  ticketEmailSentAt?: string | null;
  ticketEmailError?: string;
  ticketEmailAttempts?: number;
};

export type BtcEvent = {
  eventCode: string;
  name: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  location: string;
  permissions: BtcPermission[];
  category?: string;
  format?: EventFormat;
  coverTone?: number;
  capacity?: number | null;
  published?: boolean;
  cancelled?: boolean;
  approvalStatus?: EventApprovalStatus;
  approvalNote?: string | null;
  acceptingRegistrations?: boolean;
  activeCount?: number;
  checkedCount?: number;
  clubSlug?: string | null;
  clubName?: string | null;
  visibility?: EventVisibility;
  featured?: boolean;
  hiddenByAdmin?: boolean;
  certificateEnabled?: boolean;
  recurrenceRule?: string | null;
  policyTitle?: string;
  policyContent?: string;
  competitionConfig?: CompetitionConfig | null;
};
export type BtcEventList = { principal: BtcPrincipal; events: BtcEvent[]; clubs?: ClubMembershipDto[] };
export type BtcSummary = {
  total: number;
  registered: number;
  checked: number;
  cancelled: number;
  pendingApproval?: number;
  waitlisted?: number;
  rejected?: number;
  active?: number;
  attendanceRate?: number;
  cancelRate?: number;
  noShowRate?: number;
  avgRating?: number | null;
  feedbackCount?: number;
  snapshotAt?: string;
};
export type BtcEventDetail = BtcEvent & {
  description: string;
  acceptingRegistrations: boolean;
  summary?: string;
  address?: string;
  onlineUrl?: string;
  registrationDeadline?: string | null;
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
  materials?: EventMaterial[];
  policyTitle?: string;
  policyContent?: string;
  competitionConfig?: CompetitionConfig | null;
};
export type BtcWorkspace = { principal: BtcPrincipal; event: BtcEventDetail };

export type BtcEventInput = {
  name: string;
  description: string;
  startsAt: string;
  endsAt: string;
  location: string;
  acceptingRegistrations: boolean;
  summary?: string;
  category?: string;
  format?: EventFormat;
  coverTone?: number;
  address?: string;
  onlineUrl?: string;
  capacity?: number | null;
  registrationDeadline?: string | null;
  published?: boolean;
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
  visibility?: EventVisibility;
  materials?: EventMaterial[];
  certificateEnabled?: boolean;
  recurrenceRule?: string | null;
  policyTitle?: string;
  policyContent?: string;
  competitionConfig?: CompetitionConfig | null;
};
export type BtcEventPatch = Partial<BtcEventInput> & { cancelled?: boolean };
export type BtcRegistrationStatus =
  | "pending_approval"
  | "registered"
  | "waitlisted"
  | "checked"
  | "cancelled"
  | "rejected";
export type BtcRegistrationQuery = { q: string; status: BtcRegistrationStatus | null };
export type BtcRegistrationRow = {
  registrationId?: string;
  displayCode: string;
  name: string;
  email: string;
  status: BtcRegistrationStatus;
  version?: number;
  createdAt: string;
  checkedAt: string | null;
  checkedOutAt?: string | null;
  waitlistPosition?: number | null;
  teamName?: string | null;
  teamMembers?: string[];
  customAnswers?: Record<string, string | boolean>;
  sessionCheckins?: { sessionId: string; checkedAt: string; checkedOutAt: string | null }[];
  reviewNote?: string | null;
  ticketEmailStatus?: "not_sent" | "sent" | "failed";
  ticketEmailSentAt?: string | null;
  ticketEmailError?: string;
  ticketEmailAttempts?: number;
};
export type BtcRegistrationList = { registrations: BtcRegistrationRow[]; matched: number; eventTotal: number; limit: number };
export type BtcTeamMember = { id?: string; displayName: string; email: string; role: BtcRole; permissions: BtcPermission[]; removable?: boolean };
export type BtcTeam = { team: BtcTeamMember[]; assignableUsers?: { id: string; displayName: string; email: string; role: BtcRole }[] };
export type BtcMembership = { eventCode: string; permissions: BtcPermission[] };
export type BtcUser = {
  id: string;
  email: string;
  displayName: string;
  role: BtcRole;
  disabled: boolean;
  createdAt: string;
  memberships: (BtcMembership & { eventName: string })[];
  clubMemberships?: ClubMembershipDto[];
};
export type BtcUserInput = {
  email: string;
  displayName: string;
  role: BtcRole;
  memberships: BtcMembership[];
  clubMemberships?: ClubMembershipInput[];
  password?: string;
};
export type BtcUserUpdate = {
  displayName: string;
  role: BtcRole;
  disabled: boolean;
  memberships: BtcMembership[];
  clubMemberships?: ClubMembershipInput[];
  password?: string;
};

export type BtcCheckInResult = {
  registrationId: string;
  displayCode: string;
  status: BtcRegistrationStatus;
  version: number;
  checkedAt: string | null;
  checkedOutAt: string | null;
  sessionCheckins?: { sessionId: string; checkedAt: string; checkedOutAt: string | null }[];
};
export type BtcReviewResult = {
  registrationId: string;
  displayCode: string;
  status: "registered" | "waitlisted" | "rejected";
  version: number;
  waitlistPosition?: number | null;
};
export type BtcExportSnapshot = {
  eventCode: string;
  eventName: string;
  snapshotAt: string;
  summary: BtcSummary;
  columns: string[];
  rows: string[][];
  csvText: string;
  feedbacks?: { displayCode: string; name: string; rating: number; comment: string; createdAt: string }[];
};
export type BtcDashboardData = {
  principal: BtcPrincipal;
  events: BtcEvent[];
  clubs: ClubSummary[];
  managedClubs?: ClubMembershipDto[];
  recentRegistrations: {
    displayCode: string;
    name: string;
    eventCode: string;
    eventName: string;
    status: BtcRegistrationStatus;
    createdAt: string;
  }[];
  dailyCounts: { date: string; label: string; count: number }[];
  totals: {
    upcomingEvents: number;
    activeRegistrations: number;
    checkedIn: number;
    attendanceRate: number;
    draftEvents: number;
    pendingApprovalEvents?: number;
  };
};

export type SystemAuditLogItem = {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  occurredAt: string;
};

export type AdminEventReviewItem = {
  eventCode: string;
  name: string;
  clubSlug: string | null;
  clubName: string | null;
  startsAt: string;
  endsAt: string;
  location: string;
  format: EventFormat;
  capacity: number | null;
  published: boolean;
  cancelled: boolean;
  approvalStatus: EventApprovalStatus;
  approvalNote: string | null;
  creatorEmail: string | null;
  featured?: boolean;
  hiddenByAdmin?: boolean;
  visibility?: EventVisibility;
  conflicts: { eventCode: string; name: string; startsAt: string; endsAt: string }[];
};

export type EventDiscussionItem = {
  id: string;
  authorName: string;
  question: string;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
};

export type EventReportItem = {
  id: string;
  eventCode: string;
  eventName: string;
  reporterEmail: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  resolutionNote: string | null;
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  kind: "info" | "success" | "warning" | "event" | "system";
  title: string;
  message: string;
  link: string;
  readAt: string | null;
  createdAt: string;
};

export type EventCategoryItem = {
  id: string;
  slug: string;
  name: string;
  icon: string;
  active: boolean;
  sortOrder: number;
};

export type ClubMemberItem = {
  principalId: string;
  displayName: string;
  email: string;
  role: BtcRole;
  clubRole: ClubRole;
  joinedAt: string;
};

export type ClubWorkspaceDetail = ClubSummary & {
  myClubRole: ClubRole | "admin";
  avgRating: number | null;
  feedbackCount: number;
  attendanceRate: number;
  members: ClubMemberItem[];
};

export type CertificateDto = {
  certificateCode: string;
  attendeeName: string;
  eventName: string;
  clubName: string;
  eventDate: string;
  location: string;
  checkedAt: string;
};

export type AdminPortalData = {
  principal: BtcPrincipal;
  mailer: { mode: string; label: string; realDelivery: boolean; from: string; host?: string };
  totals: {
    totalClubs: number;
    pendingClubs: number;
    activeClubs: number;
    pendingEvents: number;
    approvedEvents: number;
    totalUsers: number;
    totalRegistrations: number;
    checkedIn: number;
    openReports?: number;
    liveEvents?: number;
    totalEvents?: number;
  };
  clubs: ClubSummary[];
  events: AdminEventReviewItem[];
  auditLogs: SystemAuditLogItem[];
  reports?: EventReportItem[];
  categories?: EventCategoryItem[];
  recentFeedbacks?: {
    id: string;
    eventCode: string;
    eventName: string;
    authorName: string;
    rating: number;
    comment: string;
    hidden: boolean;
    createdAt: string;
  }[];
  topClubs?: { slug: string; name: string; eventCount: number; totalRegistrations: number; avgRating: number | null }[];
  topEvents?: { eventCode: string; name: string; activeCount: number; checkedCount: number; featured: boolean }[];
  growthSeries?: { date: string; label: string; users: number; registrations: number }[];
  materials?: AdminMaterialModerationItem[];
};
