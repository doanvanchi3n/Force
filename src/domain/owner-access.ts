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
