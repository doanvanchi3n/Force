export type OwnerAccessInput = { accessCode: string };
export type OwnRegistration = {
  registrationId: string; displayCode: string; eventCode: string;
  status: "registered" | "checked" | "cancelled"; version: number; createdAt: string; checkedAt: string | null;
};
export type CancelRegistrationInput = { expectedVersion: number; requestKey: string };
export type CancelResult = { registrationId: string; status: "cancelled"; version: number };
