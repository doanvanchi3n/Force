import { createHash, randomBytes } from "node:crypto";
import type { CancelRegistrationInput, CancelResult, OwnRegistration } from "../contracts/owner-access";
import { parseCancel, parseOwnerAccess } from "../domain/owner-access";
import { AppError } from "../domain/registration";

export type CancelCommand = CancelRegistrationInput & { requestId: string };
export interface OwnerAccessStore {
  exchange(eventCode: string, registrationId: string, secretHash: string, tokenHash: string, previousTokenHash: string | null): Promise<boolean>;
  getOwn(eventCode: string, tokenHash: string): Promise<OwnRegistration | null>;
  revoke(eventCode: string, tokenHash: string): Promise<void>;
  /** null khi phiên không hợp lệ cho event; còn lại trả kết quả hoặc ném STATE_CONFLICT. */
  cancel(eventCode: string, tokenHash: string, command: CancelCommand, fingerprint: (eventId: string, registrationId: string) => string): Promise<CancelResult | null>;
}
export function cancelFingerprint(command: CancelRegistrationInput, eventId: string, registrationId: string) {
  return createHash("sha256").update(JSON.stringify({ command: "cancel", eventId, registrationId, expectedVersion: command.expectedVersion })).digest("hex");
}
export function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function sessionHash(token: string | null) { return token && /^[0-9a-f]{64}$/.test(token) ? hashToken(token) : null; }
export function unauthenticated() { return new AppError("NOT_AUTHENTICATED", 401, "Chưa có quyền truy cập hợp lệ. Hãy nhập lại mã riêng đã lưu; nếu mất mã, liên hệ người phụ trách bản thử. Hiện chưa hỗ trợ cấp lại mã."); }
export async function exchangeOwnerAccess(store: OwnerAccessStore, code: string, input: unknown, previousToken: string | null) {
  const { registrationId, accessSecret } = parseOwnerAccess(input);
  const token = randomBytes(32).toString("hex");
  if (!await store.exchange(code, registrationId, hashToken(accessSecret), hashToken(token), sessionHash(previousToken))) throw unauthenticated();
  return token;
}
export async function getOwnRegistration(store: OwnerAccessStore, code: string, token: string | null) {
  const hash = sessionHash(token);
  if (!hash) throw unauthenticated();
  const registration = await store.getOwn(code, hash);
  if (!registration) throw unauthenticated();
  return registration;
}
export async function cancelOwnRegistration(store: OwnerAccessStore, code: string, token: string | null, input: unknown, requestId: string) {
  const hash = sessionHash(token);
  if (!hash) throw unauthenticated();
  const command = parseCancel(input);
  const result = await store.cancel(code, hash, { ...command, requestId }, (eventId, registrationId) => cancelFingerprint(command, eventId, registrationId));
  if (!result) throw unauthenticated();
  return result;
}
export async function logoutOwner(store: OwnerAccessStore, code: string, token: string | null) {
  const hash = sessionHash(token);
  if (hash) await store.revoke(code, hash);
}
