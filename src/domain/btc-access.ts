import { BTC_PERMISSIONS, type BtcPermission } from "../contracts/btc-access";
import { validRegistrationId } from "./owner-access";
import { AppError } from "./registration";

export function isBtcPermission(value: unknown): value is BtcPermission {
  return typeof value === "string" && (BTC_PERMISSIONS as readonly string[]).includes(value);
}
export function parseBtcAccess(input: unknown) {
  const value = input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>).accessCode : undefined;
  const code = typeof value === "string" ? value.trim() : "";
  const [principalId, accessSecret, extra] = code.length <= 84 ? code.split(".") : [];
  if (!validRegistrationId(principalId) || !/^[0-9a-f]{64}$/.test(accessSecret ?? "") || extra !== undefined) {
    throw new AppError("VALIDATION", 422, "Kiểm tra lại mã truy cập BTC.", { accessCode: "Nhập đầy đủ mã BTC được cấp: số, dấu chấm và phần bí mật." });
  }
  return { principalId, accessSecret };
}
