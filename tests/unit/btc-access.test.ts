import { describe, expect, it, vi } from "vitest";
import { authorizeBtc, exchangeBtcAccess, getBtcSummary, getBtcWorkspace, listBtcEvents, logoutBtc, type BtcAccessStore } from "../../src/application/btc-access";
import { hashToken } from "../../src/application/owner-access";
import type { BtcEvent } from "../../src/contracts/btc-access";
import { isBtcPermission, parseBtcAccess } from "../../src/domain/btc-access";

const secret = "a".repeat(64);
const token = "b".repeat(64);
const eventA: BtcEvent = { eventCode: "event-a", name: "A", startsAt: "2026-12-20T02:00:00.000Z", endsAt: "2026-12-20T04:00:00.000Z", timezone: "Asia/Ho_Chi_Minh", location: "Phòng A", permissions: ["read", "check_in"] };
function store(overrides: Partial<BtcAccessStore> = {}): BtcAccessStore {
  return {
    exchange: vi.fn(async () => true),
    principal: vi.fn(async (hash: string) => hash === hashToken(token) ? { principalId: "7", displayName: "BTC Thử", role: "member" as const } : null),
    events: vi.fn(async () => [eventA]),
    event: vi.fn(async (_id: string, code: string) => code === "event-a" ? eventA : null),
    revoke: vi.fn(async () => undefined),
    summary: vi.fn(async () => ({ total: 3, registered: 1, checked: 1, cancelled: 1 })),
    ...overrides,
  };
}
describe("US-06 parse mã BTC", () => {
  it("nhận <id>.<64 hex>, trim, từ chối mọi biến thể khác bằng lỗi trường", () => {
    expect(parseBtcAccess({ accessCode: ` 12.${secret} ` })).toEqual({ principalId: "12", accessSecret: secret });
    for (const accessCode of ["", "12", `0.${secret}`, `12.${secret.toUpperCase()}`, `12.${secret}.x`, `12.${secret.slice(1)}`, `x.${secret}`, `${"9".repeat(20)}.${secret}`, 12])
      expect(() => parseBtcAccess({ accessCode })).toThrowError(expect.objectContaining({ code: "VALIDATION", status: 422, fieldErrors: expect.objectContaining({ accessCode: expect.any(String) }) }));
    for (const input of [null, [], "12." + secret]) expect(() => parseBtcAccess(input)).toThrow();
  });
  it("chỉ năm quyền đã định nghĩa", () => {
    expect(["read", "check_in", "undo_check_in", "report", "export"].every(isBtcPermission)).toBe(true);
    for (const value of ["admin", "READ", "", null, "btc"]) expect(isBtcPermission(value)).toBe(false);
  });
});
describe("US-06 guard BTC", () => {
  it("exchange chỉ gửi hash xuống store, trả token mới 256 bit, thất bại → 401", async () => {
    const s = store();
    const issued = await exchangeBtcAccess(s, { accessCode: `7.${secret}` }, token);
    expect(issued).toMatch(/^[0-9a-f]{64}$/);
    expect(s.exchange).toHaveBeenCalledWith("7", hashToken(secret), hashToken(issued), hashToken(token));
    await expect(exchangeBtcAccess(store({ exchange: vi.fn(async () => false) }), { accessCode: `7.${secret}` }, null)).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
  });
  it("AC-06.2: không phiên/phiên sai → 401 trước khi đọc membership", async () => {
    for (const value of [null, "", "nope", "c".repeat(64)]) {
      const s = store();
      await expect(authorizeBtc(s, value, "event-a", "read")).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
      await expect(listBtcEvents(s, value)).rejects.toMatchObject({ status: 401 });
      expect(s.event).not.toHaveBeenCalled(); expect(s.events).not.toHaveBeenCalled();
    }
  });
  it("AC-06.1/06.3: chỉ event có membership và đúng quyền; sai event/thiếu quyền cùng 403", async () => {
    const s = store();
    expect(await getBtcWorkspace(s, token, "event-a")).toEqual({ principal: { displayName: "BTC Thử", role: "member" }, event: eventA });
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
    expect(result).toEqual({ principal: { displayName: "BTC Thử", role: "member" }, events: [eventA] });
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
