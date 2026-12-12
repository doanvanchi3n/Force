import { describe, expect, it } from "vitest";
import { computeEventSummary, ZERO_ACTIVE_REGISTRATIONS_LABEL } from "../../src/domain/summary";

describe("US-10 / BR-12 tính tổng hợp số liệu tham dự", () => {
  it("AC-10.2 fixture chuẩn: registered=2, checked=1, cancelled=1 -> total=4, active=3, rate=33%", () => {
    const result = computeEventSummary({ registered: 2, checked: 1, cancelled: 1 });

    expect(result).toEqual({
      counts: {
        registered: 2,
        checked: 1,
        cancelled: 1,
        total: 4,
        active: 3,
      },
      attendanceRatePercent: 33,
      hasActiveRegistrations: true,
      zeroDenominatorLabel: null,
    });
  });

  it("AC-10.2 mẫu số 0 khi không có hồ sơ nào: trả 0% và nhãn mẫu số 0", () => {
    const result = computeEventSummary({ registered: 0, checked: 0, cancelled: 0 });

    expect(result.counts).toEqual({
      registered: 0,
      checked: 0,
      cancelled: 0,
      total: 0,
      active: 0,
    });
    expect(result.attendanceRatePercent).toBe(0);
    expect(result.hasActiveRegistrations).toBe(false);
    expect(result.zeroDenominatorLabel).toBe(ZERO_ACTIVE_REGISTRATIONS_LABEL);
  });

  it("AC-10.2 mẫu số 0 khi toàn bộ đã hủy: trả 0% và nhãn mẫu số 0", () => {
    const result = computeEventSummary({ registered: 0, checked: 0, cancelled: 3 });

    expect(result.counts).toEqual({
      registered: 0,
      checked: 0,
      cancelled: 3,
      total: 3,
      active: 0,
    });
    expect(result.attendanceRatePercent).toBe(0);
    expect(result.hasActiveRegistrations).toBe(false);
    expect(result.zeroDenominatorLabel).toBe(ZERO_ACTIVE_REGISTRATIONS_LABEL);
  });

  it.each([
    { registered: 1, checked: 1, cancelled: 0, expectedRate: 50 },
    { registered: 1, checked: 2, cancelled: 4, expectedRate: 67 },
    { registered: 5, checked: 1, cancelled: 2, expectedRate: 17 },
    { registered: 0, checked: 3, cancelled: 1, expectedRate: 100 },
  ])("làm tròn phần trăm nguyên đúng BR-12: %o", ({ registered, checked, cancelled, expectedRate }) => {
    const result = computeEventSummary({ registered, checked, cancelled });
    expect(result.attendanceRatePercent).toBe(expectedRate);
    expect(result.counts.total).toBe(registered + checked + cancelled);
    expect(result.counts.active).toBe(registered + checked);
  });

  it("từ chối số đếm âm hoặc không phải số nguyên", () => {
    expect(() => computeEventSummary({ registered: -1, checked: 0, cancelled: 0 })).toThrow(RangeError);
    expect(() => computeEventSummary({ registered: 1.5, checked: 0, cancelled: 0 })).toThrow(RangeError);
  });
});
