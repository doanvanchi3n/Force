import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { authorizeBtc, BTC_REGISTRATION_LIMIT, checkInBtcRegistration, checkInBtcRegistrationWithAuth, checkInFingerprint, undoCheckInBtcRegistration, undoCheckInFingerprint, createBtcEvent, createBtcUser, getBtcRegistrationDetail, getBtcTeam, listBtcRegistrations, getBtcSummary, getBtcWorkspace, listBtcEvents, listBtcUsers, logoutBtc, requestBtcLoginCode, updateBtcUser, verifyBtcLoginCode, type BtcAccessStore, type BtcMailer } from "../../src/application/btc-access";
import { cancelFingerprint, hashToken } from "../../src/application/owner-access";
import type { BtcCheckInResult, BtcEvent, BtcRegistrationDetail } from "../../src/contracts/btc-access";
import { eventSlug, isBtcPermission, parseBtcCheckIn, parseBtcUndoCheckIn, parseBtcDisplayCode, parseBtcEmail, parseBtcEvent, vnLocalToIso, parseBtcRegistrationQuery, parseBtcOtp, parseBtcUser, parseBtcUserUpdate } from "../../src/domain/btc-access";
import { AppError } from "../../src/domain/registration";

const token = "b".repeat(64);
const adminToken = "c".repeat(64);
const eventA: BtcEvent = { eventCode: "event-a", name: "A", startsAt: "2026-12-20T02:00:00.000Z", endsAt: "2026-12-20T04:00:00.000Z", timezone: "Asia/Ho_Chi_Minh", location: "Phòng A", permissions: ["read", "check_in"] };
const member = { principalId: "7", displayName: "BTC Thử", email: "btc@example.com", role: "member" as const };
const admin = { principalId: "1", displayName: "Quản trị", email: "admin@example.com", role: "admin" as const };
function store(overrides: Partial<BtcAccessStore> = {}): BtcAccessStore {
  return {
    issueLoginCode: vi.fn(async () => ({ status: "issued" as const, displayName: "BTC Thử" })),
    verifyLoginCode: vi.fn(async () => true),
    principal: vi.fn(async (hash: string) => hash === hashToken(token) ? member : hash === hashToken(adminToken) ? admin : null),
    events: vi.fn(async () => [eventA]),
    event: vi.fn(async (_id: string, code: string) => code === "event-a" ? eventA : null),
    revoke: vi.fn(async () => undefined),
    summary: vi.fn(async () => ({ total: 3, registered: 1, checked: 1, cancelled: 1 })),
    users: vi.fn(async () => []),
    createUser: vi.fn(async () => "9"),
    updateUser: vi.fn(async () => "ok" as const),
    eventDetail: vi.fn(async () => ({ description: "Mô tả A", acceptingRegistrations: true })),
    registrations: vi.fn(async () => ({ registrations: [], matched: 0, eventTotal: 0 })),
    registrationDetail: vi.fn(async () => null),
    checkIn: vi.fn(async (_code, cmd): Promise<BtcCheckInResult> => ({
      registrationId: cmd.registrationId,
      displayCode: `FORCE-${cmd.registrationId.padStart(3, "0")}`,
      status: "checked",
      version: cmd.expectedVersion + 1,
      checkedAt: "2026-12-20T02:05:00.000Z",
    })),
    undoCheckIn: vi.fn(async (_code, cmd) => ({
      registrationId: cmd.registrationId,
      displayCode: `FORCE-${cmd.registrationId.padStart(3, "0")}`,
      status: "registered" as const,
      version: cmd.expectedVersion + 1,
      checkedAt: null,
    })),
    team: vi.fn(async () => []),
    createEvent: vi.fn(async (slug: string) => slug),
    ...overrides,
  };
}
const mailer = (): BtcMailer & { send: ReturnType<typeof vi.fn> } => ({ send: vi.fn(async () => undefined) });
const otpOf = (principalId: string, code: string) => createHash("sha256").update(`force-btc-otp:${principalId}:${code}`).digest("hex");

describe("US-06 parse email/OTP và người dùng BTC", () => {
  it("email chuẩn hóa chữ thường, từ chối sai định dạng bằng lỗi trường email", () => {
    expect(parseBtcEmail({ email: "  Ngan@Example.COM " })).toBe("ngan@example.com");
    for (const email of ["", "ngan", "a@b", 12, null, `${"a".repeat(250)}@example.com`])
      expect(() => parseBtcEmail({ email })).toThrowError(expect.objectContaining({ status: 422, fieldErrors: expect.objectContaining({ email: expect.any(String) }) }));
    for (const input of [null, [], "ngan@example.com"]) expect(() => parseBtcEmail(input)).toThrow();
  });

  describe("US-09 hoàn tác tham dự có dấu vết", () => {
    const validKey = "550e8400-e29b-41d4-a716-446655440000";
    const requestId = "11111111-2222-4333-8444-555555555555";
    it("lý do trim 1–300 code point hợp lệ; trống/NUL/301 ký tự/NUL phía ngoài bị từ chối", () => {
      expect(parseBtcUndoCheckIn({ registrationId: "8", expectedVersion: 2, requestKey: validKey, reason: "  Nhập nhầm người  " }))
        .toEqual({ registrationId: "8", expectedVersion: 2, requestKey: validKey, reason: "Nhập nhầm người" });
      expect([...parseBtcUndoCheckIn({ registrationId: "8", expectedVersion: 2, requestKey: validKey, reason: "😀".repeat(300) }).reason]).toHaveLength(300);
      for (const reason of ["", "   ", "a".repeat(301), "\0", "x\0y"]) {
        expect(() => parseBtcUndoCheckIn({ registrationId: "8", expectedVersion: 2, requestKey: validKey, reason }))
          .toThrowError(expect.objectContaining({ code: "VALIDATION", status: 422, fieldErrors: expect.objectContaining({ reason: expect.any(String) }) }));
      }
    });
    it("fingerprint gồm lý do trim và use case chỉ gọi store với quyền/phiên principal server", async () => {
      const parsed = { registrationId: "8", expectedVersion: 2, requestKey: validKey, reason: "Nhập nhầm người" };
      expect(undoCheckInFingerprint(parsed, "5")).toMatch(/^[0-9a-f]{64}$/);
      expect(undoCheckInFingerprint({ ...parsed, reason: "Lý do khác" }, "5")).not.toBe(undoCheckInFingerprint(parsed, "5"));
      expect(undoCheckInFingerprint(parsed, "6")).not.toBe(undoCheckInFingerprint(parsed, "5"));
      const readOnly = store({ event: vi.fn(async () => ({ ...eventA, permissions: ["read"] as BtcEvent["permissions"] })) });
      await expect(undoCheckInBtcRegistration(readOnly, token, "event-a", parsed, requestId)).rejects.toMatchObject({ status: 403 });
      expect(readOnly.undoCheckIn).not.toHaveBeenCalled();
      let makeFp: ((eventId: string) => string) | undefined;
      const ok = store({
        event: vi.fn(async () => ({ ...eventA, permissions: ["read", "undo_check_in"] as BtcEvent["permissions"] })),
        undoCheckIn: vi.fn(async (_code, cmd, fp) => { makeFp = fp; return { registrationId: cmd.registrationId, displayCode: "FORCE-008", status: "registered" as const, version: 3, checkedAt: null }; }),
      });
      const result = await undoCheckInBtcRegistration(ok, token, "event-a", { ...parsed, reason: "  Nhập nhầm người  ", principalId: "999" }, requestId);
      expect(result).toEqual({ registrationId: "8", displayCode: "FORCE-008", status: "registered", version: 3, checkedAt: null });
      expect(ok.undoCheckIn).toHaveBeenCalledWith(
        "event-a",
        { ...parsed, reason: "Nhập nhầm người", principalId: "7", requestId },
        expect.any(Function),
      );
      expect(makeFp!("42")).toBe(undoCheckInFingerprint(parsed, "42"));
    });
  });
  it("OTP đúng 6 chữ số, cho phép khoảng trắng khi dán", () => {
    expect(parseBtcOtp({ email: "a@example.com", code: "123 456" })).toEqual({ email: "a@example.com", code: "123456" });
    for (const code of ["", "12345", "1234567", "12345a", "１２３４５６", 123456, null])
      expect(() => parseBtcOtp({ email: "a@example.com", code })).toThrowError(expect.objectContaining({ status: 422, fieldErrors: expect.objectContaining({ code: expect.any(String) }) }));
    expect(() => parseBtcOtp({ email: "x", code: "123456" })).toThrowError(expect.objectContaining({ fieldErrors: expect.objectContaining({ email: expect.any(String) }) }));
  });
  it("chỉ năm quyền đã định nghĩa", () => {
    expect(["read", "check_in", "undo_check_in", "report", "export"].every(isBtcPermission)).toBe(true);
    for (const value of ["admin", "READ", "", null, "btc"]) expect(isBtcPermission(value)).toBe(false);
  });
  it("người dùng: chuẩn hóa tên, luôn có read, sắp quyền theo thứ tự; quản trị bỏ phân công", () => {
    expect(parseBtcUser({ email: "Minh@Example.com", displayName: "  Trần   Minh ", role: "member", memberships: [{ eventCode: "event-a", permissions: ["export", "check_in"] }] }))
      .toEqual({ email: "minh@example.com", displayName: "Trần Minh", role: "member", memberships: [{ eventCode: "event-a", permissions: ["read", "check_in", "export"] }] });
    expect(parseBtcUser({ email: "a@example.com", displayName: "Quản trị", role: "admin", memberships: [{ eventCode: "x", permissions: ["read"] }] }).memberships).toEqual([]);
    const invalid = [
      { email: "a@example.com", displayName: "A", role: "member", memberships: [] },
      { email: "a@example.com", displayName: "An", role: "owner", memberships: [] },
      { email: "a@example.com", displayName: "An", role: "member", memberships: [{ eventCode: "event-a", permissions: ["admin"] }] },
      { email: "a@example.com", displayName: "An", role: "member", memberships: [{ eventCode: "event-a", permissions: [] }, { eventCode: "event-a", permissions: [] }] },
      { email: "a@example.com", displayName: "An", role: "member", memberships: [{ eventCode: "Event A", permissions: [] }] },
      { email: "a@example.com", displayName: "An", role: "member", memberships: "event-a" },
      { email: "sai", displayName: "An", role: "member", memberships: [] },
    ];
    for (const input of invalid) expect(() => parseBtcUser(input)).toThrowError(expect.objectContaining({ code: "VALIDATION", status: 422 }));
    expect(() => parseBtcUserUpdate({ displayName: "An", role: "member", memberships: [] })).toThrowError(expect.objectContaining({ fieldErrors: expect.objectContaining({ disabled: expect.any(String) }) }));
    expect(parseBtcUserUpdate({ displayName: "An", role: "member", disabled: true, memberships: [], email: "doi@example.com" })).toEqual({ displayName: "An", role: "member", disabled: true, memberships: [] });
  });
});
describe("US-06 OTP qua email", () => {
  it("gửi mã 6 số qua mailer, store chỉ nhận hash gắn principal, không lưu mã thô", async () => {
    let hashFor: ((id: string) => string) | undefined;
    const s = store({ issueLoginCode: vi.fn(async (_email, fn) => { hashFor = fn; return { status: "issued" as const, displayName: "BTC <Thử>" }; }) });
    const m = mailer();
    expect(await requestBtcLoginCode(s, m, { email: "BTC@example.com" })).toEqual({ sent: true });
    expect(s.issueLoginCode).toHaveBeenCalledWith("btc@example.com", expect.any(Function));
    const message = m.send.mock.calls[0][0];
    const code = message.subject.match(/(\d{6})$/)![1];
    expect(message.to).toBe("btc@example.com");
    expect(message.text).toContain(`${code.slice(0, 3)} ${code.slice(3)}`);
    expect(message.html).toContain(code); expect(message.html).not.toContain("<Thử>");
    expect(hashFor!("7")).toBe(otpOf("7", code)); expect(hashFor!("7")).not.toContain(code);
  });
  it("email lạ/bị khóa/đang chờ gửi lại → cùng kết quả, không gửi mail; mailer lỗi → 503", async () => {
    for (const status of ["unknown", "cooldown"] as const) {
      const m = mailer();
      expect(await requestBtcLoginCode(store({ issueLoginCode: vi.fn(async () => ({ status })) }), m, { email: "x@example.com" })).toEqual({ sent: true });
      expect(m.send).not.toHaveBeenCalled();
    }
    await expect(requestBtcLoginCode(store(), { send: vi.fn(async () => { throw new Error("smtp"); }) }, { email: "btc@example.com" })).rejects.toMatchObject({ status: 503 });
    await expect(requestBtcLoginCode(store(), mailer(), { email: "sai" })).rejects.toMatchObject({ status: 422 });
  });
  it("xác minh: so hash theo principal, trả token 256 bit mới, thu hồi phiên trước; sai → 401", async () => {
    let matches: ((id: string, hash: string) => boolean) | undefined;
    const s = store({ verifyLoginCode: vi.fn(async (_email, fn) => { matches = fn; return true; }) });
    const issued = await verifyBtcLoginCode(s, { email: "btc@example.com", code: "123456" }, token);
    expect(issued).toMatch(/^[0-9a-f]{64}$/);
    expect(s.verifyLoginCode).toHaveBeenCalledWith("btc@example.com", expect.any(Function), hashToken(issued), hashToken(token));
    expect(matches!("7", otpOf("7", "123456"))).toBe(true);
    expect(matches!("8", otpOf("7", "123456"))).toBe(false);
    expect(matches!("7", otpOf("7", "654321"))).toBe(false);
    await expect(verifyBtcLoginCode(store({ verifyLoginCode: vi.fn(async () => false) }), { email: "btc@example.com", code: "123456" }, null)).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
  });
});
describe("US-06 guard BTC", () => {
  it("AC-06.2: không phiên/phiên sai → 401 trước khi đọc membership", async () => {
    for (const value of [null, "", "nope", "f".repeat(64)]) {
      const s = store();
      await expect(authorizeBtc(s, value, "event-a", "read")).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
      await expect(listBtcEvents(s, value)).rejects.toMatchObject({ status: 401 });
      await expect(listBtcUsers(s, value)).rejects.toMatchObject({ status: 401 });
      expect(s.event).not.toHaveBeenCalled(); expect(s.events).not.toHaveBeenCalled(); expect(s.users).not.toHaveBeenCalled();
    }
  });
  it("AC-06.1/06.3: chỉ event có membership và đúng quyền; sai event/thiếu quyền cùng 403", async () => {
    const s = store();
    expect(await getBtcWorkspace(s, token, "event-a")).toEqual({ principal: { displayName: "BTC Thử", email: "btc@example.com", role: "member" }, event: { ...eventA, description: "Mô tả A", acceptingRegistrations: true } });
    expect((await authorizeBtc(s, token, "event-a", "check_in")).event.eventCode).toBe("event-a");
    for (const [code, permission] of [["event-b", "read"], ["khong-ton-tai", "read"], ["event-a", "export"], ["event-a", "undo_check_in"]] as const) {
      const error = await authorizeBtc(s, token, code, permission).catch((e) => e);
      expect(error).toMatchObject({ code: "FORBIDDEN", status: 403 });
      expect(error.message).not.toContain(code);
    }
    expect(s.event).toHaveBeenCalledWith("7", "event-b");
  });
  it("danh sách không lộ principalId; logout chỉ thu hồi khi token đúng định dạng", async () => {
    const result = await listBtcEvents(store(), token);
    expect(result).toEqual({ principal: { displayName: "BTC Thử", email: "btc@example.com", role: "member" }, events: [eventA] });
    expect(JSON.stringify(result)).not.toContain("principalId");
    const s = store(); await logoutBtc(s, null); await logoutBtc(s, "x"); expect(s.revoke).not.toHaveBeenCalled();
    await logoutBtc(s, token); expect(s.revoke).toHaveBeenCalledWith(hashToken(token));
  });
  it("số liệu tổng quan cần quyền report đúng event, không gọi store khi bị chặn", async () => {
    const s = store({ event: vi.fn(async (_id: string, code: string) => code === "event-a" ? { ...eventA, permissions: ["read", "report"] as BtcEvent["permissions"] } : null) });
    expect(await getBtcSummary(s, token, "event-a")).toEqual({ total: 3, registered: 1, checked: 1, cancelled: 1 });
    expect(s.summary).toHaveBeenCalledWith("event-a");
    const readOnly = store();
    await expect(getBtcSummary(readOnly, token, "event-a")).rejects.toMatchObject({ status: 403 });
    await expect(getBtcSummary(readOnly, null, "event-a")).rejects.toMatchObject({ status: 401 });
    await expect(getBtcSummary(readOnly, token, "event-b")).rejects.toMatchObject({ status: 403 });
    expect(readOnly.summary).not.toHaveBeenCalled();
  });
});
describe("D-13 tab sự kiện: người đăng ký và ban tổ chức", () => {
  it("query tìm kiếm: trim, gộp khoảng trắng, tối đa 80 ký tự; trạng thái lạ bị bỏ", () => {
    expect(parseBtcRegistrationQuery(new URLSearchParams("q=  Ngọc   Linh &status=checked"))).toEqual({ q: "Ngọc Linh", status: "checked" });
    expect(parseBtcRegistrationQuery(new URLSearchParams(`q=${"a".repeat(100)}&status=admin`))).toEqual({ q: "a".repeat(80), status: null });
    expect(parseBtcRegistrationQuery(new URLSearchParams())).toEqual({ q: "", status: null });
  });
  it("cần read trên đúng event trước khi đọc danh sách/ban tổ chức; giới hạn số dòng", async () => {
    const s = store();
    expect(await listBtcRegistrations(s, token, "event-a", { q: "linh", status: null })).toEqual({ registrations: [], matched: 0, eventTotal: 0, limit: BTC_REGISTRATION_LIMIT });
    expect(s.registrations).toHaveBeenCalledWith("event-a", { q: "linh", status: null }, BTC_REGISTRATION_LIMIT);
    expect(await getBtcTeam(s, token, "event-a")).toEqual({ team: [] });
    const blocked = store();
    for (const [value, code, status] of [[null, "event-a", 401], [token, "event-b", 403]] as const) {
      await expect(listBtcRegistrations(blocked, value, code, { q: "", status: null })).rejects.toMatchObject({ status });
      await expect(getBtcTeam(blocked, value, code)).rejects.toMatchObject({ status });
    }
    expect(blocked.registrations).not.toHaveBeenCalled(); expect(blocked.team).not.toHaveBeenCalled();
  });
});
describe("D-14 Ban tổ chức tạo sự kiện", () => {
  const now = Date.parse("2026-12-04T00:00:00Z");
  const valid = { name: "  Workshop   Phỏng vấn ", description: "Mô tả đủ dài\r\nDòng hai", startsAt: "2026-12-20T18:00", endsAt: "2026-12-20T20:30", location: "Hội trường A", acceptingRegistrations: true };
  it("giờ Việt Nam → ISO UTC; từ chối ngày giờ không có thật", () => {
    expect(vnLocalToIso("2026-12-20T18:00")).toBe("2026-12-20T11:00:00.000Z");
    expect(vnLocalToIso("2026-12-21T03:00")).toBe("2026-12-20T20:00:00.000Z");
    for (const value of ["2026-02-30T10:00", "2026-12-20T24:00", "2026-12-20 18:00", "2026-12-20T18:00:00", "", 5, null]) expect(vnLocalToIso(value)).toBeNull();
  });
  it("mã đường dẫn bỏ dấu tiếng Việt, gạch nối, tối đa 60, không trùng trang tạo", () => {
    expect(eventSlug("Đêm giao lưu Tân sinh viên 2026!")).toBe("dem-giao-luu-tan-sinh-vien-2026");
    expect(eventSlug("Workshop: Tự tin thuyết trình")).toBe("workshop-tu-tin-thuyet-trinh");
    expect(eventSlug("!!!")).toBe("su-kien"); expect(eventSlug("New")).toBe("su-kien-new");
    expect(eventSlug("a ".repeat(80)).length).toBeLessThanOrEqual(60); expect(eventSlug("a ".repeat(80))).not.toMatch(/-$/);
  });
  it("chuẩn hóa form hợp lệ; báo lỗi từng trường", () => {
    expect(parseBtcEvent(valid, now)).toEqual({ name: "Workshop Phỏng vấn", description: "Mô tả đủ dài\nDòng hai", startsAt: "2026-12-20T11:00:00.000Z", endsAt: "2026-12-20T13:30:00.000Z", location: "Hội trường A", acceptingRegistrations: true });
    const cases: [Record<string, unknown>, string][] = [
      [{ name: "Ngắn" }, "name"], [{ description: "ngắn" }, "description"], [{ location: "A" }, "location"],
      [{ startsAt: "2026-12-01T10:00" }, "startsAt"], [{ startsAt: "x" }, "startsAt"], [{ endsAt: "2026-12-20T17:00" }, "endsAt"],
      [{ endsAt: "2027-01-20T17:00" }, "endsAt"], [{ acceptingRegistrations: "true" }, "acceptingRegistrations"],
    ];
    for (const [patch, field] of cases) expect(() => parseBtcEvent({ ...valid, ...patch }, now)).toThrowError(expect.objectContaining({ status: 422, fieldErrors: expect.objectContaining({ [field]: expect.any(String) }) }));
  });
  it("chỉ Ban tổ chức (admin) tạo được; cộng tác viên 403 trước khi ghi", async () => {
    const s = store();
    await expect(createBtcEvent(s, token, valid)).rejects.toMatchObject({ status: 403 });
    await expect(createBtcEvent(s, null, valid)).rejects.toMatchObject({ status: 401 });
    expect(s.createEvent).not.toHaveBeenCalled();
    const future = { ...valid, startsAt: "2099-12-20T18:00", endsAt: "2099-12-20T20:30" };
    expect(await createBtcEvent(s, adminToken, future)).toEqual({ eventCode: "workshop-phong-van" });
    expect(s.createEvent).toHaveBeenCalledWith("workshop-phong-van", expect.objectContaining({ name: "Workshop Phỏng vấn" }));
  });
});
describe("US-06 quản lý người dùng (D-12)", () => {
  const input = { email: "minh@example.com", displayName: "Minh", role: "member", memberships: [{ eventCode: "event-a", permissions: ["read"] }] };
  const update = { displayName: "Quản trị", role: "admin", disabled: false, memberships: [] };
  it("chỉ quản trị: thành viên 403 trước khi đọc/ghi", async () => {
    const s = store();
    await expect(listBtcUsers(s, token)).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(createBtcUser(s, token, input)).rejects.toMatchObject({ status: 403 });
    await expect(updateBtcUser(s, token, "9", update)).rejects.toMatchObject({ status: 403 });
    expect(s.users).not.toHaveBeenCalled(); expect(s.createUser).not.toHaveBeenCalled(); expect(s.updateUser).not.toHaveBeenCalled();
    expect(await listBtcUsers(s, adminToken)).toEqual({ principal: { displayName: "Quản trị", email: "admin@example.com", role: "admin" }, users: [] });
  });
  it("tạo: trùng email/event lạ → 422 có lỗi trường", async () => {
    expect(await createBtcUser(store(), adminToken, input)).toEqual({ id: "9" });
    await expect(createBtcUser(store({ createUser: vi.fn(async () => "duplicate" as const) }), adminToken, input)).rejects.toMatchObject({ status: 422, fieldErrors: { email: expect.any(String) } });
    await expect(createBtcUser(store({ createUser: vi.fn(async () => "unknown_event" as const) }), adminToken, input)).rejects.toMatchObject({ status: 422, fieldErrors: { memberships: expect.any(String) } });
  });
  it("sửa: không tự khóa/tự hạ quyền; id sai/không có → 404; quản trị cuối → 422", async () => {
    const s = store();
    for (const self of [{ ...update, disabled: true }, { ...update, role: "member" }]) await expect(updateBtcUser(s, adminToken, "1", self)).rejects.toMatchObject({ status: 422 });
    expect(s.updateUser).not.toHaveBeenCalled();
    expect(await updateBtcUser(s, adminToken, "1", update)).toEqual({ id: "1" });
    for (const id of ["0", "abc", "1.5", "9".repeat(20)]) await expect(updateBtcUser(store(), adminToken, id, update)).rejects.toMatchObject({ status: 404 });
    await expect(updateBtcUser(store({ updateUser: vi.fn(async () => "not_found" as const) }), adminToken, "9", update)).rejects.toMatchObject({ status: 404 });
    await expect(updateBtcUser(store({ updateUser: vi.fn(async () => "last_admin" as const) }), adminToken, "9", { ...update, role: "member" })).rejects.toMatchObject({ status: 422 });
  });
});
describe("US-07 tìm/lọc và chi tiết người đăng ký", () => {
  const sampleDetail: BtcRegistrationDetail = {
    registrationId: "1", displayCode: "FORCE-001", eventCode: "event-a",
    name: "Nguyễn Lan", email: "lan@example.test", status: "registered",
    version: 1, createdAt: "2026-12-01T01:00:00.000Z", checkedAt: null,
  };
  it("parseBtcDisplayCode chuẩn hóa FORCE-<số> và chặn định dạng sai bằng 422", () => {
    expect(parseBtcDisplayCode("FORCE-001")).toBe("FORCE-001");
    expect(parseBtcDisplayCode("  force-042 ")).toBe("FORCE-042");
    expect(parseBtcDisplayCode("FORCE-1000")).toBe("FORCE-1000");
    expect(parseBtcDisplayCode("FORCE-9223372036854775807")).toBe("FORCE-9223372036854775807");
    for (const bad of ["", "  ", null, 1, "001", "FORCE-", "FORCE-000", "FORCE-1", "FORCE-01", "FORCE-0001", "FORCE-abc", "ABC-001", "FORCE-9223372036854775808"]) {
      expect(() => parseBtcDisplayCode(bad)).toThrowError(expect.objectContaining({ code: "VALIDATION", status: 422 }));
    }
  });
  it("parseBtcRegistrationQuery giữ %/_ và loại NUL", () => {
    expect(parseBtcRegistrationQuery(new URLSearchParams("q=100%25_test\0&status=registered"))).toEqual({ q: "100%_test", status: "registered" });
  });
  it("getBtcRegistrationDetail: kiểm tra 401/403 trước, rồi 422/404 và trả đủ detail khi hợp lệ", async () => {
    const okStore = store({ registrationDetail: vi.fn(async () => sampleDetail) });
    expect(await getBtcRegistrationDetail(okStore, token, "event-a", " force-001 ")).toEqual(sampleDetail);
    expect(okStore.registrationDetail).toHaveBeenCalledWith("event-a", "FORCE-001");

    const unauthStore = store();
    await expect(getBtcRegistrationDetail(unauthStore, null, "event-a", "bad")).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
    await expect(getBtcRegistrationDetail(unauthStore, "invalid", "event-a", "FORCE-001")).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
    expect(unauthStore.registrationDetail).not.toHaveBeenCalled();

    const forbiddenStore = store({ event: vi.fn(async (_id: string, code: string) => code === "event-a" ? { ...eventA, permissions: [] } : null) });
    await expect(getBtcRegistrationDetail(forbiddenStore, token, "event-b", "bad")).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(getBtcRegistrationDetail(forbiddenStore, token, "event-a", "FORCE-001")).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    expect(forbiddenStore.registrationDetail).not.toHaveBeenCalled();

    const missingStore = store();
    await expect(getBtcRegistrationDetail(missingStore, token, "event-a", "FORCE-abc")).rejects.toMatchObject({ code: "VALIDATION", status: 422 });
    expect(missingStore.registrationDetail).not.toHaveBeenCalled();
    await expect(getBtcRegistrationDetail(missingStore, token, "event-a", "FORCE-999")).rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
    expect(missingStore.registrationDetail).toHaveBeenCalledWith("event-a", "FORCE-999");
  });
});

describe("US-08 ghi nhận tham dự đúng một lần (parse, fingerprint, use case)", () => {
  const validKey = "550E8400-E29B-41D4-A716-446655440000";
  const requestId = "11111111-2222-4333-8444-555555555555";

  it("parseBtcCheckIn chuẩn hóa requestKey chữ thường, giữ biên bigint/integer và chặn input sai bằng 422", () => {
    expect(parseBtcCheckIn({ registrationId: "1", expectedVersion: 1, requestKey: validKey, principalId: "999", role: "admin" })).toEqual({
      registrationId: "1",
      expectedVersion: 1,
      requestKey: validKey.toLowerCase(),
    });
    expect(parseBtcCheckIn({ registrationId: "9223372036854775807", expectedVersion: 2_147_483_647, requestKey: validKey.toLowerCase() })).toEqual({
      registrationId: "9223372036854775807",
      expectedVersion: 2_147_483_647,
      requestKey: validKey.toLowerCase(),
    });

    const badInputs: unknown[] = [
      null, undefined, [], "1", 42, {},
      { registrationId: "", expectedVersion: 1, requestKey: validKey },
      { registrationId: "0", expectedVersion: 1, requestKey: validKey },
      { registrationId: "01", expectedVersion: 1, requestKey: validKey },
      { registrationId: "-1", expectedVersion: 1, requestKey: validKey },
      { registrationId: " 1 ", expectedVersion: 1, requestKey: validKey },
      { registrationId: "FORCE-001", expectedVersion: 1, requestKey: validKey },
      { registrationId: "9223372036854775808", expectedVersion: 1, requestKey: validKey },
      { registrationId: 1, expectedVersion: 1, requestKey: validKey },
      { registrationId: "1", expectedVersion: 0, requestKey: validKey },
      { registrationId: "1", expectedVersion: -1, requestKey: validKey },
      { registrationId: "1", expectedVersion: 1.5, requestKey: validKey },
      { registrationId: "1", expectedVersion: 2_147_483_648, requestKey: validKey },
      { registrationId: "1", expectedVersion: "1", requestKey: validKey },
      { registrationId: "1", expectedVersion: NaN, requestKey: validKey },
      { registrationId: "1", expectedVersion: 1, requestKey: "" },
      { registrationId: "1", expectedVersion: 1, requestKey: "not-a-uuid" },
      { registrationId: "1", expectedVersion: 1, requestKey: "550e8400-e29b-11d4-a716-446655440000" }, // UUID v1
      { registrationId: "1", expectedVersion: 1, requestKey: "550e8400-e29b-41d4-c716-446655440000" }, // sai variant
    ];
    for (const bad of badInputs) {
      expect(() => parseBtcCheckIn(bad)).toThrowError(expect.objectContaining({ code: "VALIDATION", status: 422 }));
    }
  });

  it("checkInFingerprint tạo SHA-256 cố định theo command/eventId/registrationId/expectedVersion", () => {
    const base = { registrationId: "12", expectedVersion: 1, requestKey: validKey.toLowerCase() };
    const fp = checkInFingerprint(base, "5");
    expect(fp).toMatch(/^[0-9a-f]{64}$/);
    expect(checkInFingerprint({ ...base, requestKey: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee" }, "5")).toBe(fp);
    expect(checkInFingerprint(base, "6")).not.toBe(fp);
    expect(checkInFingerprint({ ...base, registrationId: "13" }, "5")).not.toBe(fp);
    expect(checkInFingerprint({ ...base, expectedVersion: 2 }, "5")).not.toBe(fp);
    expect(cancelFingerprint({ expectedVersion: 1, requestKey: base.requestKey }, "5", "12")).not.toBe(fp);
  });

  it("checkInBtcRegistration kiểm tra 401/403 trước parse 422, truyền principalId từ guard server và chuyển tiếp 404/409", async () => {
    const unauth = store();
    await expect(checkInBtcRegistration(unauth, null, "event-a", {}, requestId)).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
    await expect(checkInBtcRegistration(unauth, "bad-token", "event-a", { registrationId: "1", expectedVersion: 1, requestKey: validKey }, requestId))
      .rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
    expect(unauth.event).not.toHaveBeenCalled();
    expect(unauth.checkIn).not.toHaveBeenCalled();

    const readOnlyStore = store({
      event: vi.fn(async (_id: string, code: string) => code === "event-a" ? { ...eventA, permissions: ["read"] as BtcEvent["permissions"] } : null),
    });
    await expect(checkInBtcRegistration(readOnlyStore, token, "event-a", {}, requestId)).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(checkInBtcRegistration(readOnlyStore, token, "event-b", { registrationId: "1", expectedVersion: 1, requestKey: validKey }, requestId))
      .rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    await expect(
      checkInBtcRegistrationWithAuth(
        readOnlyStore,
        { principal: member, event: { ...eventA, permissions: ["read"] } },
        { registrationId: "1", expectedVersion: 1, requestKey: validKey },
        requestId,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });
    expect(readOnlyStore.checkIn).not.toHaveBeenCalled();

    const okStore = store();
    await expect(checkInBtcRegistration(okStore, token, "event-a", { registrationId: "0", expectedVersion: 1, requestKey: validKey }, requestId))
      .rejects.toMatchObject({ code: "VALIDATION", status: 422 });
    expect(okStore.checkIn).not.toHaveBeenCalled();

    let makeFp: ((eventId: string) => string) | undefined;
    const captureStore = store({
      checkIn: vi.fn(async (_code, cmd, fp) => {
        makeFp = fp;
        return { registrationId: cmd.registrationId, displayCode: "FORCE-008", status: "checked" as const, version: 2, checkedAt: "2026-12-20T02:10:00.000Z" };
      }),
    });
    const result = await checkInBtcRegistration(
      captureStore,
      token,
      "event-a",
      { registrationId: "8", expectedVersion: 1, requestKey: validKey, principalId: "forged-999" },
      requestId,
    );
    expect(result).toEqual({
      registrationId: "8",
      displayCode: "FORCE-008",
      status: "checked",
      version: 2,
      checkedAt: "2026-12-20T02:10:00.000Z",
    });
    expect(captureStore.checkIn).toHaveBeenCalledWith(
      "event-a",
      { registrationId: "8", expectedVersion: 1, requestKey: validKey.toLowerCase(), principalId: "7", requestId },
      expect.any(Function),
    );
    expect(makeFp!("42")).toBe(checkInFingerprint({ registrationId: "8", expectedVersion: 1, requestKey: validKey.toLowerCase() }, "42"));

    const conflictStore = store({
      checkIn: vi.fn(async () => { throw new AppError("STATE_CONFLICT", 409, "Đã tham dự"); }),
    });
    await expect(checkInBtcRegistration(conflictStore, token, "event-a", { registrationId: "8", expectedVersion: 1, requestKey: validKey }, requestId))
      .rejects.toMatchObject({ code: "STATE_CONFLICT", status: 409 });

    const missingRegStore = store({
      checkIn: vi.fn(async () => { throw new AppError("NOT_FOUND", 404, "Không tìm thấy"); }),
    });
    await expect(checkInBtcRegistration(missingRegStore, token, "event-a", { registrationId: "999", expectedVersion: 1, requestKey: validKey }, requestId))
      .rejects.toMatchObject({ code: "NOT_FOUND", status: 404 });
  });
});
