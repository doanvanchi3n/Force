import type { CreateRegistrationInput, ErrorCode, FieldErrors } from "../contracts/registration";

export class AppError extends Error {
  constructor(public code: ErrorCode, public status: number, message: string, public fieldErrors?: FieldErrors, public retryAfter?: number) { super(message); }
}
export function validateFields(input: { name?: unknown; email?: unknown }) {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/gu, " ") : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const fieldErrors: FieldErrors = {};
  if (name.includes("\0")) fieldErrors.name = "Tên có ký tự không hợp lệ.";
  else if ([...name].length < 2 || [...name].length > 80) fieldErrors.name = "Nhập tên từ 2 đến 80 ký tự.";
  // Dot-atom unquoted: giữ Unicode và +tag, không nhận dấu chấm rỗng hoặc ký tự cú pháp.
  const emailFormat = /^[\p{L}\p{N}\p{M}!#$%&'*+\-/=?^_`{|}~]+(?:\.[\p{L}\p{N}\p{M}!#$%&'*+\-/=?^_`{|}~]+)*@[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]*[\p{L}\p{N}\p{M}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]*[\p{L}\p{N}\p{M}])?)+$/u;
  if (email.length > 254 || !emailFormat.test(email)) fieldErrors.email = "Nhập địa chỉ email hợp lệ, tối đa 254 ký tự.";
  return { name, email, fieldErrors };
}
export function parseCreate(input: unknown): CreateRegistrationInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin.");
  const value = input as Record<string, unknown>;
  const { name, email, fieldErrors } = validateFields(value);
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin.", fieldErrors);
  if (typeof value.requestKey !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.requestKey)
      || typeof value.accessSecret !== "string" || !/^[0-9a-f]{64}$/.test(value.accessSecret)) {
    throw new AppError("VALIDATION", 422, "Lượt gửi không hợp lệ. Vui lòng tải lại khi chưa gửi đăng ký.");
  }
  return { name, email, requestKey: value.requestKey.toLowerCase(), accessSecret: value.accessSecret };
}
