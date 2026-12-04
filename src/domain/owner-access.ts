import type { CancelRegistrationInput } from "../contracts/owner-access";
import { AppError } from "./registration";

export function validRegistrationId(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9_223_372_036_854_775_807n;
}
export function ownerAccessCode(registrationId: string, secret: string) { return `${registrationId}.${secret}`; }
export function parseOwnerAccess(input: unknown) {
  const value = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>).accessCode : undefined;
  const code = typeof value === "string" ? value.trim() : "";
  const [registrationId, accessSecret, extra] = code.length <= 84 ? code.split(".") : [];
  if (!validRegistrationId(registrationId) || !/^[0-9a-f]{64}$/.test(accessSecret ?? "") || extra !== undefined) {
    throw new AppError("VALIDATION", 422, "Kiểm tra lại mã truy cập riêng.", { accessCode: "Nhập đầy đủ mã truy cập riêng đã lưu khi đăng ký." });
  }
  return { registrationId, accessSecret };
}
export function parseCancel(input: unknown): CancelRegistrationInput {
  const value = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : null;
  const version = value?.expectedVersion;
  const key = value?.requestKey;
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1 || version > 2_147_483_647
    || typeof key !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) {
    throw new AppError("VALIDATION", 422, "Lượt hủy không hợp lệ. Hãy đọc lại trạng thái rồi thử lại.");
  }
  return { expectedVersion: version, requestKey: key.toLowerCase() };
}
