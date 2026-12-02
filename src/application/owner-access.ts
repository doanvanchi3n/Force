import { createHash, randomBytes } from "node:crypto";
import type { OwnRegistration } from "../contracts/owner-access";
import { parseOwnerAccess } from "../domain/owner-access";
import { AppError } from "../domain/registration";

export interface OwnerAccessStore {
  exchange(eventCode: string, registrationId: string, secretHash: string, tokenHash: string, previousTokenHash: string | null): Promise<boolean>;
  getOwn(eventCode: string, tokenHash: string): Promise<OwnRegistration | null>;
  revoke(eventCode: string, tokenHash: string): Promise<void>;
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
export async function logoutOwner(store: OwnerAccessStore, code: string, token: string | null) {
  const hash = sessionHash(token);
  if (hash) await store.revoke(code, hash);
}
