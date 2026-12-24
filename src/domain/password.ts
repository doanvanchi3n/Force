import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { AppError } from "./registration";

const KEY_LENGTH = 64;

/** Băm mật khẩu bằng Node crypto.scrypt (không cần dependency ngoài). Định dạng: `scrypt$<saltHex>$<hashHex>`. */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(plain, salt, KEY_LENGTH).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

/** So sánh mật khẩu theo thời gian hằng (timingSafeEqual). Trả false nếu hash rỗng hoặc sai định dạng. */
export function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  if (!salt || !/^[0-9a-f]+$/i.test(hashHex) || hashHex.length !== KEY_LENGTH * 2) return false;
  try {
    const derived = scryptSync(plain, salt, KEY_LENGTH);
    const expected = Buffer.from(hashHex, "hex");
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function validatePassword(value: unknown, fieldName = "password"): string {
  if (typeof value !== "string" || value.includes("\0") || value.length < 6 || value.length > 128) {
    throw new AppError("VALIDATION", 422, "Mật khẩu phải từ 6 đến 128 ký tự.", {
      [fieldName]: "Nhập mật khẩu từ 6 đến 128 ký tự.",
    });
  }
  return value;
}
