export const ZERO_ACTIVE_REGISTRATIONS_LABEL = "Không có đăng ký còn hiệu lực";

export type RegistrationCounts = {
  registered: number;
  checked: number;
  cancelled: number;
};

export type EventSummaryMetrics = {
  counts: RegistrationCounts & {
    total: number;
    active: number;
  };
  attendanceRatePercent: number;
  hasActiveRegistrations: boolean;
  zeroDenominatorLabel: string | null;
};

function assertNonNegativeInteger(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`Số đếm "${fieldName}" phải là số nguyên không âm.`);
  }
}

/**
 * Tính tổng hợp số liệu tham dự theo BR-12:
 * - total = registered + checked + cancelled
 * - active = registered + checked
 * - attendanceRatePercent = round(100 * checked / active), active = 0 -> 0% kèm nhãn mẫu số 0
 */
export function computeEventSummary(input: RegistrationCounts): EventSummaryMetrics {
  assertNonNegativeInteger(input.registered, "registered");
  assertNonNegativeInteger(input.checked, "checked");
  assertNonNegativeInteger(input.cancelled, "cancelled");

  const active = input.registered + input.checked;
  const total = active + input.cancelled;
  const hasActiveRegistrations = active > 0;
  const attendanceRatePercent = hasActiveRegistrations
    ? Math.round((100 * input.checked) / active)
    : 0;

  return {
    counts: {
      registered: input.registered,
      checked: input.checked,
      cancelled: input.cancelled,
      total,
      active,
    },
    attendanceRatePercent,
    hasActiveRegistrations,
    zeroDenominatorLabel: hasActiveRegistrations ? null : ZERO_ACTIVE_REGISTRATIONS_LABEL,
  };
}
