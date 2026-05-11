import { addDays, addMonths, addYears, startOfDay } from "date-fns";

export type BillingCycle =
  | "MONTHLY"
  | "QUARTERLY"
  | "YEARLY"
  | "ONE_TIME"
  | "CUSTOM";

/** Cộng thêm 1 chu kỳ vào ngày cho trước. ONE_TIME → giữ nguyên. */
export function addCycle(
  date: Date,
  cycle: BillingCycle,
  customDays?: number | null,
): Date {
  switch (cycle) {
    case "MONTHLY":
      return addMonths(date, 1);
    case "QUARTERLY":
      return addMonths(date, 3);
    case "YEARLY":
      return addYears(date, 1);
    case "CUSTOM":
      return addDays(date, customDays && customDays > 0 ? customDays : 30);
    case "ONE_TIME":
    default:
      return date;
  }
}

/**
 * Tính ngày gia hạn tiếp theo.
 * - Nếu có lastRenewalDate: next = lastRenewal + 1 cycle.
 * - Nếu chưa: mốc cycle gần nhất *không sớm hơn* hôm nay, tính từ startDate.
 * - ONE_TIME: next = lastRenewalDate ?? startDate (không tự cộng thêm).
 */
export function calculateNextRenewal(
  startDate: Date,
  cycle: BillingCycle,
  customDays?: number | null,
  lastRenewalDate?: Date | null,
  now: Date = new Date(),
): Date {
  if (cycle === "ONE_TIME") {
    return lastRenewalDate ?? startDate;
  }
  if (lastRenewalDate) {
    return addCycle(lastRenewalDate, cycle, customDays);
  }
  let next = startDate;
  const today = startOfDay(now);
  let guard = 0;
  while (startOfDay(next) < today && guard < 10_000) {
    next = addCycle(next, cycle, customDays);
    guard += 1;
  }
  return next;
}

export const BILLING_CYCLE_DAYS: Record<BillingCycle, number> = {
  MONTHLY: 30,
  QUARTERLY: 91,
  YEARLY: 365,
  ONE_TIME: 0,
  CUSTOM: 30,
};

/** Số tháng tương đương 1 chu kỳ — dùng để quy chi phí về "mỗi tháng" / "mỗi năm". */
export function cycleMonths(cycle: BillingCycle, customDays?: number | null): number {
  switch (cycle) {
    case "MONTHLY":
      return 1;
    case "QUARTERLY":
      return 3;
    case "YEARLY":
      return 12;
    case "CUSTOM":
      return (customDays && customDays > 0 ? customDays : 30) / 30;
    case "ONE_TIME":
    default:
      return 0;
  }
}
