import type {
  CreateRegistrationInput,
  ErrorCode,
  EventDto,
  EventQuestion,
  FieldErrors,
} from "../contracts/registration";

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public status: number,
    message: string,
    public fieldErrors?: FieldErrors,
    public retryAfter?: number,
  ) {
    super(message);
  }
}

export function validateFields(input: { name?: unknown; email?: unknown }) {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/gu, " ") : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const fieldErrors: FieldErrors = {};
  if (name.includes("\0")) fieldErrors.name = "Tên có ký tự không hợp lệ.";
  else if ([...name].length < 2 || [...name].length > 80) fieldErrors.name = "Nhập tên từ 2 đến 80 ký tự.";
  // Dot-atom unquoted: giữ Unicode và +tag, không nhận dấu chấm rỗng hoặc ký tự cú pháp.
  const emailFormat =
    /^[\p{L}\p{N}\p{M}!#$%&'*+\-/=?^_`{|}~]+(?:\.[\p{L}\p{N}\p{M}!#$%&'*+\-/=?^_`{|}~]+)*@[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]*[\p{L}\p{N}\p{M}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]*[\p{L}\p{N}\p{M}])?)+$/u;
  if (email.length > 254 || !emailFormat.test(email)) fieldErrors.email = "Nhập địa chỉ email hợp lệ, tối đa 254 ký tự.";
  return { name, email, fieldErrors };
}

export function parseCreate(input: unknown): CreateRegistrationInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin.");
  }
  const value = input as Record<string, unknown>;
  const { name, email, fieldErrors } = validateFields(value);
  if (Object.keys(fieldErrors).length) {
    throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin.", fieldErrors);
  }
  if (
    typeof value.requestKey !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.requestKey) ||
    typeof value.accessSecret !== "string" ||
    !/^[0-9a-f]{64}$/.test(value.accessSecret)
  ) {
    throw new AppError("VALIDATION", 422, "Lượt gửi không hợp lệ. Vui lòng tải lại khi chưa gửi đăng ký.");
  }

  let customAnswers: Record<string, string | boolean> | undefined;
  if (value.customAnswers !== undefined && value.customAnswers !== null) {
    if (typeof value.customAnswers !== "object" || Array.isArray(value.customAnswers)) {
      throw new AppError("VALIDATION", 422, "Câu trả lời bổ sung không hợp lệ.", { customAnswers: "Kiểm tra lại câu trả lời." });
    }
    const entries: Record<string, string | boolean> = {};
    for (const [k, v] of Object.entries(value.customAnswers as Record<string, unknown>)) {
      if (typeof k !== "string" || k.length > 64) continue;
      if (typeof v === "boolean") entries[k] = v;
      else if (typeof v === "string") entries[k] = v.replace(/\r\n?/g, "\n").replace(/\0/g, "").trim().slice(0, 500);
    }
    customAnswers = entries;
  }

  let teamName: string | undefined;
  if (typeof value.teamName === "string" && value.teamName.trim()) {
    teamName = value.teamName.trim().replace(/\s+/gu, " ").replace(/\0/g, "");
  }

  let teamMembers: string[] | undefined;
  if (Array.isArray(value.teamMembers)) {
    teamMembers = value.teamMembers
      .filter((m): m is string => typeof m === "string")
      .map((m) => m.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10);
  }

  return {
    name,
    email,
    requestKey: value.requestKey.toLowerCase(),
    accessSecret: value.accessSecret,
    ...(customAnswers ? { customAnswers } : {}),
    ...(teamName ? { teamName } : {}),
    ...(teamMembers ? { teamMembers } : {}),
  };
}

/** Mảng 2: kiểm tra câu hỏi tùy chỉnh và thông tin đội theo cấu hình sự kiện. */
export function validateAdvancedRegistration(event: EventDto, command: CreateRegistrationInput) {
  const fieldErrors: FieldErrors = {};
  const questions: EventQuestion[] = event.customQuestions ?? [];
  const answers = command.customAnswers ?? {};

  for (const q of questions) {
    const val = answers[q.id];
    if (q.required) {
      if (q.type === "checkbox") {
        if (val !== true) fieldErrors.customAnswers = `Vui lòng xác nhận mục “${q.label}”.`;
      } else if (typeof val !== "string" || !val.trim()) {
        fieldErrors.customAnswers = `Vui lòng trả lời câu hỏi “${q.label}”.`;
      }
    }
    if (q.type === "select" && typeof val === "string" && val.trim() && q.options?.length && !q.options.includes(val)) {
      fieldErrors.customAnswers = `Lựa chọn ở mục “${q.label}” không hợp lệ.`;
    }
  }

  const allowsBothModes = Boolean(event.competitionConfig?.enabled && event.competitionConfig.participationMode === "both");
  const shouldValidateTeam = Boolean(event.teamMode || (allowsBothModes && command.teamName?.trim()));

  if (shouldValidateTeam) {
    const min = event.teamMin ?? 2;
    const max = event.teamMax ?? 5;
    const teamName = command.teamName?.trim() ?? "";
    if ([...teamName].length < 2 || [...teamName].length > 80) {
      fieldErrors.teamName = "Nhập tên đội từ 2 đến 80 ký tự.";
    }
    const members = (command.teamMembers ?? []).filter((m) => m !== command.email);
    const unique = Array.from(new Set(members));
    const totalCount = 1 + unique.length;
    if (totalCount < min || totalCount > max) {
      fieldErrors.teamMembers = `Số thành viên cả đội (tính cả bạn) phải từ ${min} đến ${max} người.`;
    } else {
      for (const memberEmail of unique) {
        if (validateFields({ name: "Member", email: memberEmail }).fieldErrors.email) {
          fieldErrors.teamMembers = `Email thành viên “${memberEmail}” không hợp lệ.`;
          break;
        }
      }
    }
  }

  if (Object.keys(fieldErrors).length) {
    throw new AppError("VALIDATION", 422, "Kiểm tra lại thông tin đăng ký.", fieldErrors);
  }
}
