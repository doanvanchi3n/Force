import { randomBytes } from "node:crypto";
import type { BtcEvent, BtcEventList, BtcPermission, BtcPrincipal, BtcSummary, BtcWorkspace } from "../contracts/btc-access";
import { parseBtcAccess } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { hashToken, sessionHash } from "./owner-access";

export type BtcSessionPrincipal = BtcPrincipal & { principalId: string };
export interface BtcAccessStore {
  exchange(principalId: string, secretHash: string, tokenHash: string, previousTokenHash: string | null): Promise<boolean>;
  principal(tokenHash: string): Promise<BtcSessionPrincipal | null>;
  events(principalId: string): Promise<BtcEvent[]>;
  event(principalId: string, eventCode: string): Promise<BtcEvent | null>;
  revoke(tokenHash: string): Promise<void>;
  summary(eventCode: string): Promise<BtcSummary>;
}
export type BtcAuthorization = { principal: BtcSessionPrincipal; event: BtcEvent };

export function btcUnauthenticated() {
  return new AppError("NOT_AUTHENTICATED", 401, "Phiên BTC thiếu, đã hết hạn hoặc đã đăng xuất. Hãy đăng nhập lại bằng mã BTC được cấp.");
}
export function btcForbidden() {
  // Cùng một lỗi cho event không tồn tại, chưa phân công và thiếu quyền: không lộ event nào có thật.
  return new AppError("FORBIDDEN", 403, "Tài khoản BTC này không có quyền với sự kiện hoặc thao tác đã chọn.");
}
export async function exchangeBtcAccess(store: BtcAccessStore, input: unknown, previousToken: string | null) {
  const { principalId, accessSecret } = parseBtcAccess(input);
  const token = randomBytes(32).toString("hex");
  if (!await store.exchange(principalId, hashToken(accessSecret), hashToken(token), sessionHash(previousToken))) {
    throw new AppError("NOT_AUTHENTICATED", 401, "Chưa đăng nhập được. Kiểm tra mã BTC được cấp hoặc liên hệ người phụ trách bản thử.");
  }
  return token;
}
/** Guard dùng chung cho mọi API BTC (US-06…11): phiên trước, rồi membership/quyền của đúng event. */
export async function requireBtcPrincipal(store: BtcAccessStore, token: string | null) {
  const hash = sessionHash(token);
  const principal = hash ? await store.principal(hash) : null;
  if (!principal) throw btcUnauthenticated();
  return principal;
}
export async function authorizeBtc(store: BtcAccessStore, token: string | null, eventCode: string, permission: BtcPermission): Promise<BtcAuthorization> {
  const principal = await requireBtcPrincipal(store, token);
  const event = await store.event(principal.principalId, eventCode);
  if (!event || !event.permissions.includes(permission)) throw btcForbidden();
  return { principal, event };
}
export async function listBtcEvents(store: BtcAccessStore, token: string | null): Promise<BtcEventList> {
  const principal = await requireBtcPrincipal(store, token);
  return { principal: { displayName: principal.displayName, role: principal.role }, events: await store.events(principal.principalId) };
}
export async function getBtcWorkspace(store: BtcAccessStore, token: string | null, eventCode: string): Promise<BtcWorkspace> {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "read");
  return { principal: { displayName: principal.displayName, role: principal.role }, event };
}
/** Số liệu tổng quan chỉ sau khi guard xác nhận quyền `report` trên đúng event. */
export async function getBtcSummary(store: BtcAccessStore, token: string | null, eventCode: string): Promise<BtcSummary> {
  const { event } = await authorizeBtc(store, token, eventCode, "report");
  return store.summary(event.eventCode);
}
export async function logoutBtc(store: BtcAccessStore, token: string | null) {
  const hash = sessionHash(token);
  if (hash) await store.revoke(hash);
}
