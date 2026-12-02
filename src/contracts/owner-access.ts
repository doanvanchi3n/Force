export type OwnerAccessInput = { accessCode: string };
export type OwnRegistration = {
  registrationId: string; displayCode: string; eventCode: string;
  status: "registered" | "checked" | "cancelled"; createdAt: string; checkedAt: string | null;
};
