import Link from "next/link";
import { addMonths, startOfMonth } from "date-fns";
import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { convertWith, getUsdRates } from "@/lib/currency";
import { getDefaultCurrency } from "@/lib/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PaymentsFilters } from "@/components/payments/payments-filters";
import { PaymentsExportButton } from "@/components/payments/payments-export-button";
import { DeletePaymentButton } from "@/components/payments/delete-payment-button";
import { MonthlyCostChart } from "@/components/dashboard/charts";
import { formatDate, formatMoney, formatMonthLabel } from "@/lib/format";

export const metadata = { title: "Thanh toán" };

type SearchParams = Record<string, string | string[] | undefined>;
function str(v: string | string[] | undefined): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const from = str(sp.from);
  const to = str(sp.to);
  const vendor = str(sp.vendor);
  const service = str(sp.service);

  const endOfToDay = to
    ? (() => {
        const e = new Date(to);
        e.setHours(23, 59, 59, 999);
        return e;
      })()
    : undefined;

  const where: Prisma.PaymentWhereInput = {};
  if (service) where.serviceId = service;
  if (vendor) where.service = { vendorId: vendor };
  if (from || endOfToDay) {
    where.paidAt = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(endOfToDay ? { lte: endOfToDay } : {}),
    };
  }

  const [payments, vendors, services, defaultCurrency, rates] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: { paidAt: "desc" },
      include: { service: { include: { vendor: true } } },
    }),
    prisma.vendor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.service.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getDefaultCurrency(),
    getUsdRates(),
  ]);

  const conv = (a: number, c: string) => convertWith(rates, a, c, defaultCurrency);

  // Tổng (quy đổi)
  const total = payments.reduce((s, p) => s + conv(p.amount, p.currency), 0);

  // Biểu đồ chi tiêu 12 tháng gần nhất
  const today = new Date();
  const months: { key: string; label: string; total: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const m = startOfMonth(addMonths(today, -i));
    months.push({ key: `${m.getFullYear()}-${m.getMonth()}`, label: formatMonthLabel(m), total: 0 });
  }
  const monthIdx = new Map(months.map((m, i) => [m.key, i]));
  for (const p of payments) {
    const idx = monthIdx.get(`${p.paidAt.getFullYear()}-${p.paidAt.getMonth()}`);
    if (idx !== undefined) months[idx].total += conv(p.amount, p.currency);
  }
  const monthlyChart = months.map((m) => ({ label: m.label, total: Math.round(m.total) }));

  const csvRows = payments.map((p) => ({
    date: formatDate(p.paidAt),
    service: p.service.name,
    vendor: p.service.vendor.name,
    amount: p.amount,
    currency: p.currency,
    method: p.paymentMethod ?? "",
    transactionId: p.transactionId ?? "",
    invoiceUrl: p.invoiceUrl ?? "",
    notes: p.notes ?? "",
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Thanh toán</h1>
          <p className="text-muted-foreground text-sm">
            {payments.length} bản ghi · tổng {formatMoney(Math.round(total), defaultCurrency)} (quy đổi)
          </p>
        </div>
        <PaymentsExportButton rows={csvRows} />
      </div>

      <PaymentsFilters
        vendors={vendors}
        services={services}
        current={{ from, to, vendor, service }}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Chi tiêu 12 tháng gần nhất</CardTitle>
        </CardHeader>
        <CardContent>
          <MonthlyCostChart data={monthlyChart} currency={defaultCurrency} />
        </CardContent>
      </Card>

      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ngày</TableHead>
              <TableHead>Dịch vụ</TableHead>
              <TableHead className="hidden sm:table-cell">Nhà cung cấp</TableHead>
              <TableHead className="text-right">Số tiền</TableHead>
              <TableHead className="hidden md:table-cell">Phương thức</TableHead>
              <TableHead className="hidden lg:table-cell">Ghi chú</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground py-10 text-center">
                  Không có thanh toán nào khớp.
                </TableCell>
              </TableRow>
            )}
            {payments.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="whitespace-nowrap">{formatDate(p.paidAt)}</TableCell>
                <TableCell>
                  <Link href={`/services/${p.serviceId}`} className="font-medium hover:underline">
                    {p.service.name}
                  </Link>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{p.service.vendor.name}</TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {formatMoney(p.amount, p.currency)}
                </TableCell>
                <TableCell className="hidden md:table-cell">{p.paymentMethod ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground hidden lg:table-cell">
                  {p.invoiceUrl ? (
                    <a href={p.invoiceUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                      Hoá đơn
                    </a>
                  ) : (
                    (p.notes ?? "—")
                  )}
                </TableCell>
                <TableCell>
                  <DeletePaymentButton id={p.id} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
