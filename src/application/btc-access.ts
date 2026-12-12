import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { BtcCheckInInput, BtcCheckInResult, BtcUndoCheckInInput, BtcUndoCheckInResult, BtcEvent, BtcEventDetail, BtcEventInput, BtcEventList, BtcRegistrationDetail, BtcRegistrationList, BtcRegistrationQuery, BtcTeam, BtcPermission, BtcPrincipal, BtcSummary, BtcUser, BtcUserInput, BtcUserUpdate, BtcWorkspace } from "../contracts/btc-access";
import { eventSlug, parseBtcCheckIn, parseBtcDisplayCode, parseBtcEmail, parseBtcEvent, parseBtcOtp, parseBtcUndoCheckIn, parseBtcUser, parseBtcUserUpdate } from "../domain/btc-access";
import { AppError } from "../domain/registration";
import { hashToken, sessionHash } from "./owner-access";

export type BtcSessionPrincipal = BtcPrincipal & { principalId: string };
export type BtcCheckInCommand = BtcCheckInInput & { principalId: string; requestId: string };
export type BtcUndoCheckInCommand = BtcUndoCheckInInput & { principalId: string; requestId: string };
export type LoginCodeIssue = { status: "issued"; displayName: string } | { status: "cooldown" | "unknown" };
export interface BtcAccessStore {
  issueLoginCode(email: string, hashFor: (principalId: string) => string): Promise<LoginCodeIssue>;
  verifyLoginCode(email: string, matches: (principalId: string, codeHash: string) => boolean, tokenHash: string, previousTokenHash: string | null): Promise<boolean>;
  principal(tokenHash: string): Promise<BtcSessionPrincipal | null>;
  events(principalId: string): Promise<BtcEvent[]>;
  event(principalId: string, eventCode: string): Promise<BtcEvent | null>;
  revoke(tokenHash: string): Promise<void>;
  summary(eventCode: string): Promise<BtcSummary>;
  eventDetail(eventCode: string): Promise<Pick<BtcEventDetail, "description" | "acceptingRegistrations">>;
  registrations(eventCode: string, query: BtcRegistrationQuery, limit: number): Promise<Omit<BtcRegistrationList, "limit">>;
  registrationDetail(eventCode: string, displayCode: string): Promise<BtcRegistrationDetail | null>;
  checkIn(eventCode: string, command: BtcCheckInCommand, fingerprint: (eventId: string) => string): Promise<BtcCheckInResult>;
  undoCheckIn(eventCode: string, command: BtcUndoCheckInCommand, fingerprint: (eventId: string) => string): Promise<BtcUndoCheckInResult>;
  team(eventCode: string): Promise<BtcTeam["team"]>;
  /** Thêm sự kiện với mã duy nhất bắt đầu bằng `slug`; trả mã đã dùng. */
  createEvent(slug: string, input: BtcEventInput): Promise<string>;
  users(): Promise<BtcUser[]>;
  createUser(input: BtcUserInput): Promise<string | "duplicate" | "unknown_event">;
  updateUser(id: string, input: BtcUserUpdate): Promise<"ok" | "not_found" | "unknown_event" | "last_admin">;
}
export interface BtcMailer { send(message: { to: string; subject: string; text: string; html: string }): Promise<void> }
export type BtcAuthorization = { principal: BtcSessionPrincipal; event: BtcEvent };

export function btcUnauthenticated() {
  return new AppError("NOT_AUTHENTICATED", 401, "Phiên đăng nhập BTC đã hết hạn hoặc chưa đăng nhập. Hãy đăng nhập lại bằng email.");
}
export function btcForbidden() {
  // Cùng một lỗi cho event không tồn tại, chưa phân công và thiếu quyền: không lộ event nào có thật.
  return new AppError("FORBIDDEN", 403, "Tài khoản BTC này không có quyền với sự kiện hoặc thao tác đã chọn.");
}
const otpHash = (principalId: string, code: string) => createHash("sha256").update(`force-btc-otp:${principalId}:${code}`).digest("hex");
function sameHash(a: string, b: string) { return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)); }
function otpMail(to: string, name: string, code: string) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return {
    to, subject: `Mã đăng nhập Force: ${code}`,
    text: `Chào ${name},\n\nMã đăng nhập không gian Ban tổ chức Force của bạn là: ${spaced}\n\nMã có hiệu lực trong 10 phút và chỉ dùng được một lần. Nếu bạn không yêu cầu, hãy bỏ qua email này.\n\nForce · Nền tảng sự kiện CLB`,
    html: `<!doctype html><html lang="vi"><body style="margin:0;background:#F5F8FF;font-family:Segoe UI,Arial,sans-serif;color:#182B3A">
<div style="max-width:480px;margin:32px auto;background:#fff;border:1px solid #D7DFE7;border-radius:16px;overflow:hidden">
<div style="background:#182B3A;color:#fff;padding:20px 28px;font-size:20px;font-weight:700"><span style="display:inline-block;background:#F97316;color:#182B3A;border-radius:8px;width:30px;text-align:center;margin-right:8px">f</span>force<span style="color:#F97316">.</span></div>
<div style="padding:28px">
<p style="margin:0 0 12px">Chào <strong>${name.replace(/[<>&"]/g, "")}</strong>,</p>
<p style="margin:0 0 20px">Dùng mã dưới đây để đăng nhập không gian Ban tổ chức:</p>
<p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:8px;text-align:center;background:#FFF0E2;border-radius:12px;padding:16px">${code}</p>
<p style="margin:0 0 8px;color:#546474;font-size:14px">Mã có hiệu lực trong <strong>10 phút</strong> và chỉ dùng được một lần.</p>
<p style="margin:0;color:#546474;font-size:14px">Nếu bạn không yêu cầu đăng nhập, hãy bỏ qua email này.</p>
</div><div style="border-top:1px solid #D7DFE7;padding:16px 28px;color:#546474;font-size:12px">Force · Nền tảng sự kiện CLB</div></div></body></html>`,
  };
}
/** Gửi mã OTP. Luôn trả cùng kết quả cho email lạ/bị khóa/đang chờ để không dò được ai là BTC. */
export async function requestBtcLoginCode(store: BtcAccessStore, mailer: BtcMailer, input: unknown) {
  const email = parseBtcEmail(input);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const issued = await store.issueLoginCode(email, (principalId) => otpHash(principalId, code));
  if (issued.status === "issued") {
    try { await mailer.send(otpMail(email, issued.displayName, code)); }
    catch { throw new AppError("TEMPORARY_FAILURE", 503, "Chưa gửi được email. Hãy thử lại sau ít phút."); }
  }
  return { sent: true as const };
}
export async function verifyBtcLoginCode(store: BtcAccessStore, input: unknown, previousToken: string | null) {
  const { email, code } = parseBtcOtp(input);
  const token = randomBytes(32).toString("hex");
  const ok = await store.verifyLoginCode(email, (principalId, codeHash) => sameHash(otpHash(principalId, code), codeHash), hashToken(token), sessionHash(previousToken));
  if (!ok) throw new AppError("NOT_AUTHENTICATED", 401, "Mã xác nhận không đúng hoặc đã hết hạn. Kiểm tra email mới nhất hoặc gửi lại mã.");
  return token;
}
/** Guard dùng chung cho mọi API BTC (US-06…11): phiên trước, rồi membership/quyền của đúng event. */
export async function requireBtcPrincipal(store: BtcAccessStore, token: string | null) {
  const hash = sessionHash(token);
  const principal = hash ? await store.principal(hash) : null;
  if (!principal) throw btcUnauthenticated();
  return principal;
}
export async function requireBtcAdmin(store: BtcAccessStore, token: string | null, message = "Chỉ Ban tổ chức được quản lý người dùng.") {
  const principal = await requireBtcPrincipal(store, token);
  if (principal.role !== "admin") throw new AppError("FORBIDDEN", 403, message);
  return principal;
}
export async function authorizeBtc(store: BtcAccessStore, token: string | null, eventCode: string, permission: BtcPermission): Promise<BtcAuthorization> {
  const principal = await requireBtcPrincipal(store, token);
  const event = await store.event(principal.principalId, eventCode);
  if (!event || !event.permissions.includes(permission)) throw btcForbidden();
  return { principal, event };
}
const publicPrincipal = ({ displayName, email, role }: BtcSessionPrincipal): BtcPrincipal => ({ displayName, email, role });
export async function listBtcEvents(store: BtcAccessStore, token: string | null): Promise<BtcEventList> {
  const principal = await requireBtcPrincipal(store, token);
  return { principal: publicPrincipal(principal), events: await store.events(principal.principalId) };
}
export async function getBtcWorkspace(store: BtcAccessStore, token: string | null, eventCode: string): Promise<BtcWorkspace> {
  const { principal, event } = await authorizeBtc(store, token, eventCode, "read");
  return { principal: publicPrincipal(principal), event: { ...event, ...await store.eventDetail(event.eventCode) } };
}
export const BTC_REGISTRATION_LIMIT = 500;
/** Danh sách người đăng ký (AC-07.1/07.2, chỉ xem): cần `read` trên đúng event, không lộ hash/secret. */
export async function listBtcRegistrations(store: BtcAccessStore, token: string | null, eventCode: string, query: BtcRegistrationQuery): Promise<BtcRegistrationList> {
  const { event } = await authorizeBtc(store, token, eventCode, "read");
  return { ...await store.registrations(event.eventCode, query, BTC_REGISTRATION_LIMIT), limit: BTC_REGISTRATION_LIMIT };
}
/** Chi tiết một hồ sơ thuộc sự kiện (AC-07.3, chỉ xem): xác thực phiên + quyền `read` trước khi đọc, không lộ hồ sơ sự kiện khác. */
export async function getBtcRegistrationDetail(store: BtcAccessStore, token: string | null, eventCode: string, displayCode: unknown): Promise<BtcRegistrationDetail> {
  const { event } = await authorizeBtc(store, token, eventCode, "read");
  const normalizedCode = parseBtcDisplayCode(displayCode);
  const detail = await store.registrationDetail(event.eventCode, normalizedCode);
  if (!detail) throw new AppError("NOT_FOUND", 404, "Không tìm thấy người đăng ký này trong sự kiện.");
  return detail;
}
export function checkInFingerprint(command: BtcCheckInInput, eventId: string) {
  return createHash("sha256").update(JSON.stringify({
    command: "check_in",
    eventId,
    registrationId: command.registrationId,
    expectedVersion: command.expectedVersion,
  })).digest("hex");
}
/** Ghi nhận tham dự đúng một lần (AC-08.1…08.4): `principalId` chỉ lấy từ guard server, không lấy từ body. */
export async function checkInBtcRegistrationWithAuth(store: BtcAccessStore, auth: BtcAuthorization, input: unknown, requestId: string): Promise<BtcCheckInResult> {
  if (!auth.event.permissions.includes("check_in")) throw btcForbidden();
  const parsed = parseBtcCheckIn(input);
  return store.checkIn(
    auth.event.eventCode,
    { ...parsed, principalId: auth.principal.principalId, requestId },
    (eventId) => checkInFingerprint(parsed, eventId),
  );
}
export async function checkInBtcRegistration(store: BtcAccessStore, token: string | null, eventCode: string, input: unknown, requestId: string): Promise<BtcCheckInResult> {
  const auth = await authorizeBtc(store, token, eventCode, "check_in");
  return checkInBtcRegistrationWithAuth(store, auth, input, requestId);
}
export function undoCheckInFingerprint(command: BtcUndoCheckInInput, eventId: string) {
  return createHash("sha256").update(JSON.stringify({
    command: "undo_check_in",
    eventId,
    registrationId: command.registrationId,
    expectedVersion: command.expectedVersion,
    reason: command.reason,
  })).digest("hex");
}
/** Hoàn tác checked → registered cùng audit, receipt và kiểm replay theo BTC scope. */
export async function undoCheckInBtcRegistrationWithAuth(store: BtcAccessStore, auth: BtcAuthorization, input: unknown, requestId: string): Promise<BtcUndoCheckInResult> {
  if (!auth.event.permissions.includes("undo_check_in")) throw btcForbidden();
  const parsed = parseBtcUndoCheckIn(input);
  return store.undoCheckIn(
    auth.event.eventCode,
    { ...parsed, principalId: auth.principal.principalId, requestId },
    (eventId) => undoCheckInFingerprint(parsed, eventId),
  );
}
export async function undoCheckInBtcRegistration(store: BtcAccessStore, token: string | null, eventCode: string, input: unknown, requestId: string): Promise<BtcUndoCheckInResult> {
  const auth = await authorizeBtc(store, token, eventCode, "undo_check_in");
  return undoCheckInBtcRegistrationWithAuth(store, auth, input, requestId);
}
/** Ban tổ chức của sự kiện: quản trị đang hoạt động + thành viên được phân công, kèm quyền. */
export async function getBtcTeam(store: BtcAccessStore, token: string | null, eventCode: string): Promise<BtcTeam> {
  const { event } = await authorizeBtc(store, token, eventCode, "read");
  return { team: await store.team(event.eventCode) };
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
const unknownEvent = () => new AppError("VALIDATION", 422, "Kiểm tra lại phân công sự kiện.", { memberships: "Có sự kiện không tồn tại." });
export async function createBtcUser(store: BtcAccessStore, token: string | null, input: unknown) {
  await requireBtcAdmin(store, token);
  const user = parseBtcUser(input);
  const result = await store.createUser(user);
  if (result === "duplicate") throw new AppError("VALIDATION", 422, "Email này đã có trong danh sách người dùng.", { email: "Email đã được thêm trước đó." });
  if (result === "unknown_event") throw unknownEvent();
  return { id: result };
}
export async function updateBtcUser(store: BtcAccessStore, token: string | null, id: string, input: unknown) {
  const actor = await requireBtcAdmin(store, token);
  if (!/^[1-9]\d{0,18}$/.test(id)) throw new AppError("NOT_FOUND", 404, "Không tìm thấy người dùng.");
  const update = parseBtcUserUpdate(input);
  if (id === actor.principalId && (update.disabled || update.role !== "admin")) {
    throw new AppError("VALIDATION", 422, "Bạn không thể tự khóa hoặc tự bỏ vai trò Ban tổ chức của mình.", { role: "Nhờ người khác trong Ban tổ chức thực hiện." });
  }
  const result = await store.updateUser(id, update);
  if (result === "not_found") throw new AppError("NOT_FOUND", 404, "Không tìm thấy người dùng.");
  if (result === "unknown_event") throw unknownEvent();
  if (result === "last_admin") throw new AppError("VALIDATION", 422, "Cần giữ ít nhất một tài khoản Ban tổ chức đang hoạt động.", { role: "Cần ít nhất một Ban tổ chức." });
  return { id };
}
/** D-14: chỉ Ban tổ chức (role admin) tạo sự kiện; cộng tác viên 403. */
export async function createBtcEvent(store: BtcAccessStore, token: string | null, input: unknown) {
  await requireBtcAdmin(store, token, "Chỉ Ban tổ chức được tạo sự kiện.");
  const event = parseBtcEvent(input);
  return { eventCode: await store.createEvent(eventSlug(event.name), event) };
}
export async function logoutBtc(store: BtcAccessStore, token: string | null) {
  const hash = sessionHash(token);
  if (hash) await store.revoke(hash);
}
