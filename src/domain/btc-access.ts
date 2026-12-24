import {
  BTC_PERMISSIONS,
  type BtcEventInput,
  type BtcEventPatch,
  type BtcMembership,
  type BtcPermission,
  type BtcRegistrationQuery,
  type BtcRegistrationStatus,
  type BtcRole,
  type BtcUserInput,
  type BtcUserUpdate,
} from "../contracts/btc-access";
import type {
  EventAgendaItem,
  EventFormat,
  EventGuest,
  EventQuestion,
  EventSession,
  FieldErrors,
} from "../contracts/registration";
import { sanitizeCompetitionConfig } from "./competition";
import { AppError, validateFields } from "./registration";

function validatePassword(value: unknown, fieldName = "password"): string {
  if (typeof value !== "string" || value.includes("\0") || value.length < 6 || value.length > 128) {
    throw new AppError("VALIDATION", 422, "Mật khẩu phải từ 6 đến 128 ký tự.", {
      [fieldName]: "Nhập mật khẩu từ 6 đến 128 ký tự.",
    });
  }
  return value;
}

export function isBtcPermission(value: unknown): value is BtcPermission {
  return typeof value === "string" && (BTC_PERMISSIONS as readonly string[]).includes(value);
}

export function isBtcRole(value: unknown): value is BtcRole {
  return value === "admin" || value === "organizer" || value === "member" || value === "participant";
}

const VALID_REG_STATUSES = new Set<BtcRegistrationStatus>([
  "pending_approval",
  "registered",
  "waitlisted",
  "checked",
  "cancelled",
  "rejected",
]);

const record = (input: unknown) =>
  input && typeof input === "object" && !Array.isArray(input) ? (input as Record<string, unknown>) : {};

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
  return { q, status: status && VALID_REG_STATUSES.has(status as BtcRegistrationStatus) ? (status as BtcRegistrationStatus) : null };
}

const text = (value: unknown) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim() : "");
const oneLine = (value: unknown) => text(value).replace(/\s+/gu, " ");

/** Giờ địa phương Asia/Ho_Chi_Minh (UTC+7, không đổi giờ mùa hè) → ISO UTC; null nếu sai định dạng/ngày không có thật. */
export function vnLocalToIso(value: unknown) {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value) : null;
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour - 7, minute));
  const back = new Date(date.getTime() + 7 * 3_600_000);
  if (
    back.getUTCFullYear() !== year ||
    back.getUTCMonth() !== month - 1 ||
    back.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59
  ) {
    return null;
  }
  return date.toISOString();
}

function isoOrVnLocalToIso(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const vn = vnLocalToIso(value.trim());
  if (vn) return vn;
  const parsed = Date.parse(value.trim());
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

/** Mã đường dẫn từ tên: bỏ dấu tiếng Việt, chữ thường, gạch nối, tối đa 60 ký tự. */
export function eventSlug(name: string) {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  // "new" trùng đường dẫn trang tạo sự kiện.
  return !slug ? "su-kien" : slug === "new" ? "su-kien-new" : slug;
}

function sanitizeGuests(raw: unknown): EventGuest[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.slice(0, 50).flatMap((g, idx): EventGuest[] => {
    const r = record(g);
    const name = oneLine(r.name);
    if (!name) return [];
    const role: EventGuest["role"] =
      r.role === "Diễn giả" || r.role === "Khách mời" || r.role === "MC" || r.role === "Giám khảo" ? r.role : "Khách mời";
    const status: EventGuest["status"] =
      r.status === "invited" || r.status === "confirmed" || r.status === "declined" ? r.status : "invited";
    return [{
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 40) : `g-${idx + 1}`,
      name: name.slice(0, 80),
      title: oneLine(r.title).slice(0, 80),
      org: oneLine(r.org).slice(0, 100),
      role,
      status,
      ...(typeof r.email === "string" && r.email.trim() ? { email: oneLine(r.email).slice(0, 254) } : {}),
      ...(typeof r.bio === "string" && r.bio.trim() ? { bio: text(r.bio).slice(0, 400) } : {}),
    }];
  });
}

function sanitizeAgenda(raw: unknown): EventAgendaItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.slice(0, 50).flatMap((a, idx): EventAgendaItem[] => {
    const r = record(a);
    const title = oneLine(r.title);
    if (!title) return [];
    return [{
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 40) : `a-${idx + 1}`,
      start: oneLine(r.start).slice(0, 20),
      end: oneLine(r.end).slice(0, 20),
      title: title.slice(0, 120),
      ...(typeof r.note === "string" && r.note.trim() ? { note: oneLine(r.note).slice(0, 200) } : {}),
    }];
  });
}

function sanitizeQuestions(raw: unknown): EventQuestion[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.slice(0, 20).flatMap((q, idx): EventQuestion[] => {
    const r = record(q);
    const label = oneLine(r.label);
    if (!label) return [];
    const type: EventQuestion["type"] =
      r.type === "text" || r.type === "textarea" || r.type === "select" || r.type === "checkbox" ? r.type : "text";
    const options = Array.isArray(r.options)
      ? r.options.filter((o): o is string => typeof o === "string").map((o) => oneLine(o)).filter(Boolean).slice(0, 20)
      : undefined;
    return [{
      id: typeof r.id === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(r.id) ? r.id : `q_${idx + 1}`,
      label: label.slice(0, 120),
      type,
      required: Boolean(r.required),
      ...(options && options.length ? { options } : {}),
      ...(typeof r.placeholder === "string" && r.placeholder.trim() ? { placeholder: oneLine(r.placeholder).slice(0, 100) } : {}),
    }];
  });
}

function sanitizeSessions(raw: unknown): EventSession[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.slice(0, 20).flatMap((s, idx): EventSession[] => {
    const r = record(s);
    const name = oneLine(r.name);
    if (!name) return [];
    return [{
      id: typeof r.id === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(r.id) ? r.id : `s_${idx + 1}`,
      name: name.slice(0, 80),
      ...(typeof r.startsAt === "string" && r.startsAt.trim() ? { startsAt: oneLine(r.startsAt).slice(0, 40) } : {}),
      ...(typeof r.endsAt === "string" && r.endsAt.trim() ? { endsAt: oneLine(r.endsAt).slice(0, 40) } : {}),
    }];
  });
}

function parseOptionalEventMeta(value: Record<string, unknown>, fieldErrors: FieldErrors): Partial<BtcEventInput> {
  const out: Partial<BtcEventInput> = {};
  if (typeof value.summary === "string") out.summary = oneLine(value.summary).slice(0, 280);
  if (typeof value.category === "string" && oneLine(value.category)) out.category = oneLine(value.category).slice(0, 40);
  if (value.format === "offline" || value.format === "online" || value.format === "hybrid") out.format = value.format as EventFormat;
  if (typeof value.coverTone === "number" && Number.isInteger(value.coverTone) && value.coverTone >= 0 && value.coverTone <= 10) {
    out.coverTone = value.coverTone;
  }
  if (typeof value.address === "string") out.address = oneLine(value.address).slice(0, 200);
  if (typeof value.onlineUrl === "string") {
    const u = value.onlineUrl.trim();
    if (u && !/^https?:\/\//i.test(u)) fieldErrors.onlineUrl = "Link trực tuyến phải bắt đầu bằng http:// hoặc https://.";
    else out.onlineUrl = u.slice(0, 300);
  }
  if (value.capacity === null) out.capacity = null;
  else if (value.capacity !== undefined && value.capacity !== "") {
    const cap = Number(value.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 100_000) fieldErrors.capacity = "Sức chứa phải là số nguyên dương (1–100.000).";
    else out.capacity = cap;
  }
  if (value.registrationDeadline === null || value.registrationDeadline === "") out.registrationDeadline = null;
  else if (value.registrationDeadline !== undefined) {
    const dl = isoOrVnLocalToIso(value.registrationDeadline);
    if (!dl) fieldErrors.registrationDeadline = "Hạn đăng ký không hợp lệ.";
    else out.registrationDeadline = dl;
  }
  if (typeof value.published === "boolean") out.published = value.published;
  if (typeof value.audience === "string") out.audience = oneLine(value.audience).slice(0, 120);
  if (typeof value.organizerName === "string") out.organizerName = oneLine(value.organizerName).slice(0, 120);
  if (typeof value.contactName === "string") out.contactName = oneLine(value.contactName).slice(0, 80);
  if (typeof value.contactEmail === "string") out.contactEmail = oneLine(value.contactEmail).slice(0, 254);
  if (typeof value.contactPhone === "string") out.contactPhone = oneLine(value.contactPhone).slice(0, 30);
  if (Array.isArray(value.tags)) {
    out.tags = value.tags.filter((t): t is string => typeof t === "string").map((t) => oneLine(t)).filter(Boolean).slice(0, 10);
  }
  const guests = sanitizeGuests(value.guests);
  if (guests) out.guests = guests;
  const agenda = sanitizeAgenda(value.agenda);
  if (agenda) out.agenda = agenda;
  const customQuestions = sanitizeQuestions(value.customQuestions);
  if (customQuestions) out.customQuestions = customQuestions;
  if (typeof value.requireApproval === "boolean") out.requireApproval = value.requireApproval;
  if (typeof value.waitlistEnabled === "boolean") out.waitlistEnabled = value.waitlistEnabled;
  if (typeof value.teamMode === "boolean") out.teamMode = value.teamMode;
  if (typeof value.teamMin === "number" && Number.isInteger(value.teamMin) && value.teamMin >= 1 && value.teamMin <= 10) {
    out.teamMin = value.teamMin;
  }
  if (typeof value.teamMax === "number" && Number.isInteger(value.teamMax) && value.teamMax >= 1 && value.teamMax <= 20) {
    out.teamMax = value.teamMax;
  }
  const sessions = sanitizeSessions(value.sessions);
  if (sessions) out.sessions = sessions;
  if (value.clubSlug === null) out.clubSlug = null;
  else if (typeof value.clubSlug === "string" && value.clubSlug.trim()) out.clubSlug = oneLine(value.clubSlug).slice(0, 80);
  if (value.visibility === "public" || value.visibility === "unlisted") out.visibility = value.visibility;
  if (typeof value.certificateEnabled === "boolean") out.certificateEnabled = value.certificateEnabled;
  if (value.recurrenceRule === null || value.recurrenceRule === "") out.recurrenceRule = null;
  else if (value.recurrenceRule === "weekly" || value.recurrenceRule === "monthly" || value.recurrenceRule === "biweekly") {
    out.recurrenceRule = value.recurrenceRule;
  }
  if (Array.isArray(value.materials)) {
    out.materials = value.materials
      .slice(0, 10)
      .flatMap((m) => {
        const mr = record(m);
        const title = oneLine(mr.title).slice(0, 80);
        const url = typeof mr.url === "string" ? mr.url.trim().slice(0, 300) : "";
        return title && /^https?:\/\//i.test(url) ? [{ title, url }] : [];
      });
  }
  if (typeof value.policyTitle === "string") {
    out.policyTitle = oneLine(value.policyTitle).slice(0, 160);
  }
  if (typeof value.policyContent === "string") {
    out.policyContent = text(value.policyContent).slice(0, 10_000);
  }
  if (value.competitionConfig === null) {
    out.competitionConfig = null;
  } else if (value.competitionConfig !== undefined) {
    const comp = sanitizeCompetitionConfig(value.competitionConfig);
    out.competitionConfig = comp;
    if (comp?.enabled) {
      if (comp.participationMode === "team") out.teamMode = true;
      else out.teamMode = false;
    }
  }
  return out;
}

/** D-14 + Mảng 1/2/4: kiểm tra form tạo sự kiện. `now` để test; sự kiện mới phải bắt đầu trong tương lai. */
export function parseBtcEvent(input: unknown, now = Date.now()): BtcEventInput {
  const value = record(input);
  const name = oneLine(value.name);
  const description = text(value.description);
  const location = oneLine(value.location);
  const startsAt = vnLocalToIso(value.startsAt);
  const endsAt = vnLocalToIso(value.endsAt);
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
  const meta = parseOptionalEventMeta(value, fieldErrors);
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin sự kiện.", fieldErrors);
  return {
    name,
    description,
    location,
    startsAt: startsAt!,
    endsAt: endsAt!,
    acceptingRegistrations: value.acceptingRegistrations as boolean,
    ...meta,
  };
}

export function parseBtcEventPatch(input: unknown): BtcEventPatch {
  const value = record(input);
  const fieldErrors: FieldErrors = {};
  const patch: BtcEventPatch = parseOptionalEventMeta(value, fieldErrors);
  if (value.name !== undefined) {
    const name = oneLine(value.name);
    if ([...name].length < 5 || [...name].length > 120) fieldErrors.name = "Nhập tên sự kiện từ 5 đến 120 ký tự.";
    else patch.name = name;
  }
  if (value.description !== undefined) {
    const description = text(value.description);
    if ([...description].length < 10 || [...description].length > 2000) fieldErrors.description = "Nhập mô tả từ 10 đến 2000 ký tự.";
    else patch.description = description;
  }
  if (value.location !== undefined) {
    const location = oneLine(value.location);
    if ([...location].length < 3 || [...location].length > 160) fieldErrors.location = "Nhập địa điểm từ 3 đến 160 ký tự.";
    else patch.location = location;
  }
  if (value.startsAt !== undefined) {
    const startsAt = isoOrVnLocalToIso(value.startsAt);
    if (!startsAt) fieldErrors.startsAt = "Thời gian bắt đầu không hợp lệ.";
    else patch.startsAt = startsAt;
  }
  if (value.endsAt !== undefined) {
    const endsAt = isoOrVnLocalToIso(value.endsAt);
    if (!endsAt) fieldErrors.endsAt = "Thời gian kết thúc không hợp lệ.";
    else patch.endsAt = endsAt;
  }
  if (patch.startsAt && patch.endsAt && Date.parse(patch.endsAt) <= Date.parse(patch.startsAt)) {
    fieldErrors.endsAt = "Kết thúc phải sau thời gian bắt đầu.";
  }
  if (typeof value.acceptingRegistrations === "boolean") patch.acceptingRegistrations = value.acceptingRegistrations;
  if (typeof value.cancelled === "boolean") patch.cancelled = value.cancelled;
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin cập nhật sự kiện.", fieldErrors);
  return patch;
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
  if (role === "admin" || role === "participant") return [];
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
  const role: BtcRole | null = isBtcRole(value.role) ? value.role : null;
  const fieldErrors: FieldErrors = {};
  if ([...displayName].length < 2 || [...displayName].length > 80 || displayName.includes("\0")) {
    fieldErrors.displayName = "Nhập tên từ 2 đến 80 ký tự.";
  }
  if (!role) fieldErrors.role = "Chọn vai trò.";
  const list = role ? memberships(value.memberships, role) : [];
  if (!list) fieldErrors.memberships = "Phân công sự kiện không hợp lệ.";
  return { displayName, role: (role ?? "member") as BtcRole, memberships: list ?? [], fieldErrors };
}

function parseClubMemberships(value: unknown, role: BtcRole): { clubSlug: string; clubRole: "lead" | "coordinator" | "staff" }[] | undefined {
  if (value === undefined) return undefined;
  if (role === "admin") return [];
  if (!Array.isArray(value) || value.length > 50) return undefined;
  const seen = new Set<string>();
  const out: { clubSlug: string; clubRole: "lead" | "coordinator" | "staff" }[] = [];
  for (const item of value) {
    const r = record(item);
    if (typeof r.clubSlug !== "string" || !/^[a-z0-9-]{1,80}$/.test(r.clubSlug) || seen.has(r.clubSlug)) continue;
    seen.add(r.clubSlug);
    const clubRole = r.clubRole === "lead" ? "lead" : r.clubRole === "coordinator" ? "coordinator" : "staff";
    out.push({ clubSlug: r.clubSlug, clubRole });
  }
  return out;
}

export function parseBtcUser(input: unknown): BtcUserInput {
  const value = record(input);
  const parsed = common(value);
  const normalized = email(value.email);
  if (!normalized) parsed.fieldErrors.email = "Nhập email hợp lệ, tối đa 254 ký tự.";
  let password: string | undefined;
  if (typeof value.password === "string" && value.password.trim().length > 0) {
    if (value.password.includes("\0") || value.password.length < 6 || value.password.length > 128) {
      parsed.fieldErrors.password = "Mật khẩu phải từ 6 đến 128 ký tự.";
    } else {
      password = value.password;
    }
  }
  if (Object.keys(parsed.fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin người dùng.", parsed.fieldErrors);
  const clubMemberships = parseClubMemberships(value.clubMemberships, parsed.role);
  return {
    email: normalized!,
    displayName: parsed.displayName,
    role: parsed.role,
    memberships: parsed.memberships,
    ...(clubMemberships !== undefined ? { clubMemberships } : {}),
    ...(password ? { password } : {}),
  };
}

export function parseBtcUserUpdate(input: unknown): BtcUserUpdate {
  const value = record(input);
  const parsed = common(value);
  if (typeof value.disabled !== "boolean") parsed.fieldErrors.disabled = "Trạng thái không hợp lệ.";
  let password: string | undefined;
  if (typeof value.password === "string" && value.password.trim().length > 0) {
    if (value.password.includes("\0") || value.password.length < 6 || value.password.length > 128) {
      parsed.fieldErrors.password = "Mật khẩu phải từ 6 đến 128 ký tự.";
    } else {
      password = value.password;
    }
  }
  if (Object.keys(parsed.fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin người dùng.", parsed.fieldErrors);
  const clubMemberships = parseClubMemberships(value.clubMemberships, parsed.role);
  return {
    displayName: parsed.displayName,
    role: parsed.role,
    disabled: value.disabled as boolean,
    memberships: parsed.memberships,
    ...(clubMemberships !== undefined ? { clubMemberships } : {}),
    ...(password ? { password } : {}),
  };
}

export function parseRegisterInput(input: unknown): { displayName: string; email: string; password: string } {
  const value = record(input);
  const displayName = oneLine(value.displayName);
  const normalized = email(value.email);
  const fieldErrors: FieldErrors = {};
  if ([...displayName].length < 2 || [...displayName].length > 80) {
    fieldErrors.displayName = "Nhập họ và tên từ 2 đến 80 ký tự.";
  }
  if (!normalized) fieldErrors.email = "Nhập địa chỉ email hợp lệ.";
  let password = "";
  try {
    password = validatePassword(value.password, "password");
  } catch (err) {
    if (err instanceof AppError && err.fieldErrors?.password) fieldErrors.password = err.fieldErrors.password;
    else fieldErrors.password = "Mật khẩu phải từ 6 đến 128 ký tự.";
  }
  if (value.confirmPassword !== undefined && value.confirmPassword !== value.password) {
    fieldErrors.confirmPassword = "Mật khẩu nhập lại không khớp.";
  }
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin đăng ký.", fieldErrors);
  return { displayName, email: normalized!, password };
}

export function parsePasswordLoginInput(input: unknown): { email: string; password: string } {
  const value = record(input);
  const normalized = email(value.email);
  const password = typeof value.password === "string" ? value.password : "";
  const fieldErrors: FieldErrors = {};
  if (!normalized) fieldErrors.email = "Nhập địa chỉ email hợp lệ.";
  if (!password || password.includes("\0") || password.length > 128) fieldErrors.password = "Nhập mật khẩu của bạn.";
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại email và mật khẩu.", fieldErrors);
  return { email: normalized!, password };
}

export function parseResetPasswordInput(input: unknown): { email: string; code: string; newPassword: string } {
  const { email: normalized, code } = parseBtcOtp(input);
  const value = record(input);
  const newPassword = validatePassword(value.newPassword, "newPassword");
  return { email: normalized, code, newPassword };
}

export function parseChangePasswordInput(input: unknown): { currentPassword: string; newPassword: string } {
  const value = record(input);
  const currentPassword = typeof value.currentPassword === "string" ? value.currentPassword : "";
  const newPassword = validatePassword(value.newPassword, "newPassword");
  if (value.confirmPassword !== undefined && value.confirmPassword !== value.newPassword) {
    throw new AppError("VALIDATION", 422, "Mật khẩu nhập lại không khớp.", {
      confirmPassword: "Mật khẩu nhập lại không khớp.",
    });
  }
  return { currentPassword, newPassword };
}

export function parseUserProfileUpdate(input: unknown) {
  const value = record(input);
  const displayName = oneLine(value.displayName);
  const phone = oneLine(value.phone).slice(0, 30);
  const studentId = oneLine(value.studentId).slice(0, 30);
  const faculty = oneLine(value.faculty).slice(0, 100);
  const privacyHideEmail = typeof value.privacyHideEmail === "boolean" ? value.privacyHideEmail : undefined;
  const interests = Array.isArray(value.interests)
    ? value.interests.filter((x): x is string => typeof x === "string").map((x) => oneLine(x).slice(0, 40)).filter(Boolean).slice(0, 10)
    : undefined;
  if ([...displayName].length < 2 || [...displayName].length > 80) {
    throw new AppError("VALIDATION", 422, "Kiểm tra lại họ tên.", { displayName: "Nhập họ tên từ 2 đến 80 ký tự." });
  }
  return {
    displayName,
    phone,
    studentId,
    faculty,
    ...(privacyHideEmail !== undefined ? { privacyHideEmail } : {}),
    ...(interests !== undefined ? { interests } : {}),
  };
}

export function parseDiscussionQuestion(input: unknown): string {
  const q = text(record(input).question).slice(0, 600);
  if ([...q].length < 3) {
    throw new AppError("VALIDATION", 422, "Nhập câu hỏi từ 3 đến 600 ký tự.");
  }
  return q;
}

export function parseDiscussionAnswer(input: unknown): { discussionId: string; answer: string } {
  const r = record(input);
  const discussionId = String(r.discussionId ?? "").trim();
  const answer = text(r.answer).slice(0, 1000);
  if (!/^[1-9]\d{0,18}$/.test(discussionId)) throw new AppError("VALIDATION", 422, "Mã câu hỏi không hợp lệ.");
  if ([...answer].length < 2) throw new AppError("VALIDATION", 422, "Nhập câu trả lời tối thiểu 2 ký tự.");
  return { discussionId, answer };
}

export function parseViolationReport(input: unknown): string {
  const reason = text(record(input).reason).slice(0, 600);
  if ([...reason].length < 5) {
    throw new AppError("VALIDATION", 422, "Vui lòng mô tả lý do báo cáo (tối thiểu 5 ký tự).");
  }
  return reason;
}

export function parseClubMemberInvite(input: unknown): { email: string; clubRole: "lead" | "coordinator" | "staff" } {
  const r = record(input);
  const normalized = email(r.email);
  if (!normalized) throw new AppError("VALIDATION", 422, "Nhập địa chỉ email hợp lệ.", { email: "Email không hợp lệ." });
  const clubRole = r.clubRole === "lead" ? "lead" : r.clubRole === "coordinator" ? "coordinator" : "staff";
  return { email: normalized, clubRole };
}

export function parseClubProfileUpdate(input: unknown) {
  const r = record(input);
  const name = oneLine(r.name);
  const tagline = oneLine(r.tagline).slice(0, 160);
  const description = text(r.description).slice(0, 2000);
  const category = oneLine(r.category).slice(0, 60) || "Kỹ năng";
  const contactEmail = email(r.contactEmail) ?? "";
  const coverTone = typeof r.coverTone === "number" && Number.isInteger(r.coverTone) ? Math.max(0, Math.min(5, r.coverTone)) : 0;
  if ([...name].length < 2 || [...name].length > 100) {
    throw new AppError("VALIDATION", 422, "Tên CLB phải từ 2 đến 100 ký tự.", { clubName: "Tên CLB từ 2 đến 100 ký tự." });
  }
  return { name, tagline, description, category, contactEmail, coverTone };
}

export function parseSystemAnnouncement(input: unknown): {
  title: string;
  message: string;
  targetRole: "all" | "participant" | "club";
} {
  const r = record(input);
  const title = oneLine(r.title).slice(0, 120);
  const message = text(r.message).slice(0, 500);
  const targetRole = r.targetRole === "participant" || r.targetRole === "club" ? r.targetRole : "all";
  if ([...title].length < 3 || [...message].length < 5) {
    throw new AppError("VALIDATION", 422, "Nhập tiêu đề (≥3 ký tự) và nội dung thông báo (≥5 ký tự).");
  }
  return { title, message, targetRole };
}

export function parseCategoryInput(input: unknown): {
  name: string;
  slug: string;
  icon: string;
  sortOrder: number;
} {
  const r = record(input);
  const name = oneLine(r.name).slice(0, 40);
  if ([...name].length < 2) throw new AppError("VALIDATION", 422, "Tên danh mục phải từ 2 đến 40 ký tự.");
  const slug = eventSlug(typeof r.slug === "string" && r.slug.trim() ? r.slug : name).slice(0, 60);
  const icon = oneLine(r.icon).slice(0, 8) || "📅";
  const sortOrder = typeof r.sortOrder === "number" && Number.isInteger(r.sortOrder) ? Math.max(0, Math.min(999, r.sortOrder)) : 10;
  return { name, slug, icon, sortOrder };
}

export function parseFeedbackInput(input: unknown) {
  const value = record(input);
  const rating = Number(value.rating);
  const comment = text(value.comment).slice(0, 1000);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError("VALIDATION", 422, "Chọn mức đánh giá từ 1 đến 5 sao.", { rating: "Đánh giá từ 1 đến 5 sao." });
  }
  return { rating, comment };
}

export function parseBroadcastInput(input: unknown) {
  const value = record(input);
  const subject = oneLine(value.subject);
  const body = text(value.body);
  const fieldErrors: FieldErrors = {};
  if ([...subject].length < 3 || [...subject].length > 150) fieldErrors.subject = "Nhập tiêu đề từ 3 đến 150 ký tự.";
  if ([...body].length < 10 || [...body].length > 3000) fieldErrors.body = "Nhập nội dung từ 10 đến 3000 ký tự.";
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại nội dung thông báo.", fieldErrors);
  return { subject, body };
}

export function parseEventTeamMutation(input: unknown): {
  action: "upsert" | "remove";
  email: string;
  permissions: BtcPermission[];
} {
  const value = record(input);
  const normalized = email(value.email);
  if (!normalized) throw new AppError("VALIDATION", 422, "Kiểm tra lại email thành viên.", { email: "Nhập email hợp lệ." });
  const action = value.action === "remove" ? "remove" : "upsert";
  if (action === "remove") return { action, email: normalized, permissions: [] };
  if (!Array.isArray(value.permissions) || !value.permissions.every(isBtcPermission)) {
    throw new AppError("VALIDATION", 422, "Quyền không hợp lệ.", { memberships: "Chọn ít nhất quyền Xem danh sách." });
  }
  const permissions = BTC_PERMISSIONS.filter((p) => p === "read" || (value.permissions as string[]).includes(p));
  return { action, email: normalized, permissions };
}

const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const regIdRe = /^[1-9]\d{0,18}$/;

export function parseCheckInCommand(input: unknown): {
  registrationId: string;
  expectedVersion: number;
  requestKey: string;
  sessionId: string | null;
  mode: "check_in" | "check_out";
} {
  const value = record(input);
  if (
    typeof value.registrationId !== "string" ||
    !regIdRe.test(value.registrationId) ||
    typeof value.expectedVersion !== "number" ||
    !Number.isSafeInteger(value.expectedVersion) ||
    value.expectedVersion < 1 ||
    typeof value.requestKey !== "string" ||
    !uuidRe.test(value.requestKey)
  ) {
    throw new AppError("VALIDATION", 422, "Lượt check-in không hợp lệ. Hãy đọc lại danh sách rồi thử lại.");
  }
  const sessionId = typeof value.sessionId === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(value.sessionId) ? value.sessionId : null;
  const mode = value.mode === "check_out" ? "check_out" : "check_in";
  return {
    registrationId: value.registrationId,
    expectedVersion: value.expectedVersion,
    requestKey: value.requestKey.toLowerCase(),
    sessionId,
    mode,
  };
}

export function parseUndoCheckInCommand(input: unknown): {
  registrationId: string;
  expectedVersion: number;
  requestKey: string;
  reason: string;
} {
  const value = record(input);
  const reason = oneLine(value.reason);
  if (
    typeof value.registrationId !== "string" ||
    !regIdRe.test(value.registrationId) ||
    typeof value.expectedVersion !== "number" ||
    !Number.isSafeInteger(value.expectedVersion) ||
    value.expectedVersion < 1 ||
    typeof value.requestKey !== "string" ||
    !uuidRe.test(value.requestKey)
  ) {
    throw new AppError("VALIDATION", 422, "Lượt hoàn tác không hợp lệ. Hãy đọc lại danh sách rồi thử lại.");
  }
  if ([...reason].length < 1 || [...reason].length > 300) {
    throw new AppError("VALIDATION", 422, "Cần nhập lý do hoàn tác từ 1 đến 300 ký tự.", {
      reason: "Nhập lý do hoàn tác (1 đến 300 ký tự).",
    });
  }
  return {
    registrationId: value.registrationId,
    expectedVersion: value.expectedVersion,
    requestKey: value.requestKey.toLowerCase(),
    reason,
  };
}

export function parseReviewCommand(input: unknown): {
  registrationId: string;
  expectedVersion: number;
  requestKey: string;
  decision: "approve" | "reject";
  note: string | null;
} {
  const value = record(input);
  if (
    typeof value.registrationId !== "string" ||
    !regIdRe.test(value.registrationId) ||
    typeof value.expectedVersion !== "number" ||
    !Number.isSafeInteger(value.expectedVersion) ||
    value.expectedVersion < 1 ||
    typeof value.requestKey !== "string" ||
    !uuidRe.test(value.requestKey) ||
    (value.decision !== "approve" && value.decision !== "reject")
  ) {
    throw new AppError("VALIDATION", 422, "Yêu cầu duyệt hồ sơ không hợp lệ.");
  }
  const note = typeof value.note === "string" && oneLine(value.note) ? oneLine(value.note).slice(0, 300) : null;
  return {
    registrationId: value.registrationId,
    expectedVersion: value.expectedVersion,
    requestKey: value.requestKey.toLowerCase(),
    decision: value.decision,
    note,
  };
}

export function parseClubInput(input: unknown) {
  const value = record(input);
  const name = oneLine(value.name);
  const tagline = oneLine(value.tagline);
  const description = text(value.description);
  const category = oneLine(value.category) || "Học thuật";
  const contactEmail = email(value.contactEmail) ?? "";
  const coverTone = typeof value.coverTone === "number" && Number.isInteger(value.coverTone) ? Math.max(0, Math.min(5, value.coverTone)) : 0;
  const fieldErrors: FieldErrors = {};
  if ([...name].length < 2 || [...name].length > 100) fieldErrors.clubName = "Nhập tên CLB từ 2 đến 100 ký tự.";
  const slug = typeof value.slug === "string" && value.slug.trim() ? eventSlug(value.slug) : eventSlug(name);
  if (Object.keys(fieldErrors).length) throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin CLB.", fieldErrors);
  return { slug, name, tagline: tagline.slice(0, 160), description: description.slice(0, 2000), category: category.slice(0, 60), coverTone, contactEmail };
}
