import { randomBytes } from "node:crypto";
import type {
  BtcRole,
  CertificateDto,
  ClubRole,
  ClubWorkspaceDetail,
  EventCategoryItem,
  EventDiscussionItem,
  NotificationItem,
  UserProfile,
} from "../contracts/btc-access";
import type { EventDto } from "../contracts/registration";
import {
  parseCategoryInput,
  parseClubMemberInvite,
  parseClubProfileUpdate,
  parseDiscussionAnswer,
  parseDiscussionQuestion,
  parseSystemAnnouncement,
  parseViolationReport,
} from "../domain/btc-access";
import { canEditClubProfile } from "../domain/rbac";
import { AppError } from "../domain/registration";
import type { Mailer } from "../infrastructure/mailer";
import { buildStyledMail } from "./platform";

export interface EmsStore {
  // Favorites
  listFavoriteEvents(userId: string): Promise<EventDto[]>;
  toggleFavoriteEvent(userId: string, eventCode: string): Promise<{ favorited: boolean } | null>;

  // Notifications
  listNotifications(userId: string): Promise<NotificationItem[]>;
  markNotificationsRead(userId: string, ids?: string[]): Promise<void>;
  createNotification(entry: {
    userId: string;
    kind: NotificationItem["kind"];
    title: string;
    message: string;
    link?: string;
  }): Promise<void>;

  // Event Q&A
  listEventDiscussions(eventCode: string): Promise<EventDiscussionItem[]>;
  askEventQuestion(
    user: UserProfile,
    eventCode: string,
    question: string,
  ): Promise<{ item: EventDiscussionItem; clubLeadIds: string[] } | null>;
  answerEventQuestion(
    actorId: string,
    eventCode: string,
    discussionId: string,
    answer: string,
  ): Promise<{ item: EventDiscussionItem; questionUserId: string | null; eventName: string } | null>;

  // Violation Reports
  createEventReport(
    user: UserProfile,
    eventCode: string,
    reason: string,
  ): Promise<{ id: string; eventName: string } | null>;

  // Digital Certificate
  getOrIssueCertificate(
    user: UserProfile,
    eventCode: string,
    registrationId: string,
    makeCode: () => string,
  ): Promise<CertificateDto | "not_checked" | "disabled" | null>;

  // Club Workspace (Multi-role & Reputation)
  listManagedClubs(principalId: string, role: BtcRole): Promise<ClubWorkspaceDetail[]>;
  getManagedClub(principalId: string, role: BtcRole, slug: string): Promise<ClubWorkspaceDetail | null>;
  updateClubProfile(
    slug: string,
    input: ReturnType<typeof parseClubProfileUpdate>,
  ): Promise<boolean>;
  inviteOrUpdateClubMember(
    slug: string,
    email: string,
    clubRole: ClubRole,
  ): Promise<{ targetUserId: string; clubName: string; displayName: string } | "user_not_found" | "club_not_found">;
  removeClubMember(slug: string, targetPrincipalId: string): Promise<boolean>;

  // Draft event deletion & reminder
  deleteDraftEvent(
    eventCode: string,
  ): Promise<{ name: string } | "not_draft" | "has_registrations" | null>;
  listReminderTargets(eventCode: string): Promise<{
    eventName: string;
    startsAt: string;
    location: string;
    userIds: string[];
    emails: string[];
  } | null>;

  // Admin moderation & content
  setEventFeatured(eventCode: string, featured: boolean): Promise<{ name: string } | null>;
  setEventHidden(eventCode: string, hidden: boolean): Promise<{ name: string } | null>;
  resolveEventReport(
    reportId: string,
    actorId: string,
    status: "resolved" | "dismissed",
    note: string | null,
    hideEvent: boolean,
  ): Promise<{ eventCode: string; eventName: string } | null>;
  setFeedbackHidden(feedbackId: string, hidden: boolean): Promise<boolean>;
  listCategories(includeInactive?: boolean): Promise<EventCategoryItem[]>;
  createCategory(input: ReturnType<typeof parseCategoryInput>): Promise<EventCategoryItem | "duplicate">;
  updateCategory(id: string, input: { active?: boolean; name?: string; icon?: string }): Promise<boolean>;
  broadcastSystemNotification(input: {
    title: string;
    message: string;
    targetRole: "all" | "participant" | "club";
  }): Promise<{ sentCount: number }>;
  logAudit(entry: {
    actorId: string;
    actorEmail: string;
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
  }): Promise<void>;
}

/** Gợi ý sự kiện thông minh dựa trên sở thích người dùng, sự kiện nổi bật & độ phổ biến. */
export function rankRecommendedEvents(
  events: EventDto[],
  interests: readonly string[] = [],
  now = Date.now(),
): EventDto[] {
  const interestSet = new Set(interests.map((x) => x.toLowerCase()));
  return events
    .filter((e) => !e.cancelled && e.published !== false && Date.parse(e.endsAt) >= now)
    .map((e) => {
      let score = 0;
      if (e.featured) score += 50;
      if (e.category && interestSet.has(e.category.toLowerCase())) score += 30;
      if (e.tags?.some((t) => interestSet.has(t.toLowerCase()))) score += 15;
      score += Math.min(25, e.activeRegistrations ?? 0);
      if (e.avgRating) score += e.avgRating * 3;
      return { e, score };
    })
    .sort((a, b) => b.score - a.score || a.e.startsAt.localeCompare(b.e.startsAt))
    .slice(0, 4)
    .map((x) => x.e);
}

export async function toggleFavorite(store: EmsStore, userId: string, eventCode: string) {
  const res = await store.toggleFavoriteEvent(userId, eventCode);
  if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  return res;
}

export async function askQuestion(store: EmsStore, user: UserProfile, eventCode: string, input: unknown) {
  const question = parseDiscussionQuestion(input);
  const res = await store.askEventQuestion(user, eventCode, question);
  if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  for (const leadId of res.clubLeadIds) {
    if (leadId === user.id) continue;
    await store
      .createNotification({
        userId: leadId,
        kind: "event",
        title: "Câu hỏi mới từ người tham gia",
        message: `${user.displayName} đã đặt câu hỏi tại sự kiện.`,
        link: `/btc/events/${eventCode}`,
      })
      .catch(() => undefined);
  }
  return res.item;
}

export async function answerQuestion(
  store: EmsStore,
  actorId: string,
  eventCode: string,
  input: unknown,
) {
  const { discussionId, answer } = parseDiscussionAnswer(input);
  const res = await store.answerEventQuestion(actorId, eventCode, discussionId, answer);
  if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu hỏi.");
  if (res.questionUserId) {
    await store
      .createNotification({
        userId: res.questionUserId,
        kind: "info",
        title: `BTC đã trả lời câu hỏi tại “${res.eventName}”`,
        message: answer.slice(0, 200),
        link: `/events/${eventCode}`,
      })
      .catch(() => undefined);
  }
  return res.item;
}

export async function reportEvent(store: EmsStore, user: UserProfile, eventCode: string, input: unknown) {
  const reason = parseViolationReport(input);
  const res = await store.createEventReport(user, eventCode, reason);
  if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  await store.logAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: "event.report",
    targetType: "event",
    targetId: eventCode,
    summary: `Báo cáo vi phạm sự kiện “${res.eventName}”: ${reason.slice(0, 120)}`,
  });
  return { reported: true as const, id: res.id };
}

export async function issueCertificate(
  store: EmsStore,
  user: UserProfile,
  eventCode: string,
  registrationId: string,
) {
  const makeCode = () => `CERT-${randomBytes(4).toString("hex").toUpperCase()}`;
  const cert = await store.getOrIssueCertificate(user, eventCode, registrationId, makeCode);
  if (!cert) throw new AppError("NOT_FOUND", 404, "Không tìm thấy hồ sơ tham dự.");
  if (cert === "not_checked") {
    throw new AppError("STATE_CONFLICT", 409, "Chứng nhận chỉ cấp sau khi bạn đã check-in tham dự sự kiện.");
  }
  if (cert === "disabled") {
    throw new AppError("STATE_CONFLICT", 409, "Sự kiện này không phát hành chứng nhận tham dự.");
  }
  return cert;
}

export async function updateClubByRole(
  store: EmsStore,
  actorId: string,
  actorEmail: string,
  actorRole: BtcRole,
  slug: string,
  input: unknown,
) {
  const club = await store.getManagedClub(actorId, actorRole, slug);
  if (!club) throw new AppError("FORBIDDEN", 403, "Bạn không có quyền truy cập câu lạc bộ này.");
  const myClubRole = club.myClubRole === "admin" ? "lead" : club.myClubRole;
  if (!canEditClubProfile(actorRole, myClubRole)) {
    throw new AppError("FORBIDDEN", 403, "Chỉ Chủ nhiệm CLB hoặc Quản trị viên được sửa thông tin CLB.");
  }
  const parsed = parseClubProfileUpdate(input);
  await store.updateClubProfile(slug, parsed);
  await store.logAudit({
    actorId,
    actorEmail,
    action: "club.update_profile",
    targetType: "club",
    targetId: slug,
    summary: `Cập nhật thông tin hồ sơ CLB “${parsed.name}”.`,
  });
  return { updated: true as const };
}

export async function inviteClubMember(
  store: EmsStore,
  mailer: Mailer,
  actorId: string,
  actorEmail: string,
  actorRole: BtcRole,
  slug: string,
  input: unknown,
) {
  const club = await store.getManagedClub(actorId, actorRole, slug);
  if (!club) throw new AppError("FORBIDDEN", 403, "Bạn không có quyền quản lý câu lạc bộ này.");
  const myClubRole = club.myClubRole === "admin" ? "lead" : club.myClubRole;
  if (!canEditClubProfile(actorRole, myClubRole)) {
    throw new AppError("FORBIDDEN", 403, "Chỉ Chủ nhiệm CLB hoặc Quản trị viên được mời thành viên.");
  }
  const { email, clubRole } = parseClubMemberInvite(input);
  const res = await store.inviteOrUpdateClubMember(slug, email, clubRole);
  if (res === "user_not_found") {
    throw new AppError("VALIDATION", 422, "Email này chưa có tài khoản Force. Hãy nhờ thành viên đăng ký tài khoản tại /login trước.", {
      email: "Chưa tìm thấy tài khoản với email này.",
    });
  }
  if (res === "club_not_found") throw new AppError("NOT_FOUND", 404, "Không tìm thấy câu lạc bộ.");
  const roleLabel = clubRole === "lead" ? "Chủ nhiệm CLB" : clubRole === "coordinator" ? "Ban điều hành CLB" : "Thành viên / CTV CLB";
  await store
    .createNotification({
      userId: res.targetUserId,
      kind: "success",
      title: `Bạn được thêm vào ${res.clubName}`,
      message: `Vai trò của bạn: ${roleLabel}. Vào Khu CLB để bắt đầu phối hợp tổ chức sự kiện.`,
      link: "/btc/clubs",
    })
    .catch(() => undefined);
  if (process.env.MAIL_TRANSPORT !== "file") {
    const mail = buildStyledMail(
      `Lời mời tham gia quản trị ${res.clubName}`,
      `Chào ${res.displayName},`,
      `<p>Bạn vừa được phân quyền <strong>${roleLabel}</strong> tại câu lạc bộ <strong>${res.clubName}</strong> trên Force.</p>`,
      `Bạn được thêm vào ${res.clubName} với vai trò ${roleLabel}.`,
    );
    void mailer.send({ to: email, subject: `[Force] Tham gia quản trị ${res.clubName}`, ...mail }).catch(() => undefined);
  }
  await store.logAudit({
    actorId,
    actorEmail,
    action: "club.invite_member",
    targetType: "club",
    targetId: slug,
    summary: `Phân công ${email} giữ vai trò ${roleLabel} tại CLB “${res.clubName}”.`,
  });
  return { added: true as const };
}

export async function removeClubMemberByRole(
  store: EmsStore,
  actorId: string,
  actorEmail: string,
  actorRole: BtcRole,
  slug: string,
  targetPrincipalId: string,
) {
  const club = await store.getManagedClub(actorId, actorRole, slug);
  if (!club) throw new AppError("FORBIDDEN", 403, "Bạn không có quyền quản lý câu lạc bộ này.");
  const myClubRole = club.myClubRole === "admin" ? "lead" : club.myClubRole;
  if (!canEditClubProfile(actorRole, myClubRole)) {
    throw new AppError("FORBIDDEN", 403, "Chỉ Chủ nhiệm CLB hoặc Quản trị viên được gỡ thành viên.");
  }
  if (!/^[1-9]\d{0,18}$/.test(targetPrincipalId)) {
    throw new AppError("VALIDATION", 422, "Mã thành viên không hợp lệ.");
  }
  await store.removeClubMember(slug, targetPrincipalId);
  await store.logAudit({
    actorId,
    actorEmail,
    action: "club.remove_member",
    targetType: "club",
    targetId: slug,
    summary: `Gỡ thành viên #${targetPrincipalId} khỏi CLB “${club.name}”.`,
  });
  return { removed: true as const };
}

export async function removeDraftEvent(
  store: EmsStore,
  actorId: string,
  actorEmail: string,
  eventCode: string,
) {
  const res = await store.deleteDraftEvent(eventCode);
  if (!res) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  if (res === "not_draft") {
    throw new AppError("STATE_CONFLICT", 409, "Chỉ xóa được sự kiện đang ở trạng thái Bản nháp hoặc Yêu cầu chỉnh sửa.");
  }
  if (res === "has_registrations") {
    throw new AppError("STATE_CONFLICT", 409, "Không thể xóa sự kiện đã có người đăng ký.");
  }
  await store.logAudit({
    actorId,
    actorEmail,
    action: "event.delete_draft",
    targetType: "event",
    targetId: eventCode,
    summary: `Xóa sự kiện nháp “${res.name}”.`,
  });
  return { deleted: true as const };
}

export async function sendEventReminder(
  store: EmsStore,
  mailer: Mailer,
  actorId: string,
  actorEmail: string,
  eventCode: string,
) {
  const target = await store.listReminderTargets(eventCode);
  if (!target) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  const when = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date(target.startsAt));

  for (const uid of target.userIds) {
    await store
      .createNotification({
        userId: uid,
        kind: "event",
        title: `Nhắc lịch: ${target.eventName}`,
        message: `Sự kiện bắt đầu lúc ${when} tại ${target.location}. Nhớ mang mã QR để check-in nhé!`,
        link: `/me`,
      })
      .catch(() => undefined);
  }
  let sentCount = 0;
  if (process.env.MAIL_TRANSPORT !== "file") {
    const mail = buildStyledMail(
      `Nhắc lịch tham dự: ${target.eventName}`,
      "Xin chào bạn,",
      `<p>Sự kiện <strong>${target.eventName}</strong> sắp diễn ra!</p>
       <p>🕒 Thời gian: <strong>${when}</strong><br/>📍 Địa điểm: <strong>${target.location}</strong></p>
       <p style="font-size:14px;color:#6B6875">Mở trang “Sự kiện của tôi” (/me) trên Force để lấy mã QR check-in nhanh tại cửa.</p>`,
      `Nhắc lịch sự kiện ${target.eventName}\nThời gian: ${when}\nĐịa điểm: ${target.location}`,
    );
    for (const to of target.emails.slice(0, 100)) {
      try {
        await mailer.send({ to, subject: `[Force] Nhắc lịch: ${target.eventName}`, ...mail });
        sentCount++;
      } catch {
        /* ignore single mail failure */
      }
    }
  }
  await store.logAudit({
    actorId,
    actorEmail,
    action: "event.send_reminder",
    targetType: "event",
    targetId: eventCode,
    summary: `Gửi nhắc lịch tới ${target.userIds.length} thông báo trong app và ${sentCount}/${target.emails.length} email.`,
  });
  return { inAppCount: target.userIds.length, emailSentCount: sentCount, totalEmails: target.emails.length };
}

export async function adminBroadcastNotification(
  store: EmsStore,
  actorId: string,
  actorEmail: string,
  input: unknown,
) {
  const parsed = parseSystemAnnouncement(input);
  const res = await store.broadcastSystemNotification(parsed);
  await store.logAudit({
    actorId,
    actorEmail,
    action: "system.announcement",
    targetType: "system",
    targetId: parsed.targetRole,
    summary: `Gửi thông báo “${parsed.title}” tới ${res.sentCount} tài khoản (${parsed.targetRole}).`,
  });
  return res;
}

export async function adminCreateCategory(store: EmsStore, input: unknown) {
  const parsed = parseCategoryInput(input);
  const res = await store.createCategory(parsed);
  if (res === "duplicate") {
    throw new AppError("VALIDATION", 422, "Tên hoặc mã danh mục này đã tồn tại.");
  }
  return res;
}
