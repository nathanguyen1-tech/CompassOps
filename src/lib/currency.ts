import { prisma } from "@/lib/db";
import { SUPPORTED_CURRENCIES } from "@/lib/format";

// Quy đổi đa tiền tệ qua "trục USD": cache tỉ giá 1 USD = X (đơn vị khác) trong bảng ExchangeRate,
// làm mới mỗi 24h từ API miễn phí open.er-api.com (không cần API key).

const RATE_TTL_MS = 24 * 60 * 60 * 1000;

// Dùng khi API lỗi và chưa có cache. Cập nhật tay nếu cần — chỉ là phương án dự phòng.
const USD_FALLBACK: Record<string, number> = {
  USD: 1,
  VND: 25_400,
  EUR: 0.92,
};

type RateMap = Record<string, number>;

function rowsToMap(rows: { toCurrency: string; rate: number }[]): RateMap {
  const map: RateMap = { USD: 1 };
  for (const r of rows) map[r.toCurrency] = r.rate;
  return map;
}

/** Trả về map { USD: 1, VND: 25400, EUR: 0.92, ... } — 1 USD = X đơn vị. */
export async function getUsdRates(): Promise<RateMap> {
  let rows: { toCurrency: string; rate: number; fetchedAt: Date }[] = [];
  try {
    rows = await prisma.exchangeRate.findMany({ where: { fromCurrency: "USD" } });
  } catch {
    return { ...USD_FALLBACK };
  }

  const fresh =
    rows.length > 0 &&
    rows.every((r) => Date.now() - r.fetchedAt.getTime() < RATE_TTL_MS);
  if (fresh) return rowsToMap(rows);

  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as {
      result?: string;
      rates?: Record<string, number>;
    };
    if (data?.result === "success" && data.rates) {
      const now = new Date();
      const toPersist = new Set<string>([...SUPPORTED_CURRENCIES, "USD"]);
      await Promise.all(
        [...toPersist]
          .filter((c) => c !== "USD" && typeof data.rates![c] === "number")
          .map((c) =>
            prisma.exchangeRate.upsert({
              where: {
                fromCurrency_toCurrency: { fromCurrency: "USD", toCurrency: c },
              },
              update: { rate: data.rates![c], fetchedAt: now },
              create: {
                fromCurrency: "USD",
                toCurrency: c,
                rate: data.rates![c],
                fetchedAt: now,
              },
            }),
          ),
      );
      return { ...data.rates, USD: 1 };
    }
  } catch {
    // bỏ qua — dùng cache cũ / fallback bên dưới
  }

  if (rows.length > 0) return rowsToMap(rows);
  return { ...USD_FALLBACK };
}

/** Quy đổi 1 số tiền dùng map tỉ giá đã có (đồng bộ — dùng trong vòng lặp). */
export function convertWith(
  rates: RateMap,
  amount: number,
  from: string,
  to: string,
): number {
  if (from === to) return amount;
  const fr = rates[from] ?? USD_FALLBACK[from] ?? 1;
  const tr = rates[to] ?? USD_FALLBACK[to] ?? 1;
  if (!fr) return amount;
  return (amount / fr) * tr;
}

/** Quy đổi 1 số tiền (tự lấy tỉ giá). */
export async function convert(
  amount: number,
  from: string,
  to: string,
): Promise<number> {
  if (from === to) return amount;
  const rates = await getUsdRates();
  return convertWith(rates, amount, from, to);
}
