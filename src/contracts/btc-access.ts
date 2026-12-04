export const BTC_PERMISSIONS = ["read", "check_in", "undo_check_in", "report", "export"] as const;
export type BtcPermission = typeof BTC_PERMISSIONS[number];
export type BtcAccessInput = { accessCode: string };
export type BtcRole = "admin" | "member";
export type BtcPrincipal = { displayName: string; role: BtcRole };
export type BtcEvent = {
  eventCode: string; name: string; startsAt: string; endsAt: string; timezone: string; location: string;
  permissions: BtcPermission[];
};
export type BtcEventList = { principal: BtcPrincipal; events: BtcEvent[] };
export type BtcSummary = { total: number; registered: number; checked: number; cancelled: number };
export type BtcWorkspace = { principal: BtcPrincipal; event: BtcEvent };
