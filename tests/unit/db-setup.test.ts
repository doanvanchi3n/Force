import pg from "pg";
import { afterEach, expect, it, vi } from "vitest";

const originalArgs = [...process.argv];
afterEach(() => { process.argv = [...originalArgs]; vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.resetModules(); });
for (const script of ["migrate", "seed"]) {
  it.each([
    { TEST_DATABASE: "false", DATABASE_URL: "postgresql://app@localhost/force_test", MIGRATION_DATABASE_URL: "postgresql://admin@localhost/force_test" },
    { TEST_DATABASE: "true", DATABASE_URL: "postgresql://app@localhost/force_dev", MIGRATION_DATABASE_URL: "postgresql://admin@localhost/force_dev" },
    { TEST_DATABASE: "true", DATABASE_URL: "postgresql://app@localhost/other_test", MIGRATION_DATABASE_URL: "postgresql://admin@localhost/force_test" },
  ])(`${script} test guard dừng cấu hình nhầm trước connect`, async (env) => {
    process.argv = [...originalArgs, "--test"];
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    vi.stubEnv("APP_DB_PASSWORD", "fixture");
    const connect = vi.spyOn(pg.Client.prototype, "connect").mockRejectedValue(new Error("DB_CONNECT_CALLED"));
    await expect(import(`../../scripts/${script}.mjs`)).rejects.toThrow(/DB test/);
    expect(connect).not.toHaveBeenCalled();
  });
  it(`${script} dev setup vẫn tới bước kết nối`, async () => {
    process.argv = originalArgs.filter((arg) => arg !== "--test");
    vi.stubEnv("TEST_DATABASE", "false");
    vi.stubEnv("MIGRATION_DATABASE_URL", "postgresql://admin@localhost/force_dev");
    vi.stubEnv("APP_DB_PASSWORD", "fixture");
    const connect = vi.spyOn(pg.Client.prototype, "connect").mockRejectedValue(new Error("DB_CONNECT_CALLED"));
    await expect(import(`../../scripts/${script}.mjs`)).rejects.toThrow("DB_CONNECT_CALLED");
    expect(connect).toHaveBeenCalledOnce();
  });
  it(`${script} TEST_DATABASE=true vẫn kích hoạt guard khi gọi script trực tiếp`, async () => {
    process.argv = originalArgs.filter((arg) => arg !== "--test");
    vi.stubEnv("TEST_DATABASE", "true");
    vi.stubEnv("DATABASE_URL", "postgresql://app@localhost/force_dev");
    vi.stubEnv("MIGRATION_DATABASE_URL", "postgresql://admin@localhost/force_dev");
    vi.stubEnv("APP_DB_PASSWORD", "fixture");
    const connect = vi.spyOn(pg.Client.prototype, "connect").mockRejectedValue(new Error("DB_CONNECT_CALLED"));
    await expect(import(`../../scripts/${script}.mjs`)).rejects.toThrow(/DB test/);
    expect(connect).not.toHaveBeenCalled();
  });
}
