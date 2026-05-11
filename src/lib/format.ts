import { format } from "date-fns";

export const SUPPORTED_CURRENCIES = ["VND", "USD", "EUR"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

const LOCALE_BY_CURRENCY: Record<string, string> = {
  VND: "vi-VN",
  USD: "en-US",
  EUR: "de-DE",
};

/** "1.234.567 ₫" cho VND, "$1,234.56" cho USD — đúng locale của từng đơn vị tiền. */
export function formatMoney(amount: number | null | undefined, currency: string): string {
  const value = amount ?? 0;
  const locale = LOCALE_BY_CURRENCY[currency] ?? "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "VND" ? 0 : 2,
    }).format(value);
  } catch {
    // Đơn vị tiền không phải mã ISO hợp lệ → fallback đơn giản.
    return `${new Intl.NumberFormat(locale).format(value)} ${currency}`;
  }
}

/** Số gọn cho biểu đồ/thẻ thống kê: 1.2M, 850K... (theo đơn vị tiền). */
export function formatMoneyCompact(amount: number | null | undefined, currency: string): string {
  const value = amount ?? 0;
  const locale = LOCALE_BY_CURRENCY[currency] ?? "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  } catch {
    return `${new Intl.NumberFormat(locale, { notation: "compact" }).format(value)} ${currency}`;
  }
}

/** dd/MM/yyyy — chuẩn Việt Nam. */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return format(new Date(date), "dd/MM/yyyy");
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return format(new Date(date), "dd/MM/yyyy HH:mm");
}

/** "Tháng 6/2026" — nhãn tháng tiếng Việt cho biểu đồ. */
export function formatMonthLabel(date: Date): string {
  return `Th${format(date, "M/yyyy")}`;
}
