import { expect, it } from "vitest";
import { fixedWindowLimiter } from "../../src/infrastructure/create-limiter";
it("cap có bộ nhớ hữu hạn, chặn với Retry-After dương rồi reset cửa sổ", () => {
  const limit = fixedWindowLimiter(2, 60_000);
  expect(limit.take(100_000)).toBeNull();
  expect(limit.take(100_001)).toBeNull();
  expect(limit.take(101_000)).toBe(59);
  expect(limit.take(159_999)).toBe(1);
  expect(limit.take(160_000)).toBeNull();
  expect(limit.take(0)).toBeNull();
});
