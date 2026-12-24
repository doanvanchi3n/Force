import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type {
  AdminPortalData,
  BtcRole,
  MyRegistrationItem,
  UserProfile,
} from "../contracts/btc-access";
import {
  parseBroadcastInput,
  parseBtcEmail,
  parseBtcOtp,
  parseChangePasswordInput,
  parseClubInput,
  parseFeedbackInput,
  parsePasswordLoginInput,
  parseRegisterInput,
  parseResetPasswordInput,
  parseUserProfileUpdate,
} from "../domain/btc-access";
import { hashPassword, verifyPassword } from "../domain/password";
import { canAccessAdminPortal, canAccessBtcPortal } from "../domain/rbac";
import { AppError } from "../domain/registration";
import type { Mailer } from "../infrastructure/mailer";
import { getMailerStatus } from "../infrastructure/mailer";
import { hashToken, sessionHash } from "./owner-access";
import type { BtcExpansionStore } from "./btc-access";
import { authorizeBtc, requireBtcCapability } from "./btc-access";

export interface PlatformStore {
  issueUserOtp(
    email: string,
    hashFor: (principalId: string) => string,
  ): Promise<
    | { status: "issued"; principalId: string; displayName: string; isNew: boolean; role: BtcRole }
    | { status: "cooldown"; isNew: boolean }
    | { status: "disabled" }
  >;
  verifyUserOtp(
    email: string,
    matches: (principalId: string, codeHash: string) => boolean,
    userTokenHash: string,
    btcTokenHash: string | null,
    prevUserTokenHash: string | null,
    prevBtcTokenHash: string | null,
    displayNameOverride?: string,
  ): Promise<{ profile: UserProfile; issueBtcCookie: boolean } | null>;
  registerWithPassword(
    input: { displayName: string; email: string; passwordHash: string },
    userTokenHash: string,
    prevUserTokenHash: string | null,
  ): Promise<{ profile: UserProfile } | "duplicate">;
  loginWithPassword(
    email: string,
    matchesPassword: (hash: string) => boolean,
    userTokenHash: string,
    btcTokenHash: string,
    prevUserTokenHash: string | null,
    prevBtcTokenHash: string | null,
  ): Promise<
    | { status: "ok"; profile: UserProfile; issueBtcCookie: boolean }
    | { status: "invalid" | "no_password" | "disabled" }
  >;
  resetPasswordWithOtp(
    email: string,
    matchesOtp: (principalId: string, codeHash: string) => boolean,
    newPasswordHash: string,
    userTokenHash: string,
    btcTokenHash: string,
    prevUserTokenHash: string | null,
    prevBtcTokenHash: string | null,
  ): Promise<{ profile: UserProfile; issueBtcCookie: boolean } | null>;
  changePassword(
    principalId: string,
    verifyCurrent: (stored: string | null) => boolean,
    newPasswordHash: string,
  ): Promise<"ok" | "wrong_password" | "not_found">;
  getUserByToken(tokenHash: string): Promise<UserProfile | null>;
  revokeUserSession(tokenHash: string): Promise<void>;
  updateUserProfile(
    principalId: string,
    input: { displayName: string; phone: string; studentId: string; faculty: string; privacyHideEmail?: boolean; interests?: string[] },
  ): Promise<UserProfile | null>;
  listMyRegistrations(principalId: string, email: string): Promise<MyRegistrationItem[]>;
  cancelRegistrationByUser(
    principalId: string,
    email: string,
    eventCode: string,
    registrationId: string,
    expectedVersion: number,
    requestKey: string,
    requestId: string,
  ): Promise<{
    registrationId: string;
    status: "cancelled";
    version: number;
    promotedRegistrationId?: string | null;
    promotedEmail?: string | null;
    promotedName?: string | null;
    promotedDisplayCode?: string | null;
  }>;
  saveFeedback(
    principalId: string,
    email: string,
    eventCode: string,
    registrationId: string,
    rating: number,
    comment: string,
  ): Promise<{ rating: number; comment: string }>;
  proposeClub(
    principalId: string,
    input: ReturnType<typeof parseClubInput>,
  ): Promise<{ slug: string } | "duplicate">;

  // Admin portal & governance
  getAdminPortal(): Promise<Omit<AdminPortalData, "principal" | "mailer">>;
  reviewClub(
    actorId: string,
    actorEmail: string,
    slug: string,
    action: "approve" | "reject" | "suspend" | "activate" | "toggle_verify",
    note: string | null,
  ): Promise<{ slug: string; name: string; status: string; verified: boolean; notifyEmail: string | null } | null>;
  reviewEvent(
    actorId: string,
    actorEmail: string,
    eventCode: string,
    decision: "approve" | "reject",
    note: string | null,
  ): Promise<{ eventCode: string; name: string; approvalStatus: string; notifyEmail: string | null; followerEmails: string[] } | null>;
  submitEventForReview(actorId: string, actorEmail: string, eventCode: string): Promise<{ eventCode: string; name: string } | null>;
  listEventActiveEmails(eventCode: string): Promise<{ eventName: string; emails: string[] } | null>;
  logAudit(entry: { actorId: string; actorEmail: string; action: string; targetType: string; targetId: string; summary: string }): Promise<void>;
}

const otpHash = (principalId: string, code: string) =>
  createHash("sha256").update(`force-btc-otp:${principalId}:${code}`).digest("hex");

function sameHash(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function buildStyledMail(title: string, greeting: string, bodyHtml: string, bodyText: string) {
  return {
    text: `${greeting}\n\n${bodyText}\n\nForce · Nền tảng sự kiện câu lạc bộ sinh viên`,
    html: `<!doctype html><html lang="vi"><body style="margin:0;background:#F3F1EC;font-family:Segoe UI,Arial,sans-serif;color:#17151F">
<div style="max-width:520px;margin:28px auto;background:#fff;border:1px solid #E6E2DA;border-radius:18px;overflow:hidden">
<div style="background:#17151F;color:#fff;padding:20px 28px;font-size:20px;font-weight:800;letter-spacing:.03em">
<span style="display:inline-block;background:#FF6B35;color:#fff;border-radius:50%;width:30px;height:30px;line-height:30px;text-align:center;margin-right:8px">F</span>FORCE
</div>
<div style="padding:28px">
<h2 style="margin:0 0 12px;font-size:20px;color:#17151F">${escapeHtml(title)}</h2>
<p style="margin:0 0 14px">${escapeHtml(greeting)}</p>
${bodyHtml}
</div>
<div style="border-top:1px solid #E6E2DA;padding:16px 28px;color:#6B6875;font-size:12px">Force · Nền tảng sự kiện cho câu lạc bộ sinh viên</div>
</div></body></html>`,
  };
}

export async function requestUnifiedOtp(store: PlatformStore, mailer: Mailer, input: unknown) {
  const email = parseBtcEmail(input);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const issued = await store.issueUserOtp(email, (principalId) => otpHash(principalId, code));
  if (issued.status === "disabled") {
    throw new AppError("FORBIDDEN", 403, "Tài khoản này hiện đang bị khóa. Liên hệ quản trị viên để được hỗ trợ.");
  }
  if (issued.status === "issued") {
    const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
    const content = buildStyledMail(
      "Mã đăng nhập Force",
      `Chào ${issued.displayName},`,
      `<p style="margin:0 0 18px">Dùng mã 6 số dưới đây để đăng nhập tài khoản Force của bạn:</p>
       <p style="margin:0 0 18px;font-size:34px;font-weight:800;letter-spacing:8px;text-align:center;background:#ECEBFF;color:#2A25D0;border-radius:12px;padding:16px">${code}</p>
       <p style="margin:0;color:#6B6875;font-size:14px">Mã có hiệu lực trong <strong>10 phút</strong> và chỉ dùng được một lần.</p>`,
      `Mã đăng nhập Force của bạn là: ${spaced}\nMã có hiệu lực trong 10 phút và chỉ dùng được một lần.`,
    );
    try {
      await mailer.send({ to: email, subject: `Mã đăng nhập Force: ${code}`, ...content });
    } catch {
      throw new AppError("TEMPORARY_FAILURE", 503, "Chưa gửi được email OTP. Kiểm tra cấu hình SMTP/Mail rồi thử lại.");
    }
  }
  return { sent: true as const, isNew: issued.isNew };
}

export async function verifyUnifiedOtp(
  store: PlatformStore,
  input: unknown,
  prevUserToken: string | null,
  prevBtcToken: string | null,
) {
  const { email, code } = parseBtcOtp(input);
  const rawName =
    input && typeof input === "object" && !Array.isArray(input) && typeof (input as Record<string, unknown>).displayName === "string"
      ? (input as Record<string, unknown>).displayName as string
      : undefined;
  const cleanName = rawName?.trim().replace(/\s+/gu, " ");
  const userToken = randomBytes(32).toString("hex");
  const btcToken = randomBytes(32).toString("hex");
  const res = await store.verifyUserOtp(
    email,
    (principalId, codeHash) => sameHash(otpHash(principalId, code), codeHash),
    hashToken(userToken),
    hashToken(btcToken),
    sessionHash(prevUserToken),
    sessionHash(prevBtcToken),
    cleanName && [...cleanName].length >= 2 && [...cleanName].length <= 80 ? cleanName : undefined,
  );
  if (!res) {
    throw new AppError("NOT_AUTHENTICATED", 401, "Mã xác nhận không đúng hoặc đã hết hạn. Kiểm tra hộp thư hoặc gửi lại mã.");
  }
  return {
    userToken,
    btcToken: res.issueBtcCookie ? btcToken : null,
    profile: res.profile,
  };
}

/** Đăng ký tài khoản mới bằng Email + Mật khẩu thông thường (không bắt nhập OTP). */
export async function registerWithPassword(
  store: PlatformStore,
  mailer: Mailer,
  input: unknown,
  prevUserToken: string | null,
) {
  const parsed = parseRegisterInput(input);
  const passwordHash = hashPassword(parsed.password);
  const userToken = randomBytes(32).toString("hex");
  const res = await store.registerWithPassword(
    { displayName: parsed.displayName, email: parsed.email, passwordHash },
    hashToken(userToken),
    sessionHash(prevUserToken),
  );
  if (res === "duplicate") {
    throw new AppError("VALIDATION", 422, "Email này đã được đăng ký.", {
      email: "Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.",
    });
  }
  if (process.env.MAIL_TRANSPORT !== "file") {
    const mail = buildStyledMail(
      "Chào mừng bạn đến với Force!",
      `Chào ${parsed.displayName},`,
      `<p style="margin:0 0 12px">Tài khoản Force của bạn đã được tạo thành công với email <strong>${escapeHtml(parsed.email)}</strong>.</p>
       <p style="margin:0;color:#6B6875;font-size:14px">Bạn có thể đăng ký sự kiện, lưu vé QR check-in và đề xuất mở CLB ngay bây giờ.</p>`,
      `Tài khoản Force của bạn đã được tạo thành công với email ${parsed.email}.`,
    );
    void mailer.send({ to: parsed.email, subject: "[Force] Chào mừng bạn đến với Force!", ...mail }).catch(() => undefined);
  }
  return { userToken, profile: res.profile };
}

/** Đăng nhập bằng Email + Mật khẩu thông thường; tự cấp cookie BTC cho admin/organizer/member. */
export async function loginWithPassword(
  store: PlatformStore,
  input: unknown,
  prevUserToken: string | null,
  prevBtcToken: string | null,
) {
  const { email, password } = parsePasswordLoginInput(input);
  const userToken = randomBytes(32).toString("hex");
  const btcToken = randomBytes(32).toString("hex");
  const res = await store.loginWithPassword(
    email,
    (hash) => verifyPassword(password, hash),
    hashToken(userToken),
    hashToken(btcToken),
    sessionHash(prevUserToken),
    sessionHash(prevBtcToken),
  );
  if (res.status === "disabled") {
    throw new AppError("FORBIDDEN", 403, "Tài khoản này hiện đang bị khóa. Liên hệ quản trị viên để được hỗ trợ.");
  }
  if (res.status === "no_password") {
    throw new AppError(
      "NOT_AUTHENTICATED",
      401,
      "Tài khoản này chưa đặt mật khẩu. Hãy bấm “Quên / Đặt lại mật khẩu” để đặt mật khẩu mới qua email.",
    );
  }
  if (res.status === "invalid") {
    throw new AppError("NOT_AUTHENTICATED", 401, "Email hoặc mật khẩu không đúng.");
  }
  if (res.status !== "ok") {
    throw new AppError("NOT_AUTHENTICATED", 401, "Email hoặc mật khẩu không đúng.");
  }
  return {
    userToken,
    btcToken: res.issueBtcCookie ? btcToken : null,
    profile: res.profile,
  };
}

/** Đặt lại mật khẩu bằng mã OTP 6 số gửi qua email và tự đăng nhập luôn. */
export async function resetPasswordWithOtp(
  store: PlatformStore,
  input: unknown,
  prevUserToken: string | null,
  prevBtcToken: string | null,
) {
  const { email, code, newPassword } = parseResetPasswordInput(input);
  const newPasswordHash = hashPassword(newPassword);
  const userToken = randomBytes(32).toString("hex");
  const btcToken = randomBytes(32).toString("hex");
  const res = await store.resetPasswordWithOtp(
    email,
    (principalId, codeHash) => sameHash(otpHash(principalId, code), codeHash),
    newPasswordHash,
    hashToken(userToken),
    hashToken(btcToken),
    sessionHash(prevUserToken),
    sessionHash(prevBtcToken),
  );
  if (!res) {
    throw new AppError("NOT_AUTHENTICATED", 401, "Mã xác nhận không đúng hoặc đã hết hạn. Kiểm tra hộp thư hoặc gửi lại mã.");
  }
  return {
    userToken,
    btcToken: res.issueBtcCookie ? btcToken : null,
    profile: res.profile,
  };
}

/** Đổi mật khẩu (hoặc đặt lần đầu nếu tài khoản tạo bằng OTP) trong trang cá nhân. */
export async function changeCurrentUserPassword(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
  input: unknown,
) {
  const user = await requireAuthenticatedUser(platformStore, btcStore, userCookie, btcCookie);
  const { currentPassword, newPassword } = parseChangePasswordInput(input);
  const res = await platformStore.changePassword(
    user.id,
    (stored) => (!stored ? true : verifyPassword(currentPassword, stored)),
    hashPassword(newPassword),
  );
  if (res === "not_found") throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài khoản.");
  if (res === "wrong_password") {
    throw new AppError("VALIDATION", 422, "Mật khẩu hiện tại không đúng.", {
      currentPassword: "Mật khẩu hiện tại không đúng.",
    });
  }
  return { updated: true as const };
}

export async function getAuthenticatedUser(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
): Promise<UserProfile | null> {
  const uHash = sessionHash(userCookie);
  if (uHash) {
    const profile = await platformStore.getUserByToken(uHash);
    if (profile) return profile;
  }
  const bHash = sessionHash(btcCookie);
  if (bHash) {
    const p = await btcStore.principal(bHash);
    if (p) {
      return {
        id: p.principalId,
        email: p.email,
        displayName: p.displayName,
        role: p.role,
        phone: "",
        studentId: "",
        faculty: "",
        createdAt: new Date().toISOString(),
        clubs: [],
      };
    }
  }
  return null;
}

export async function requireAuthenticatedUser(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
): Promise<UserProfile> {
  const user = await getAuthenticatedUser(platformStore, btcStore, userCookie, btcCookie);
  if (!user) throw new AppError("NOT_AUTHENTICATED", 401, "Bạn cần đăng nhập để thực hiện thao tác này.");
  return user;
}

export async function updateCurrentUserProfile(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
  input: unknown,
) {
  const user = await requireAuthenticatedUser(platformStore, btcStore, userCookie, btcCookie);
  const parsed = parseUserProfileUpdate(input);
  const updated = await platformStore.updateUserProfile(user.id, parsed);
  if (!updated) throw new AppError("NOT_FOUND", 404, "Không tìm thấy tài khoản.");
  return updated;
}

export async function getMyEventsDashboard(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
) {
  const user = await requireAuthenticatedUser(platformStore, btcStore, userCookie, btcCookie);
  const registrations = await platformStore.listMyRegistrations(user.id, user.email);
  return { profile: user, registrations };
}

export async function submitUserFeedback(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
  eventCode: string,
  registrationId: string,
  input: unknown,
) {
  const user = await requireAuthenticatedUser(platformStore, btcStore, userCookie, btcCookie);
  const { rating, comment } = parseFeedbackInput(input);
  return platformStore.saveFeedback(user.id, user.email, eventCode, registrationId, rating, comment);
}

export async function submitClubProposal(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  userCookie: string | null,
  btcCookie: string | null,
  input: unknown,
) {
  const user = await requireAuthenticatedUser(platformStore, btcStore, userCookie, btcCookie);
  const parsed = parseClubInput(input);
  const res = await platformStore.proposeClub(user.id, parsed);
  if (res === "duplicate") {
    throw new AppError("VALIDATION", 422, "Tên hoặc mã đường dẫn CLB này đã tồn tại.", { slug: "Đổi tên CLB khác." });
  }
  await platformStore.logAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: "club.propose",
    targetType: "club",
    targetId: res.slug,
    summary: `${user.displayName} gửi đề xuất mở CLB “${parsed.name}”.`,
  });
  return res;
}

export async function getAdminPortalDashboard(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  btcCookie: string | null,
): Promise<AdminPortalData> {
  const principal = await requireBtcCapability(btcStore, btcCookie, "approve_clubs", "Chỉ Quản trị viên hệ thống được truy cập trang này.");
  if (!canAccessAdminPortal(principal.role)) {
    throw new AppError("FORBIDDEN", 403, "Chỉ Quản trị viên hệ thống được truy cập trang này.");
  }
  const data = await platformStore.getAdminPortal();
  return {
    principal: { displayName: principal.displayName, email: principal.email, role: principal.role },
    mailer: getMailerStatus(),
    ...data,
  };
}

export async function adminReviewClub(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  mailer: Mailer,
  btcCookie: string | null,
  slug: string,
  input: unknown,
) {
  const admin = await requireBtcCapability(btcStore, btcCookie, "approve_clubs", "Chỉ Quản trị viên được duyệt hoặc khóa CLB.");
  const rec = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const action = rec.action;
  if (action !== "approve" && action !== "reject" && action !== "suspend" && action !== "activate" && action !== "toggle_verify") {
    throw new AppError("VALIDATION", 422, "Thao tác không hợp lệ.");
  }
  const note = typeof rec.note === "string" && rec.note.trim() ? rec.note.trim().slice(0, 300) : null;
  if (action === "reject" && !note) {
    throw new AppError("VALIDATION", 422, "Vui lòng nhập lý do từ chối đề xuất CLB.", { reason: "Nhập lý do để người đề xuất biết." });
  }
  const result = await platformStore.reviewClub(admin.principalId, admin.email, slug, action, note);
  if (!result) throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu lạc bộ.");

  if (result.notifyEmail && (action === "approve" || action === "reject" || action === "suspend")) {
    const isApproved = action === "approve";
    const isRejected = action === "reject";
    const title = isApproved
      ? `CLB ${result.name} đã được phê duyệt`
      : isRejected
        ? `Đề xuất CLB ${result.name} chưa được duyệt`
        : `Thông báo tạm khóa CLB ${result.name}`;
    const bodyText = isApproved
      ? "CLB của bạn đã được phê duyệt và cấp quyền Chủ nhiệm CLB."
      : isRejected
        ? "Đề xuất thành lập CLB của bạn đã bị từ chối."
        : "CLB của bạn đã bị tạm khóa.";
    const mail = buildStyledMail(
      title,
      `Chào Ban chủ nhiệm ${result.name},`,
      `<p>${escapeHtml(bodyText)}</p>${note ? `<p><strong>Ghi chú:</strong> ${escapeHtml(note)}</p>` : ""}`,
      `${bodyText}${note ? `\nGhi chú: ${note}` : ""}`,
    );
    await mailer.send({ to: result.notifyEmail, subject: `[Force] ${title}`, ...mail }).catch(() => undefined);
  }
  return result;
}

export async function adminReviewEvent(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  mailer: Mailer,
  btcCookie: string | null,
  eventCode: string,
  input: unknown,
) {
  const admin = await requireBtcCapability(btcStore, btcCookie, "approve_events", "Chỉ Quản trị viên được kiểm duyệt sự kiện.");
  const rec = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const decision = rec.decision;
  if (decision !== "approve" && decision !== "reject") {
    throw new AppError("VALIDATION", 422, "Chọn duyệt hoặc từ chối sự kiện.");
  }
  const note = typeof rec.note === "string" && rec.note.trim() ? rec.note.trim().slice(0, 300) : null;
  if (decision === "reject" && !note) {
    throw new AppError("VALIDATION", 422, "Vui lòng nhập lý do yêu cầu chỉnh sửa/từ chối.", { reason: "Nhập lý do để CLB biết cần sửa gì." });
  }
  const result = await platformStore.reviewEvent(admin.principalId, admin.email, eventCode, decision, note);
  if (!result) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");

  if (result.notifyEmail) {
    const ok = decision === "approve";
    const mail = buildStyledMail(
      ok ? `Sự kiện “${result.name}” đã được duyệt công bố` : `Sự kiện “${result.name}” cần chỉnh sửa`,
      "Chào Ban tổ chức sự kiện,",
      `<p>${ok ? "Quản trị viên đã phê duyệt và công bố sự kiện của CLB trên trang chủ Force." : "Sự kiện của CLB chưa được công bố và cần chỉnh sửa lại theo góp ý bên dưới."}</p>${note ? `<p><strong>Ghi chú từ Admin:</strong> ${escapeHtml(note)}</p>` : ""}`,
      `${ok ? "Sự kiện đã được duyệt công bố." : "Sự kiện cần chỉnh sửa."}${note ? `\nGhi chú: ${note}` : ""}`,
    );
    await mailer.send({ to: result.notifyEmail, subject: `[Force] ${ok ? "Đã duyệt sự kiện" : "Cần chỉnh sửa sự kiện"}: ${result.name}`, ...mail }).catch(() => undefined);
  }
  return result;
}

export async function submitEventReviewRequest(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  btcCookie: string | null,
  eventCode: string,
) {
  const { principal, event } = await authorizeBtc(btcStore, btcCookie, eventCode, "edit_event");
  if (!canAccessBtcPortal(principal.role)) throw new AppError("FORBIDDEN", 403, "Không có quyền.");
  const res = await platformStore.submitEventForReview(principal.principalId, principal.email, event.eventCode);
  if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  return res;
}

export async function broadcastEventAnnouncement(
  platformStore: PlatformStore,
  btcStore: BtcExpansionStore,
  mailer: Mailer,
  btcCookie: string | null,
  eventCode: string,
  input: unknown,
) {
  const { principal, event } = await authorizeBtc(btcStore, btcCookie, eventCode, "edit_event");
  const { subject, body } = parseBroadcastInput(input);
  const target = await platformStore.listEventActiveEmails(event.eventCode);
  if (!target) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");

  let sentCount = 0;
  let failedCount = 0;
  const content = buildStyledMail(
    subject,
    `Thông báo từ sự kiện “${target.eventName}”:`,
    `<p style="white-space:pre-line">${escapeHtml(body)}</p>`,
    body,
  );
  for (const recipient of target.emails.slice(0, 100)) {
    try {
      await mailer.send({ to: recipient, subject: `[${target.eventName}] ${subject}`, ...content });
      sentCount++;
    } catch {
      failedCount++;
    }
  }
  await platformStore.logAudit({
    actorId: principal.principalId,
    actorEmail: principal.email,
    action: "event.broadcast_email",
    targetType: "event",
    targetId: event.eventCode,
    summary: `Gửi thông báo “${subject}” tới ${sentCount}/${target.emails.length} người đăng ký.`,
  });
  return { totalRecipients: target.emails.length, sentCount, failedCount };
}

export async function sendAdminTestEmail(
  btcStore: BtcExpansionStore,
  mailer: Mailer,
  btcCookie: string | null,
  input: unknown,
) {
  const admin = await requireBtcCapability(btcStore, btcCookie, "approve_clubs", "Chỉ Quản trị viên được gửi thử email.");
  const to = parseBtcEmail(input);
  const status = getMailerStatus();
  const mail = buildStyledMail(
    "Kiểm tra cấu hình gửi email Force",
    `Chào ${admin.displayName},`,
    `<p>Email này xác nhận hệ thống Force đang gửi thư thành công qua kênh: <strong>${escapeHtml(status.label)}</strong>.</p>`,
    `Email kiểm tra thành công qua kênh: ${status.label}.`,
  );
  try {
    await mailer.send({ to, subject: "[Force] Kiểm tra gửi email thành công", ...mail });
  } catch {
    throw new AppError("TEMPORARY_FAILURE", 503, "Không gửi được email thử. Kiểm tra SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS hoặc RESEND_API_KEY.");
  }
  return { sent: true as const, mode: status.mode, label: status.label };
}
