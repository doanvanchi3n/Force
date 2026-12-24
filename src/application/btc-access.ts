import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type {
  BtcCheckInResult,
  BtcDashboardData,
  BtcEvent,
  BtcEventDetail,
  BtcEventInput,
  BtcEventList,
  BtcEventPatch,
  BtcExportSnapshot,
  BtcPermission,
  BtcPrincipal,
  BtcRegistrationList,
  BtcRegistrationQuery,
  BtcReviewResult,
  BtcSummary,
  BtcTeam,
  BtcUser,
  BtcUserInput,
  BtcUserUpdate,
  BtcWorkspace,
  GlobalCapability,
} from "../contracts/btc-access";
import type { ClubSummary } from "../contracts/registration";
import {
  eventSlug,
  parseBtcEmail,
  parseBtcEvent,
  parseBtcEventPatch,
  parseBtcOtp,
  parseBtcUser,
  parseBtcUserUpdate,
  parseCheckInCommand,
  parseClubInput,
  parseEventTeamMutation,
  parseReviewCommand,
  parseUndoCheckInCommand,
} from "../domain/btc-access";
import { buildRegistrationCsvSnapshot, computeSummaryMetrics } from "../domain/csv";
import { canAccessBtcPortal, findPermissionDependencyViolations, hasGlobalCapability } from "../domain/rbac";
import { AppError } from "../domain/registration";
import { hashToken, sessionHash } from "./owner-access";

export type BtcSessionPrincipal = BtcPrincipal & { principalId: string };
export type LoginCodeIssue = { status: "issued"; displayName: string } | { status: "cooldown" | "unknown" };

export interface BtcAccessStore {
  issueLoginCode(email: string, hashFor: (principalId: string) => string): Promise<LoginCodeIssue>;
  verifyLoginCode(
    email: string,
    matches: (principalId: string, codeHash: string) => boolean,
    tokenHash: string,
    previousTokenHash: string | null,
  ): Promise<boolean>;
  principal(tokenHash: string): Promise<BtcSessionPrincipal | null>;
  events(principalId: string): Promise<BtcEvent[]>;
  event(principalId: string, eventCode: string): Promise<BtcEvent | null>;
  revoke(tokenHash: string): Promise<void>;
  summary(eventCode: string): Promise<BtcSummary>;
  eventDetail(eventCode: string): Promise<Partial<BtcEventDetail> & Pick<BtcEventDetail, "description" | "acceptingRegistrations">>;
  registrations(
    eventCode: string,
    query: BtcRegistrationQuery,
    limit: number,
  ): Promise<Omit<BtcRegistrationList, "limit">>;
  team(eventCode: string): Promise<BtcTeam["team"]>;
  /** Thêm sự kiện với mã duy nhất bắt đầu bằng `slug`; trả mã đã dùng. */
  createEvent(slug: string, input: BtcEventInput, creatorPrincipalId?: string): Promise<string>;
  users(): Promise<BtcUser[]>;
  createUser(input: BtcUserInput): Promise<string | "duplicate" | "unknown_event">;
  updateUser(id: string, input: BtcUserUpdate): Promise<"ok" | "not_found" | "unknown_event" | "last_admin">;
}

export interface BtcExpansionStore extends BtcAccessStore {
  dashboard(principalId: string): Promise<Omit<BtcDashboardData, "principal">>;
  updateEvent(eventCode: string, patch: BtcEventPatch): Promise<boolean>;
  duplicateEvent(eventCode: string, creatorPrincipalId: string): Promise<string | null>;
  assignableTeamUsers(eventCode: string): Promise<{ id: string; displayName: string; email: string; role: BtcPrincipal["role"] }[]>;
  mutateEventTeam(
    eventCode: string,
    mutation: { action: "upsert" | "remove"; email: string; permissions: BtcPermission[] },
  ): Promise<"ok" | "not_found" | "cannot_modify_admin">;
  checkIn(
    eventCode: string,
    principalId: string,
    command: {
      registrationId: string;
      expectedVersion: number;
      requestKey: string;
      sessionId: string | null;
      mode: "check_in" | "check_out";
      requestId: string;
    },
    fingerprint: (eventId: string) => string,
  ): Promise<BtcCheckInResult>;
  undoCheckIn(
    eventCode: string,
    principalId: string,
    command: {
      registrationId: string;
      expectedVersion: number;
      requestKey: string;
      reason: string;
      requestId: string;
    },
    fingerprint: (eventId: string) => string,
  ): Promise<BtcCheckInResult>;
  reviewRegistration(
    eventCode: string,
    principalId: string,
    command: {
      registrationId: string;
      expectedVersion: number;
      requestKey: string;
      decision: "approve" | "reject";
      note: string | null;
      requestId: string;
    },
    fingerprint: (eventId: string) => string,
  ): Promise<BtcReviewResult>;
  exportSnapshot(eventCode: string): Promise<{
    eventName: string;
    summary: BtcSummary;
    registrations: BtcRegistrationList["registrations"];
    feedbacks?: { displayCode: string; name: string; rating: number; comment: string; createdAt: string }[];
  }>;
  clubs(): Promise<ClubSummary[]>;
  managedClubs?(principalId: string): Promise<{ clubSlug: string; clubName: string; clubRole: "lead" | "coordinator" | "staff"; clubStatus?: "pending" | "active" | "suspended" }[]>;
  createClub(input: ReturnType<typeof parseClubInput>): Promise<string | "duplicate">;
}

export interface BtcMailer {
  send(message: { to: string; subject: string; text: string; html: string }): Promise<unknown>;
}
export type BtcAuthorization = { principal: BtcSessionPrincipal; event: BtcEvent };

export function btcUnauthenticated() {
  return new AppError("NOT_AUTHENTICATED", 401, "Phiên đăng nhập BTC đã hết hạn hoặc chưa đăng nhập. Hãy đăng nhập lại bằng email.");
}
export function btcForbidden() {
  // Cùng một lỗi cho event không tồn tại, chưa phân công và thiếu quyền: không lộ event nào có thật.
  return new AppError("FORBIDDEN", 403, "Tài khoản BTC này không có quyền với sự kiện hoặc thao tác đã chọn.");
}
const otpHash = (principalId: string, code: string) =>
  createHash("sha256").update(`force-btc-otp:${principalId}:${code}`).digest("hex");
function sameHash(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
function otpMail(to: string, name: string, code: string) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return {
    to,
    subject: `Mã đăng nhập Force: ${code}`,
    text: `Chào ${name},\n\nMã đăng nhập không gian Ban tổ chức Force của bạn là: ${spaced}\n\nMã có hiệu lực trong 10 phút và chỉ dùng được một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.\n\nForce · Nền tảng sự kiện CLB`,
    html: `<!doctype html><html lang="vi"><body style="margin:0;background:#F3F1EC;font-family:Segoe UI,Arial,sans-serif;color:#17151F">
<div style="max-width:480px;margin:32px auto;background:#fff;border:1px solid #E6E2DA;border-radius:16px;overflow:hidden">
<div style="background:#17151F;color:#fff;padding:20px 28px;font-size:20px;font-weight:700"><span style="display:inline-block;background:#FF6B35;color:#fff;border-radius:50%;width:30px;height:30px;line-height:30px;text-align:center;margin-right:8px">F</span>FORCE</div>
<div style="padding:28px">
<p style="margin:0 0 12px">Chào <strong>${name.replace(/[<>&"]/g, "")}</strong>,</p>
<p style="margin:0 0 20px">Dùng mã dưới đây để đăng nhập không gian Ban tổ chức:</p>
<p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:8px;text-align:center;background:#ECEBFF;color:#2A25D0;border-radius:12px;padding:16px">${code}</p>
<p style="margin:0 0 8px;color:#6B6875;font-size:14px">Mã có hiệu lực trong <strong>10 phút</strong> và chỉ dùng được một lần.</p>
<p style="margin:0;color:#6B6875;font-size:14px">Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.</p>
</div><div style="border-top:1px solid #E6E2DA;padding:16px 28px;color:#6B6875;font-size:12px">Force · Nền tảng sự kiện CLB</div></div></body></html>`,
  };
}

/** Gửi mã OTP. Luôn trả cùng kết quả cho email lạ/bị khóa/đang chờ để không dò được ai là BTC. */
export async function requestBtcLoginCode(store: BtcAccessStore, mailer: BtcMailer, input: unknown) {
  const email = parseBtcEmail(input);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const issued = await store.issueLoginCode(email, (principalId) => otpHash(principalId, code));
  if (issued.status === "issued") {
    try {
      await mailer.send(otpMail(email, issued.displayName, code));
    } catch {
      throw new AppError("TEMPORARY_FAILURE", 503, "Chưa gửi được email. Hãy thử lại sau ít phút.");
    }
  }
  return { sent: true as const };
}

export async function verifyBtcLoginCode(store: BtcAccessStore, input: unknown, previousToken: string | null) {
  const { email, code } = parseBtcOtp(input);
  const token = randomBytes(32).toString("hex");
  const ok = await store.verifyLoginCode(
    email,
    (principalId, codeHash) => sameHash(otpHash(principalId, code), codeHash),
    hashToken(token),
    sessionHash(previousToken),
  );
  if (!ok) throw new AppError("NOT_AUTHENTICATED", 401, "Mã xác nhận không đúng hoặc đã hết hạn. Kiểm tra email mới nhất hoặc gửi lại mã.");
  return token;
}

/** Guard dùng chung cho mọi API BTC: phiên trước, chặn participant, rồi capability hệ thống hoặc membership/quyền của đúng event. */
export async function requireBtcPrincipal(store: BtcAccessStore, token: string | null) {
  const hash = sessionHash(token);
  const principal = hash ? await store.principal(hash) : null;
  if (!principal) throw btcUnauthenticated();
  if (!canAccessBtcPortal(principal.role, Boolean(principal.hasClubAccess))) {
    throw new AppError("FORBIDDEN", 403, "Tài khoản người tham gia không có quyền truy cập khu Ban tổ chức.");
  }
  return principal;
}

export async function requireBtcCapability(
  store: BtcAccessStore,
  token: string | null,
  capability: GlobalCapability,
  message = "Tài khoản hiện tại không có quyền thực hiện thao tác quản trị này.",
) {
  const principal = await requireBtcPrincipal(store, token);
  if (!hasGlobalCapability(principal.role, capability)) throw new AppError("FORBIDDEN", 403, message);
  return principal;
}

export async function requireBtcAdmin(store: BtcAccessStore, token: string | null, message = "Chỉ Ban tổ chức được quản lý người dùng.") {
  return requireBtcCapability(store, token, "manage_users", message);
}

export async function authorizeBtc(
  store: BtcAccessStore,
  token: string | null,
  eventCode: string,
  permission: BtcPermission,
): Promise<BtcAuthorization> {
  const principal = await requireBtcPrincipal(store, token);
  const event = await store.event(principal.principalId, eventCode);
  if (!event || !event.permissions.includes(permission)) throw btcForbidden();
  return { principal, event };
}

const publicPrincipal = ({ displayName, email, role, hasClubAccess, canCreateEvent }: BtcSessionPrincipal): BtcPrincipal => ({
  displayName,
  email,
  role,
  ...(hasClubAccess !== undefined ? { hasClubAccess } : {}),
  ...(canCreateEvent !== undefined ? { canCreateEvent } : {}),
});

export async function listBtcEvents(store: BtcAccessStore, token: string | null): Promise<BtcEventList> {
  const principal = await requireBtcPrincipal(store, token);
  return { principal: publicPrincipal(principal), events: await store.events(principal.principalId) };
}

export async function getBtcDashboard(store: BtcExpansionStore, token: string | null): Promise<BtcDashboardData> {
  const principal = await requireBtcPrincipal(store, token);
  const data = await store.dashboard(principal.principalId);
  return { principal: publicPrincipal(principal), ...data };
}

export async function getBtcWorkspace(store: BtcAccessStore, token: string | null, eventCode: string): Promise<BtcWorkspace> {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "read");
  return { principal: publicPrincipal(principal), event: { ...event, ...(await store.eventDetail(event.eventCode)) } };
}

export const BTC_REGISTRATION_LIMIT = 500;

/** Danh sách người đăng ký (AC-07.1/07.2): cần `read` trên đúng event, không lộ hash/secret. */
export async function listBtcRegistrations(
  store: BtcAccessStore,
  token: string | null,
  eventCode: string,
  query: BtcRegistrationQuery,
): Promise<BtcRegistrationList> {
  const { event } = await authorizeBtc(store, token, eventCode, "read");
  return { ...(await store.registrations(event.eventCode, query, BTC_REGISTRATION_LIMIT)), limit: BTC_REGISTRATION_LIMIT };
}

/** Ban tổ chức của sự kiện: quản trị đang hoạt động + thành viên được phân công, kèm quyền. */
export async function getBtcTeam(store: BtcAccessStore | BtcExpansionStore, token: string | null, eventCode: string): Promise<BtcTeam> {
  const { event } = await authorizeBtc(store, token, eventCode, "read");
  const team = await store.team(event.eventCode);
  if (event.permissions.includes("manage_team") && "assignableTeamUsers" in store) {
    return { team, assignableUsers: await store.assignableTeamUsers(event.eventCode) };
  }
  return { team };
}

export async function mutateBtcEventTeam(
  store: BtcExpansionStore,
  token: string | null,
  eventCode: string,
  input: unknown,
) {
  const { event } = await authorizeBtc(store, token, eventCode, "manage_team");
  const mutation = parseEventTeamMutation(input);
  if (mutation.action === "upsert") {
    const issues = findPermissionDependencyViolations(mutation.permissions);
    if (issues.length > 0) {
      throw new AppError("VALIDATION", 422, issues[0], { memberships: issues[0] });
    }
  }
  const res = await store.mutateEventTeam(event.eventCode, mutation);
  if (res === "not_found") {
    throw new AppError("VALIDATION", 422, "Không tìm thấy tài khoản BTC đang hoạt động với email này.", {
      email: "Thêm tài khoản tại mục Người dùng trước khi phân công.",
    });
  }
  if (res === "cannot_modify_admin") {
    throw new AppError("VALIDATION", 422, "Tài khoản Ban tổ chức (Quản trị) mặc định có toàn quyền trên mọi sự kiện.");
  }
  return { updated: true as const };
}

/** Số liệu tổng quan chỉ sau khi guard xác nhận quyền `report` trên đúng event. */
export async function getBtcSummary(store: BtcAccessStore, token: string | null, eventCode: string): Promise<BtcSummary> {
  const { event } = await authorizeBtc(store, token, eventCode, "report");
  return store.summary(event.eventCode);
}

export async function listBtcUsers(store: BtcAccessStore, token: string | null) {
  const principal = await requireBtcAdmin(store, token);
  return { principal: publicPrincipal(principal), users: await store.users() };
}

const unknownEvent = () =>
  new AppError("VALIDATION", 422, "Kiểm tra lại phân công sự kiện.", { memberships: "Có sự kiện không tồn tại." });

export async function createBtcUser(store: BtcAccessStore, token: string | null, input: unknown) {
  await requireBtcAdmin(store, token);
  const user = parseBtcUser(input);
  const result = await store.createUser(user);
  if (result === "duplicate") {
    throw new AppError("VALIDATION", 422, "Email này đã có trong danh sách người dùng.", { email: "Email đã được thêm trước đó." });
  }
  if (result === "unknown_event") throw unknownEvent();
  return { id: result };
}

export async function updateBtcUser(store: BtcAccessStore, token: string | null, id: string, input: unknown) {
  const actor = await requireBtcAdmin(store, token);
  if (!/^[1-9]\d{0,18}$/.test(id)) throw new AppError("NOT_FOUND", 404, "Không tìm thấy người dùng.");
  const update = parseBtcUserUpdate(input);
  if (id === actor.principalId && (update.disabled || update.role !== "admin")) {
    throw new AppError("VALIDATION", 422, "Bạn không thể tự khóa hoặc tự bỏ vai trò Ban tổ chức của mình.", {
      role: "Nhờ người khác trong Ban tổ chức thực hiện.",
    });
  }
  const result = await store.updateUser(id, update);
  if (result === "not_found") throw new AppError("NOT_FOUND", 404, "Không tìm thấy người dùng.");
  if (result === "unknown_event") throw unknownEvent();
  if (result === "last_admin") {
    throw new AppError("VALIDATION", 422, "Cần giữ ít nhất một tài khoản Ban tổ chức đang hoạt động.", {
      role: "Cần ít nhất một Ban tổ chức.",
    });
  }
  return { id };
}

/** D-14 + RBAC + Multi-role: `admin`, `organizer`, hoặc thành viên có `canCreateEvent` (lead/coordinator của CLB active). */
export async function createBtcEvent(store: BtcAccessStore, token: string | null, input: unknown) {
  const principal = await requireBtcPrincipal(store, token);
  if (!hasGlobalCapability(principal.role, "create_event") && principal.canCreateEvent !== true) {
    throw new AppError("FORBIDDEN", 403, "Chỉ Ban tổ chức hoặc Ban chủ nhiệm CLB được tạo sự kiện.");
  }
  const event = parseBtcEvent(input);
  const slug = eventSlug(event.name);
  const eventCode =
    principal.role === "admin"
      ? await store.createEvent(slug, event)
      : await store.createEvent(slug, event, principal.principalId);
  return { eventCode };
}

export async function updateBtcEvent(
  store: BtcExpansionStore,
  token: string | null,
  eventCode: string,
  input: unknown,
) {
  const { event } = await authorizeBtc(store, token, eventCode, "edit_event");
  const patch = parseBtcEventPatch(input);
  const ok = await store.updateEvent(event.eventCode, patch);
  if (!ok) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  return { eventCode: event.eventCode };
}

export async function duplicateBtcEvent(store: BtcExpansionStore, token: string | null, eventCode: string) {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "edit_event");
  if (!hasGlobalCapability(principal.role, "create_event")) throw btcForbidden();
  const newCode = await store.duplicateEvent(event.eventCode, principal.principalId);
  if (!newCode) throw new AppError("NOT_FOUND", 404, "Không tìm thấy sự kiện.");
  return { eventCode: newCode };
}

export async function checkInBtcRegistration(
  store: BtcExpansionStore,
  token: string | null,
  eventCode: string,
  input: unknown,
  requestId: string,
): Promise<BtcCheckInResult> {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "check_in");
  const command = parseCheckInCommand(input);
  return store.checkIn(
    event.eventCode,
    principal.principalId,
    { ...command, requestId },
    (eventId) =>
      createHash("sha256")
        .update(
          JSON.stringify({
            command: command.mode,
            eventId,
            registrationId: command.registrationId,
            expectedVersion: command.expectedVersion,
            sessionId: command.sessionId,
          }),
        )
        .digest("hex"),
  );
}

export async function undoCheckInBtcRegistration(
  store: BtcExpansionStore,
  token: string | null,
  eventCode: string,
  input: unknown,
  requestId: string,
): Promise<BtcCheckInResult> {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "undo_check_in");
  const command = parseUndoCheckInCommand(input);
  return store.undoCheckIn(
    event.eventCode,
    principal.principalId,
    { ...command, requestId },
    (eventId) =>
      createHash("sha256")
        .update(
          JSON.stringify({
            command: "undo_check_in",
            eventId,
            registrationId: command.registrationId,
            expectedVersion: command.expectedVersion,
            reason: command.reason,
          }),
        )
        .digest("hex"),
  );
}

export async function reviewBtcRegistration(
  store: BtcExpansionStore,
  token: string | null,
  eventCode: string,
  input: unknown,
  requestId: string,
): Promise<BtcReviewResult> {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "approve_registration");
  const command = parseReviewCommand(input);
  return store.reviewRegistration(
    event.eventCode,
    principal.principalId,
    { ...command, requestId },
    (eventId) =>
      createHash("sha256")
        .update(
          JSON.stringify({
            command: command.decision,
            eventId,
            registrationId: command.registrationId,
            expectedVersion: command.expectedVersion,
            note: command.note ?? "",
          }),
        )
        .digest("hex"),
  );
}

export async function prepareBtcExport(
  store: BtcExpansionStore,
  token: string | null,
  eventCode: string,
): Promise<BtcExportSnapshot> {
  const { event } = await authorizeBtc(store, token, eventCode, "export");
  const snapshot = await store.exportSnapshot(event.eventCode);
  const { columns, tableRows, csvText } = buildRegistrationCsvSnapshot(snapshot.registrations);
  const summary = computeSummaryMetrics(snapshot.summary);
  return {
    eventCode: event.eventCode,
    eventName: snapshot.eventName,
    snapshotAt: summary.snapshotAt ?? new Date().toISOString(),
    summary,
    columns,
    rows: tableRows,
    csvText,
    ...(snapshot.feedbacks ? { feedbacks: snapshot.feedbacks } : {}),
  };
}

export async function listBtcClubs(store: BtcExpansionStore, token: string | null) {
  const principal = await requireBtcPrincipal(store, token);
  const [clubs, managedClubs] = await Promise.all([
    store.clubs(),
    store.managedClubs ? store.managedClubs(principal.principalId) : Promise.resolve([]),
  ]);
  return { clubs, managedClubs, role: principal.role };
}

export async function createBtcClub(store: BtcExpansionStore, token: string | null, input: unknown) {
  await requireBtcCapability(store, token, "manage_clubs", "Chỉ Quản trị viên được tạo câu lạc bộ mới.");
  const club = parseClubInput(input);
  const res = await store.createClub(club);
  if (res === "duplicate") {
    throw new AppError("VALIDATION", 422, "Mã đường dẫn CLB này đã tồn tại.", { slug: "Đổi tên hoặc mã CLB khác." });
  }
  return { slug: res };
}

export async function logoutBtc(store: BtcAccessStore, token: string | null) {
  const hash = sessionHash(token);
  if (hash) await store.revoke(hash);
}
