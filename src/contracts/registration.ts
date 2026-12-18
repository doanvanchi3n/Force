export type EventDto = {
  id: string; publicCode: string; name: string; description: string;
  startsAt: string; endsAt: string; timezone: string; location: string;
  acceptingRegistrations: boolean;
};
export type CreateRegistrationInput = { name: string; email: string; requestKey: string; accessSecret: string };
export type RegistrationReceipt = {
  registrationId: string; displayCode: string; status: "registered";
  version: 1; createdAt: string;
};
export type FieldErrors = Partial<Record<"name" | "email" | "accessCode" | "code" | "reason" | "displayName" | "role" | "memberships" | "disabled" | "description" | "startsAt" | "endsAt" | "location" | "acceptingRegistrations", string>>;
export type ErrorCode = "VALIDATION" | "DUPLICATE_REGISTRATION" | "STATE_CONFLICT" | "REGISTRATION_CLOSED" | "NOT_FOUND" | "NOT_AUTHENTICATED" | "TEMPORARY_FAILURE" | "FORBIDDEN" | "RATE_LIMITED";
export type ApiError = { code: ErrorCode; message: string; fieldErrors?: FieldErrors; requestId: string };
export type ApiSuccess<T> = { data: T; requestId: string };
