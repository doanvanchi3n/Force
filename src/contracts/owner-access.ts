export type OwnerAccessInput = { accessCode: string };
export type OwnRegistrationStatus = "pending_approval" | "registered" | "waitlisted" | "checked" | "cancelled" | "rejected";
export type SessionCheckinRecord = {
  sessionId: string;
  checkedAt: string;
  checkedOutAt: string | null;
};
export type OwnRegistration = {
  registrationId: string;
  displayCode: string;
  eventCode: string;
  status: OwnRegistrationStatus;
  version: number;
  createdAt: string;
  checkedAt: string | null;
  checkedOutAt?: string | null;
  waitlistPosition?: number | null;
  teamName?: string | null;
  customAnswers?: Record<string, string | boolean>;
  sessionCheckins?: SessionCheckinRecord[];
  onlineUrl?: string | null;
  reviewNote?: string | null;
};
export type CancelRegistrationInput = { expectedVersion: number; requestKey: string };
export type CancelResult = { registrationId: string; status: "cancelled"; version: number; promotedRegistrationId?: string | null };
