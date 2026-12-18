import { BTC_PERMISSIONS, type BtcCheckInInput, type BtcEventInput, type BtcMembership, type BtcRegistrationQuery, type BtcPermission, type BtcRole, type BtcUndoCheckInInput, type BtcUserInput, type BtcUserUpdate } from "../contracts/btc-access";
import type { FieldErrors } from "../contracts/registration";
import { validRegistrationId } from "./owner-access";
import { AppError, validateFields } from "./registration";

export function isBtcPermission(value: unknown): value is BtcPermission {
  return typeof value === "string" && (BTC_PERMISSIONS as readonly string[]).includes(value);
}
const record = (input: unknown) => input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
function email(value: unknown) {
  // Dùng chung quy tắc email của đăng ký (chuẩn hóa chữ thường, tối đa 254).
  const { email: normalized, fieldErrors } = validateFields({ name: "BTC", email: value });
  return fieldErrors.email ? null : normalized;
}
export function parseBtcEmail(input: unknown) {
  const value = email(record(input).email);
  if (!value) throw new AppError("VALIDATION", 422, "Kiểm tra lại email.", { email: "Nhập email hợp lệ đã được cấp quyền BTC." });
  return value;
}
/** Tìm theo tên/email/mã (tối đa 80 ký tự) và lọc trạng thái; giá trị lạ bị bỏ qua thay vì báo lỗi. */
export function parseBtcRegistrationQuery(params: URLSearchParams): BtcRegistrationQuery {
  const q = (params.get("q") ?? "").trim().replace(/\s+/gu, " ").replace(/\0/g, "").slice(0, 80);
  const status = params.get("status");
  return { q, status: status === "registered" || status === "checked" || status === "cancelled" ? status : null };
}
/** Chuẩn hóa mã đối chiếu `FORCE-<số>` (tối thiểu 3 chữ số, tối đa bigint); sai định dạng → 422. */
export function parseBtcDisplayCode(value: unknown): string {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  const match = /^FORCE-(00[1-9]|0[1-9]\d|[1-9]\d{2,18})$/.exec(code);
  if (!match || BigInt(match[1]) > 9_223_372_036_854_775_807n) {
    throw new AppError("VALIDATION", 422, "Mã đăng ký không đúng định dạng (ví dụ FORCE-001).");
  }
  return code;
}
const CHECK_IN_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Kiểm tra payload check-in BTC (`registrationId` bigint dương, `expectedVersion` nguyên dương, `requestKey` UUID v4). */
export function parseBtcCheckIn(input: unknown): BtcCheckInInput {
  const value = record(input);
  const id = value.registrationId;
  const version = value.expectedVersion;
  const key = value.requestKey;
  if (!validRegistrationId(id)
    || typeof version !== "number" || !Number.isSafeInteger(version) || version < 1 || version > 2_147_483_647
    || typeof key !== "string" || !CHECK_IN_UUID.test(key)) {
    throw new AppError("VALIDATION", 422, "Lượt ghi nhận tham dự không hợp lệ. Hãy đọc lại hồ sơ rồi thử lại.");
  }
  return { registrationId: id, expectedVersion: version, requestKey: key.toLowerCase() };
}
/** Hoàn tác chỉ nhận lý do đã trim, 1–300 Unicode code point, và payload dùng chung của mutation BTC. */
export function parseBtcUndoCheckIn(input: unknown): BtcUndoCheckInInput {
  const value = record(input);
  if (typeof value.reason !== "string" || value.reason.includes("\0")) {
    throw new AppError("VALIDATION", 422, "Lý do hoàn tác không hợp lệ.", { reason: "Nhập lý do từ 1 đến 300 ký tự." });
  }
  const reasonValue = value.reason.trim();
  const reasonLength = [...reasonValue].length;
  if (!reasonValue || reasonLength > 300) {
    throw new AppError("VALIDATION", 422, "Lý do hoàn tác không hợp lệ.", { reason: "Nhập lý do từ 1 đến 300 ký tự." });
  }
  const base = parseBtcCheckIn(value);
  return { ...base, reason: reasonValue };
}
const text = (value: unknown) => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "";
const oneLine = (value: unknown) => text(value).replace(/\s+/gu, " ");
/** Giờ địa phương Asia/Ho_Chi_Minh (UTC+7, không đổi giờ mùa hè) → ISO UTC; null nếu sai định dạng/ngày không có thật. */
export function vnLocalToIso(value: unknown) {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value) : null;
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour - 7, minute));
  const back = new Date(date.getTime() + 7 * 3_600_000);
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day || hour > 23 || minute > 59) return null;
  return date.toISOString();
}
/** Mã đường dẫn từ tên: bỏ dấu tiếng Việt, chữ thường, gạch nối, tối đa 60 ký tự. */
export function eventSlug(name: string) {
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
  // "new" trùng đường dẫn trang tạo sự kiện.
  return !slug ? "su-kien" : slug === "new" ? "su-kien-new" : slug;
}
/** D-14: kiểm tra form tạo sự kiện. `now` để test; sự kiện mới phải bắt đầu trong tương lai. */
export function parseBtcEvent(input: unknown, now = Date.now()): BtcEventInput {
  const value = record(input);
  const name = oneLine(value.name), description = text(value.description), location = oneLine(value.location);
  const startsAt = vnLocalToIso(value.startsAt), endsAt = vnLocalToIso(value.endsAt);
  const fieldErrors: FieldErrors = {};
  if ([...name].length < 5 || [...name].length > 120) fieldErrors.name = "Nhập tên sự kiện từ 5 đến 120 ký tự.";
  if ([...description].length < 10 || [...description].length > 2000) fieldErrors.description = "Nhập mô tả từ 10 đến 2000 ký tự.";
  if ([...location].length < 3 || [...location].length > 160) fieldErrors.location = "Nhập địa điểm từ 3 đến 160 ký tự.";
  if (!startsAt) fieldErrors.startsAt = "Chọn ngày giờ bắt đầu.";
  else if (Date.parse(startsAt) <= now) fieldErrors.startsAt = "Thời gian bắt đầu phải ở tương lai.";
  if (!endsAt) fieldErrors.endsAt = "Chọn ngày giờ kết thúc.";
  else if (startsAt && Date.parse(endsAt) <= Date.parse(startsAt)) fieldErrors.endsAt = "Kết thúc phải sau thời gian bắt đầu.";
  else if (startsAt && Date.parse(endsAt) - Date.parse(startsAt) > 14 * 86_400_000) fieldErrors.endsAt = "Sự kiện kéo dài tối đa 14 ngày.";
  if (typeof value.acceptingRegistrations !== "boolean") fieldErrors.acceptingRegistrations = "Chọn có mở đăng ký ngay hay không.";
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin sự kiện.", fieldErrors);
  return { name, description, location, startsAt: startsAt!, endsAt: endsAt!, acceptingRegistrations: value.acceptingRegistrations as boolean };
}
export function parseBtcOtp(input: unknown) {
  const value = email(record(input).email);
  const raw = record(input).code;
  const code = typeof raw === "string" ? raw.replace(/\s+/g, "") : "";
  if (!value) throw new AppError("VALIDATION", 422, "Kiểm tra lại email.", { email: "Nhập email hợp lệ đã được cấp quyền BTC." });
  if (!/^\d{6}$/.test(code)) throw new AppError("VALIDATION", 422, "Kiểm tra lại mã xác nhận.", { code: "Nhập đủ 6 chữ số trong email." });
  return { email: value, code };
}
function memberships(value: unknown, role: BtcRole): BtcMembership[] | null {
  if (role === "admin") return [];
  if (!Array.isArray(value) || value.length > 200) return null;
  const seen = new Set<string>();
  const result: BtcMembership[] = [];
  for (const item of value) {
    const row = record(item);
    if (typeof row.eventCode !== "string" || !/^[a-z0-9-]{1,80}$/.test(row.eventCode) || seen.has(row.eventCode)) return null;
    if (!Array.isArray(row.permissions) || !row.permissions.every(isBtcPermission)) return null;
    seen.add(row.eventCode);
    const permissions = BTC_PERMISSIONS.filter((permission) => permission === "read" || (row.permissions as string[]).includes(permission));
    result.push({ eventCode: row.eventCode, permissions });
  }
  return result;
}
function common(value: Record<string, unknown>) {
  const displayName = typeof value.displayName === "string" ? value.displayName.trim().replace(/\s+/gu, " ") : "";
  const role: BtcRole | null = value.role === "admin" || value.role === "member" ? value.role : null;
  const fieldErrors: FieldErrors = {};
  if ([...displayName].length < 2 || [...displayName].length > 80 || displayName.includes("\0")) fieldErrors.displayName = "Nhập tên từ 2 đến 80 ký tự.";
  if (!role) fieldErrors.role = "Chọn vai trò.";
  const list = role ? memberships(value.memberships, role) : [];
  if (!list) fieldErrors.memberships = "Phân công sự kiện không hợp lệ.";
  return { displayName, role: (role ?? "member") as BtcRole, memberships: list ?? [], fieldErrors };
}
export function parseBtcUser(input: unknown): BtcUserInput {
  const value = record(input);
  const parsed = common(value);
  const normalized = email(value.email);
  if (!normalized) parsed.fieldErrors.email = "Nhập email hợp lệ, tối đa 254 ký tự.";
  if (Object.keys(parsed.fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin người dùng.", parsed.fieldErrors);
  return { email: normalized!, displayName: parsed.displayName, role: parsed.role, memberships: parsed.memberships };
}
export function parseBtcUserUpdate(input: unknown): BtcUserUpdate {
  const value = record(input);
  const parsed = common(value);
  if (typeof value.disabled !== "boolean") parsed.fieldErrors.disabled = "Trạng thái không hợp lệ.";
  if (Object.keys(parsed.fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin người dùng.", parsed.fieldErrors);
  return { displayName: parsed.displayName, role: parsed.role, disabled: value.disabled as boolean, memberships: parsed.memberships };
}
