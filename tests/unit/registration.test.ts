import { describe, expect, it } from "vitest";
import { AppError, parseCreate, validateFields } from "../../src/domain/registration";
import { createRegistration } from "../../src/application/registrations";
import type { RegistrationStore } from "../../src/application/registrations";

const metadata = { requestKey: "d189284a-d7fe-4148-b4be-c5f9f942820f", accessSecret: "ab".repeat(32) };
describe("BR-02 chuẩn hóa và biên", () => {
  it("trim/gộp whitespace, giữ dấu và +tag", () => {
    expect(parseCreate({ name: "  Nguyễn \n  An  ", email: " AN+clb@Example.Test ", ...metadata })).toEqual({ name: "Nguyễn An", email: "an+clb@example.test", ...metadata });
  });
  it.each(["", "a", "x".repeat(81), "😀".repeat(81)])("từ chối tên ngoài 2–80 code point: %s", (name) => expect(validateFields({ name, email: "a@example.test" }).fieldErrors.name).toBeTruthy());
  it.each(["ab", "😀".repeat(80)])("chấp nhận biên tên code point", (name) => expect(validateFields({ name, email: "a@example.test" }).fieldErrors).toEqual({}));
  it.each(["", "a@", "a @example.test", "a@example", "a@@example.test", `${"x".repeat(244)}@example.test`])("từ chối email sai hoặc quá dài", (email) => expect(validateFields({ name: "An", email }).fieldErrors.email).toBeTruthy());
  it("giới hạn email 254, không gộp dấu chấm hoặc tag", () => {
    const email = `${"x".repeat(241)}@example.test`;
    expect(email).toHaveLength(254);
    expect(parseCreate({ name: "An", email, ...metadata }).email).toBe(email);
    expect(parseCreate({ name: "An", email: "A.N+tag@example.test", ...metadata }).email).toBe("a.n+tag@example.test");
  });
  it("kiểm tra kiểu và entropy format tại trust boundary", () => {
    for (const input of [null, [], { name: 12, email: [] }, { name: "An", email: "a@example.test", ...metadata, accessSecret: "short" }, { name: "An", email: "a@example.test", ...metadata, requestKey: "key" }]) expect(() => parseCreate(input)).toThrow(AppError);
  });
  it.each(["a..b@example.test", "a<>@example.test", "a@example!.test", ".a@example.test", "a.@example.test", "a@-example.test", "a@example-.test"])("từ chối email unquoted sai: %s", (email) => {
    expect(validateFields({ name: "An", email }).fieldErrors.email).toBeTruthy();
  });
  it.each(["nguyễn.an+clb@vídụ.test", "a.b+tag@example.test", "o'neil@example.test"])("giữ Unicode/dấu/+tag hợp lệ: %s", (email) => {
    expect(validateFields({ name: "An", email }).fieldErrors).toEqual({});
  });
  it.each(["name", "email"] as const)("NUL tại %s trả fieldErrors trước DB", (field) => {
    const result = validateFields({ name: "An", email: "a@example.test", [field]: field === "name" ? "An\0B" : "a\0@example.test" });
    expect(result.fieldErrors[field]).toBeTruthy();
    expect(() => parseCreate({ name: "An", email: "a@example.test", ...metadata, [field]: field === "name" ? "An\0B" : "a\0@example.test" })).toThrow(AppError);
  });
});
it("fingerprint ổn định từ DTO chuẩn hóa và chỉ truyền hash vào cổng lưu trữ", async () => {
  const captured: string[] = [];
  const store: RegistrationStore = {
    getEvent: async () => null,
    create: async (_code, command, fingerprint) => {
      expect(command).not.toHaveProperty("accessSecret");
      expect(command.accessSecretHash).toMatch(/^[a-f0-9]{64}$/);
      expect(command.accessSecretHash).not.toBe(metadata.accessSecret);
      captured.push(fingerprint("1"));
      return { registrationId: "1", displayCode: "FORCE-001", status: "registered", version: 1, createdAt: "2026-12-01T00:00:00.000Z" };
    },
  };
  await createRegistration(store, "force-dev", { name: "  An  ", email: " A@Example.Test ", ...metadata }, metadata.requestKey);
  await createRegistration(store, "force-dev", { email: "a@example.test", ...metadata, name: "An" }, metadata.requestKey);
  expect(captured[0]).toBe(captured[1]);
});
