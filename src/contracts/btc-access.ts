export const BTC_PERMISSIONS = ["read", "check_in", "undo_check_in", "report", "export"] as const;
export type BtcPermission = typeof BTC_PERMISSIONS[number];
export type BtcRole = "admin" | "member";
export type BtcLoginCodeInput = { email: string };
export type BtcSessionInput = { email: string; code: string };
export type BtcPrincipal = { displayName: string; email: string; role: BtcRole };
export type BtcEvent = {
  eventCode: string; name: string; startsAt: string; endsAt: string; timezone: string; location: string;
  permissions: BtcPermission[];
};
export type BtcEventList = { principal: BtcPrincipal; events: BtcEvent[] };
export type BtcSummary = { total: number; registered: number; checked: number; cancelled: number };
export type BtcEventDetail = BtcEvent & { description: string; acceptingRegistrations: boolean };
export type BtcWorkspace = { principal: BtcPrincipal; event: BtcEventDetail };
/** D-14: giờ nhập theo giờ Việt Nam (`YYYY-MM-DDTHH:mm`), máy chủ đổi sang ISO. */
export type BtcEventInput = { name: string; description: string; startsAt: string; endsAt: string; location: string; acceptingRegistrations: boolean };
export type BtcRegistrationStatus = "registered" | "checked" | "cancelled";
export type BtcRegistrationQuery = { q: string; status: BtcRegistrationStatus | null };
export type BtcRegistrationRow = { displayCode: string; name: string; email: string; status: BtcRegistrationStatus; createdAt: string; checkedAt: string | null };
export type BtcRegistrationDetail = {
  registrationId: string; displayCode: string; eventCode: string; name: string; email: string;
  status: BtcRegistrationStatus; version: number; createdAt: string; checkedAt: string | null;
};
export type BtcCheckInInput = { registrationId: string; expectedVersion: number; requestKey: string };
export type BtcCheckInResult = { registrationId: string; displayCode: string; status: "checked"; version: number; checkedAt: string };
export type BtcUndoCheckInInput = { registrationId: string; expectedVersion: number; requestKey: string; reason: string };
export type BtcUndoCheckInResult = { registrationId: string; displayCode: string; status: "registered"; version: number; checkedAt: null };
/** `eventTotal` là tổng hồ sơ của sự kiện (không lọc) để UI phân biệt “chưa có ai” với “không khớp lọc”. */
export type BtcRegistrationList = { registrations: BtcRegistrationRow[]; matched: number; eventTotal: number; limit: number };
export type BtcTeamMember = { displayName: string; email: string; role: BtcRole; permissions: BtcPermission[] };
export type BtcTeam = { team: BtcTeamMember[] };
export type BtcMembership = { eventCode: string; permissions: BtcPermission[] };
export type BtcUser = {
  id: string; email: string; displayName: string; role: BtcRole; disabled: boolean; createdAt: string;
  memberships: (BtcMembership & { eventName: string })[];
};
export type BtcUserInput = { email: string; displayName: string; role: BtcRole; memberships: BtcMembership[] };
export type BtcUserUpdate = { displayName: string; role: BtcRole; disabled: boolean; memberships: BtcMembership[] };
