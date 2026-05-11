import { addMonths, differenceInCalendarDays, startOfMonth } from "date-fns";
import { prisma } from "@/lib/db";
import { convertWith, getUsdRates } from "@/lib/currency";
import { getDefaultCurrency } from "@/lib/settings";
import { addCycle, cycleMonths, type BillingCycle } from "@/lib/renewal";
import { formatMonthLabel } from "@/lib/format";

export type UpcomingItem = {
  id: string;
  name: string;
  vendorName: string;
  nextRenewalDate: string;
  daysLeft: number;
  cost: number;
  currency: string;
};

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export async function getDashboardData() {
  const [services, defaultCurrency, rates] = await Promise.all([
    prisma.service.findMany({ include: { vendor: true, category: true } }),
    getDefaultCurrency(),
    getUsdRates(),
  ]);

  const today = new Date();
  const monthStart = startOfMonth(today);
  const conv = (amount: number, currency: string) =>
    convertWith(rates, amount, currency, defaultCurrency);

  const active = services.filter((s) => s.status === "ACTIVE");

  const yearlyEquivalent = (s: { cost: number; currency: string; billingCycle: string; customDays: number | null }) => {
    if (s.billingCycle === "ONE_TIME") return conv(s.cost, s.currency);
    const m = cycleMonths(s.billingCycle as BillingCycle, s.customDays);
    return m > 0 ? conv(s.cost, s.currency) * (12 / m) : 0;
  };

  const annualRunRate = active.reduce((sum, s) => sum + yearlyEquivalent(s), 0);

  const withDays = active.map((s) => ({
    s,
    daysLeft: differenceInCalendarDays(s.nextRenewalDate, today),
  }));
  const expiringSoon = withDays.filter((x) => x.daysLeft >= 0 && x.daysLeft <= 30).length;
  const overdueList = withDays.filter((x) => x.daysLeft < 0);

  const upcoming: UpcomingItem[] = [...withDays]
    .sort((a, b) => a.s.nextRenewalDate.getTime() - b.s.nextRenewalDate.getTime())
    .slice(0, 10)
    .map((x) => ({
      id: x.s.id,
      name: x.s.name,
      vendorName: x.s.vendor.name,
      nextRenewalDate: x.s.nextRenewalDate.toISOString(),
      daysLeft: x.daysLeft,
      cost: x.s.cost,
      currency: x.s.currency,
    }));

  // Chi phí 12 tháng tới
  const months: { key: string; label: string; total: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const m = startOfMonth(addMonths(today, i));
    months.push({ key: `${m.getFullYear()}-${m.getMonth()}`, label: formatMonthLabel(m), total: 0 });
  }
  const monthIdx = new Map(months.map((m, i) => [m.key, i]));
  const horizon = addMonths(monthStart, 12);
  for (const s of active) {
    let d = new Date(s.nextRenewalDate);
    let guard = 0;
    while (d < horizon && guard < 500) {
      if (d >= monthStart) {
        const idx = monthIdx.get(`${d.getFullYear()}-${d.getMonth()}`);
        if (idx !== undefined) months[idx].total += conv(s.cost, s.currency);
      }
      if (s.billingCycle === "ONE_TIME") break;
      d = addCycle(d, s.billingCycle as BillingCycle, s.customDays);
      guard += 1;
    }
  }
  const monthlyChart = months.map((m) => ({ label: m.label, total: Math.round(m.total) }));

  // Chi phí theo danh mục (quy về / năm)
  const byCat = new Map<string, { name: string; color: string | null; total: number }>();
  for (const s of active) {
    const entry = byCat.get(s.categoryId) ?? {
      name: s.category.name,
      color: s.category.color,
      total: 0,
    };
    entry.total += yearlyEquivalent(s);
    byCat.set(s.categoryId, entry);
  }
  const categoryChart = [...byCat.values()]
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total)
    .map((c) => ({ name: c.name, value: Math.round(c.total), color: c.color }));

  return {
    defaultCurrency,
    totalServices: services.length,
    activeCount: active.length,
    annualRunRate: Math.round(annualRunRate),
    expiringSoon,
    overdueCount: overdueList.length,
    overdue: overdueList
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 5)
      .map((x) => ({ id: x.s.id, name: x.s.name, daysLeft: x.daysLeft })),
    upcoming,
    monthlyChart,
    categoryChart,
  };
}
