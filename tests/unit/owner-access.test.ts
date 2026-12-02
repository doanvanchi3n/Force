import { describe, expect, it, vi } from "vitest";
import { ownerAccessCode, parseOwnerAccess, validRegistrationId } from "../../src/domain/owner-access";
import { exchangeOwnerAccess, getOwnRegistration, hashToken, logoutOwner, type OwnerAccessStore } from "../../src/application/owner-access";
const secret = "ab".repeat(32);
function store(): OwnerAccessStore { return { exchange: vi.fn().mockResolvedValue(true), getOwn: vi.fn().mockResolvedValue(null), revoke: vi.fn() }; }
describe("Mã riêng và quyền chủ hồ sơ", () => {
  it("giữ ID chuỗi bigint chính xác, mã gói locator và đủ secret256bit", () => {
    const id = "9223372036854775807";
    expect(parseOwnerAccess({ accessCode: `  ${ownerAccessCode(id, secret)}  ` })).toEqual({ registrationId: id, accessSecret: secret });
    expect(validRegistrationId(id)).toBe(true);
  });
  it.each(["", "1", "FORCE-001", "ban@example.test", "12345678", `0.${secret}`, `01.${secret}`, `-1.${secret}`, `9223372036854775808.${secret}`, `1.${secret}.extra`, `1.${"a".repeat(63)}`, `1.${"G".repeat(64)}`, "x".repeat(10_000)])("từ chối mã sai với lỗi tên trường: %s", (accessCode) => {
    expect(() => parseOwnerAccess({ accessCode })).toThrow(expect.objectContaining({ code: "VALIDATION", fieldErrors: { accessCode: expect.any(String) } }));
  });
  it.each([null, [], {}, { accessCode: 123 }])("từ chối kiểu sai tại trust boundary", (input) => { expect(() => parseOwnerAccess(input)).toThrow(); });
  it("exchange chỉ đưa hash vào cổng, không dùng ID hoặc secret đơn lẻ làm quyền", async () => {
    const repository = store(); const previous = "cd".repeat(32);
    const token = await exchangeOwnerAccess(repository, "force-dev", { accessCode: `2.${secret}` }, previous);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(token).not.toBe(secret);
    expect(repository.exchange).toHaveBeenCalledWith("force-dev", "2", hashToken(secret), hashToken(token), hashToken(previous));
  });
  it("cookie sai không query DB, cookie hợp lệ vẫn phải được DB xác thực", async () => {
    const repository = store();
    await expect(getOwnRegistration(repository, "force-dev", "1")).rejects.toMatchObject({ code: "NOT_AUTHENTICATED", status: 401 });
    expect(repository.getOwn).not.toHaveBeenCalled();
    await expect(getOwnRegistration(repository, "force-dev", secret)).rejects.toMatchObject({ status: 401 });
    expect(repository.getOwn).toHaveBeenCalledWith("force-dev", hashToken(secret));
  });
  it("logout chỉ đưa hash phiên vào cổng", async () => { const repository = store(); await logoutOwner(repository, "force-dev", secret); expect(repository.revoke).toHaveBeenCalledWith("force-dev", hashToken(secret)); });
});
