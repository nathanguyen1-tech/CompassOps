import type { BillingCycle } from "@/lib/renewal";

export const BILLING_CYCLE_LABELS: Record<BillingCycle, string> = {
  MONTHLY: "Hàng tháng",
  QUARTERLY: "Hàng quý",
  YEARLY: "Hàng năm",
  ONE_TIME: "Một lần",
  CUSTOM: "Tuỳ chỉnh",
};

export const BILLING_CYCLE_OPTIONS = (
  Object.keys(BILLING_CYCLE_LABELS) as BillingCycle[]
).map((value) => ({ value, label: BILLING_CYCLE_LABELS[value] }));

export type ServiceStatus = "ACTIVE" | "PAUSED" | "CANCELLED" | "EXPIRED";

export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = {
  ACTIVE: "Đang dùng",
  PAUSED: "Tạm dừng",
  CANCELLED: "Đã huỷ",
  EXPIRED: "Hết hạn",
};

export const SERVICE_STATUS_OPTIONS = (
  Object.keys(SERVICE_STATUS_LABELS) as ServiceStatus[]
).map((value) => ({ value, label: SERVICE_STATUS_LABELS[value] }));

export type ReminderChannel = "EMAIL" | "WEBHOOK" | "IN_APP";

export const REMINDER_CHANNEL_LABELS: Record<ReminderChannel, string> = {
  EMAIL: "Email",
  WEBHOOK: "Webhook",
  IN_APP: "Trong ứng dụng",
};

/** Màu badge theo số ngày còn lại tới hạn gia hạn. */
export function renewalUrgency(daysLeft: number): {
  label: string;
  className: string;
} {
  if (daysLeft < 0)
    return {
      label: `Quá hạn ${Math.abs(daysLeft)} ngày`,
      className: "bg-red-600 text-white hover:bg-red-600",
    };
  if (daysLeft === 0)
    return { label: "Hết hạn hôm nay", className: "bg-red-600 text-white hover:bg-red-600" };
  if (daysLeft <= 30)
    return {
      label: `Còn ${daysLeft} ngày`,
      className: "bg-orange-500 text-white hover:bg-orange-500",
    };
  if (daysLeft <= 90)
    return {
      label: `Còn ${daysLeft} ngày`,
      className: "bg-amber-400 text-amber-950 hover:bg-amber-400",
    };
  return {
    label: `Còn ${daysLeft} ngày`,
    className: "bg-emerald-600 text-white hover:bg-emerald-600",
  };
}

export const STATUS_BADGE_CLASS: Record<ServiceStatus, string> = {
  ACTIVE: "bg-emerald-600 text-white hover:bg-emerald-600",
  PAUSED: "bg-amber-400 text-amber-950 hover:bg-amber-400",
  CANCELLED: "bg-zinc-400 text-white hover:bg-zinc-400",
  EXPIRED: "bg-red-600 text-white hover:bg-red-600",
};

/** Bảng màu cho biểu đồ — fallback nếu Category chưa đặt màu. */
export const CHART_COLORS = [
  "#6366f1",
  "#22c55e",
  "#f59e0b",
  "#ef4444",
  "#06b6d4",
  "#a855f7",
  "#ec4899",
  "#84cc16",
  "#f97316",
  "#14b8a6",
];
