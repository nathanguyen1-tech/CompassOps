import Link from "next/link";
import {
  AlarmClockOff,
  AlertTriangle,
  Boxes,
  CalendarClock,
  CircleDollarSign,
} from "lucide-react";
import { getDashboardData } from "@/lib/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { MonthlyCostChart, CategoryPieChart } from "@/components/dashboard/charts";
import { MarkRenewedButton } from "@/components/services/mark-renewed-button";
import { formatDate, formatMoney } from "@/lib/format";
import { renewalUrgency } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const metadata = { title: "Tổng quan" };
export const dynamic = "force-dynamic";

function StatCard({
  icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  hint?: string;
  href?: string;
}) {
  const inner = (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
        <CardTitle className="text-muted-foreground text-xs font-medium">{label}</CardTitle>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-semibold">{value}</div>
        {hint ? <p className="text-muted-foreground mt-0.5 text-xs">{hint}</p> : null}
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className="block transition-opacity hover:opacity-90">
      {inner}
    </Link>
  ) : (
    inner
  );
}

export default async function DashboardPage() {
  const d = await getDashboardData();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Tổng quan</h1>
        <p className="text-muted-foreground text-sm">
          Theo dõi gia hạn và chi phí dịch vụ — quy đổi về {d.defaultCurrency}.
        </p>
      </div>

      {d.overdueCount > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="size-4" />
          <AlertTitle>Có {d.overdueCount} dịch vụ đã quá hạn gia hạn</AlertTitle>
          <AlertDescription>
            <span className="flex flex-wrap gap-x-2 gap-y-1">
              {d.overdue.map((o) => (
                <Link key={o.id} href={`/services/${o.id}`} className="underline">
                  {o.name} ({Math.abs(o.daysLeft)} ngày)
                </Link>
              ))}
              {d.overdueCount > d.overdue.length ? <span>…</span> : null}
            </span>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Boxes className="size-4" />}
          label="Dịch vụ đang dùng"
          value={d.activeCount}
          hint={`${d.totalServices} tổng cộng`}
          href="/services?status=ACTIVE"
        />
        <StatCard
          icon={<CircleDollarSign className="size-4" />}
          label="Chi phí ước tính / năm"
          value={formatMoney(d.annualRunRate, d.defaultCurrency)}
          hint="quy về theo năm"
        />
        <StatCard
          icon={<CalendarClock className="size-4" />}
          label="Sắp hết hạn (≤ 30 ngày)"
          value={d.expiringSoon}
          href="/services"
        />
        <StatCard
          icon={<AlarmClockOff className="size-4" />}
          label="Đã quá hạn"
          value={d.overdueCount}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Sắp gia hạn</CardTitle>
          <Link href="/services" className="text-muted-foreground text-sm hover:underline">
            Xem tất cả
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dịch vụ</TableHead>
                  <TableHead className="hidden sm:table-cell">Nhà cung cấp</TableHead>
                  <TableHead>Ngày gia hạn</TableHead>
                  <TableHead>Còn lại</TableHead>
                  <TableHead className="text-right">Chi phí</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {d.upcoming.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                      Chưa có dịch vụ nào.
                    </TableCell>
                  </TableRow>
                )}
                {d.upcoming.map((u) => {
                  const urgency = renewalUrgency(u.daysLeft);
                  return (
                    <TableRow key={u.id}>
                      <TableCell>
                        <Link href={`/services/${u.id}`} className="font-medium hover:underline">
                          {u.name}
                        </Link>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{u.vendorName}</TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(u.nextRenewalDate)}</TableCell>
                      <TableCell>
                        <Badge className={cn("border-transparent", urgency.className)}>
                          {urgency.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {formatMoney(u.cost, u.currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        <MarkRenewedButton serviceId={u.id} size="xs" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Chi phí 12 tháng tới</CardTitle>
          </CardHeader>
          <CardContent>
            <MonthlyCostChart data={d.monthlyChart} currency={d.defaultCurrency} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Chi phí theo danh mục (/ năm)</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryPieChart data={d.categoryChart} currency={d.defaultCurrency} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
