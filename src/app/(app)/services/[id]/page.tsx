import { notFound } from "next/navigation";
import Link from "next/link";
import { differenceInCalendarDays } from "date-fns";
import { ArrowLeft, ExternalLink, Mail } from "lucide-react";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { EditServiceButton } from "@/components/services/edit-service-button";
import { DeleteServiceButton } from "@/components/services/delete-service-button";
import { StatusToggleButton } from "@/components/services/status-toggle-button";
import { MarkRenewedButton } from "@/components/services/mark-renewed-button";
import { PaymentForm } from "@/components/payments/payment-form";
import { DeletePaymentButton } from "@/components/payments/delete-payment-button";
import { InvoiceForm } from "@/components/invoices/invoice-form";
import { DeleteInvoiceButton } from "@/components/invoices/delete-invoice-button";
import { ReminderManager, type ReminderItem } from "@/components/reminders/reminder-manager";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import {
  BILLING_CYCLE_LABELS,
  SERVICE_STATUS_LABELS,
  STATUS_BADGE_CLASS,
  renewalUrgency,
  type ServiceStatus,
} from "@/lib/labels";
import type { BillingCycle } from "@/lib/renewal";
import type { ServiceFormService } from "@/components/services/service-form";

export const metadata = { title: "Chi tiết dịch vụ" };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [service, vendors, categories, settings] = await Promise.all([
    prisma.service.findUnique({
      where: { id },
      include: {
        vendor: true,
        category: true,
        payments: { orderBy: { paidAt: "desc" } },
        reminders: { orderBy: { daysBefore: "asc" } },
        invoices: {
          orderBy: { issuedAt: "desc" },
          include: { payment: { select: { paidAt: true } } },
        },
      },
    }),
    prisma.vendor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getSettings(),
  ]);
  if (!service) notFound();

  const daysLeft = differenceInCalendarDays(service.nextRenewalDate, new Date());
  const urgency = renewalUrgency(daysLeft);
  const status = service.status as ServiceStatus;
  const cycle = service.billingCycle as BillingCycle;

  const formService: ServiceFormService = {
    id: service.id,
    name: service.name,
    description: service.description,
    vendorId: service.vendorId,
    categoryId: service.categoryId,
    cost: service.cost,
    currency: service.currency,
    billingCycle: service.billingCycle,
    customDays: service.customDays,
    startDate: service.startDate.toISOString(),
    lastRenewalDate: service.lastRenewalDate?.toISOString() ?? null,
    status: service.status,
    autoRenew: service.autoRenew,
    projectName: service.projectName,
    authMethod: service.authMethod,
    billingOwner: service.billingOwner,
    accountUrl: service.accountUrl,
    accountEmail: service.accountEmail,
    notes: service.notes,
    tags: service.tags,
  };

  // Hoá đơn được liên kết tới những thanh toán nào (1 thanh toán ↔ tối đa 1 hoá đơn).
  const usedPaymentIds = new Set(
    service.invoices.map((i) => i.paymentId).filter((x): x is string => !!x),
  );
  const paymentsForInvoice = service.payments.map((p) => ({
    id: p.id,
    paidAt: p.paidAt.toISOString(),
    amount: p.amount,
    currency: p.currency,
    hasInvoice: usedPaymentIds.has(p.id),
  }));

  const reminderItems: ReminderItem[] = service.reminders.map((r) => ({
    id: r.id,
    daysBefore: r.daysBefore,
    channel: r.channel,
    destination: r.destination,
    enabled: r.enabled,
    lastSentAt: r.lastSentAt?.toISOString() ?? null,
  }));

  const tags = service.tags
    ? service.tags.split(",").map((t) => t.trim()).filter(Boolean)
    : [];

  return (
    <div className="space-y-5">
      <Link
        href="/services"
        className="text-muted-foreground inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-3.5" /> Danh sách dịch vụ
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{service.name}</h1>
            <Badge className={cn("border-transparent", STATUS_BADGE_CLASS[status])}>
              {SERVICE_STATUS_LABELS[status]}
            </Badge>
            {status === "ACTIVE" && (
              <Badge className={cn("border-transparent", urgency.className)}>{urgency.label}</Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            {service.category.icon ? `${service.category.icon} ` : ""}
            {service.category.name} · {service.vendor.name}
            {service.description ? ` — ${service.description}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MarkRenewedButton serviceId={service.id} />
          <StatusToggleButton id={service.id} status={service.status} />
          <EditServiceButton
            service={formService}
            vendors={vendors}
            categories={categories}
            defaultCurrency={settings.defaultCurrency}
          />
          <DeleteServiceButton id={service.id} redirectTo="/services" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-medium">
              Chi phí / chu kỳ
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-semibold">
            {formatMoney(service.cost, service.currency)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-medium">Chu kỳ</CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-semibold">
            {BILLING_CYCLE_LABELS[cycle]}
            {cycle === "CUSTOM" && service.customDays ? ` (${service.customDays}d)` : ""}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-medium">
              Gia hạn kế tiếp
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-semibold">
            {formatDate(service.nextRenewalDate)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-medium">
              Gia hạn gần nhất
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xl font-semibold">
            {service.lastRenewalDate ? formatDate(service.lastRenewalDate) : "Chưa có"}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Tổng quan</TabsTrigger>
          <TabsTrigger value="payments">Thanh toán ({service.payments.length})</TabsTrigger>
          <TabsTrigger value="invoices">Hoá đơn ({service.invoices.length})</TabsTrigger>
          <TabsTrigger value="reminders">Nhắc nhở ({service.reminders.length})</TabsTrigger>
          <TabsTrigger value="notes">Ghi chú</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Nhà cung cấp">
                  <Link href={`/vendors?id=${service.vendorId}`} className="hover:underline">
                    {service.vendor.name}
                  </Link>
                </Field>
                <Field label="Danh mục">{service.category.name}</Field>
                <Field label="Thuộc Project">{service.projectName ?? "—"}</Field>
                <Field label="Thuộc Billing">{service.billingOwner ?? "—"}</Field>
                <Field label="Hình thức xác thực">{service.authMethod ?? "—"}</Field>
                <Field label="Tự động gia hạn">{service.autoRenew ? "Có" : "Không"}</Field>
                <Field label="Ngày bắt đầu">{formatDate(service.startDate)}</Field>
                <Field label="Trang quản lý">
                  {service.accountUrl ? (
                    <a
                      href={service.accountUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary inline-flex items-center gap-1 hover:underline"
                    >
                      Mở <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    "—"
                  )}
                </Field>
                <Field label="Email đăng nhập">
                  {service.accountEmail ? (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="size-3" /> {service.accountEmail}
                    </span>
                  ) : (
                    "—"
                  )}
                </Field>
                <Field label="Tags">
                  {tags.length ? (
                    <span className="flex flex-wrap gap-1">
                      {tags.map((t) => (
                        <Badge key={t} variant="secondary">
                          {t}
                        </Badge>
                      ))}
                    </span>
                  ) : (
                    "—"
                  )}
                </Field>
                <Field label="Tạo lúc">{formatDateTime(service.createdAt)}</Field>
                <Field label="Cập nhật">{formatDateTime(service.updatedAt)}</Field>
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Thêm thanh toán</CardTitle>
            </CardHeader>
            <CardContent>
              <PaymentForm
                serviceId={service.id}
                defaultAmount={service.cost}
                defaultCurrency={service.currency}
              />
            </CardContent>
          </Card>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ngày</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                  <TableHead className="hidden sm:table-cell">Phương thức</TableHead>
                  <TableHead className="hidden md:table-cell">Mã GD</TableHead>
                  <TableHead className="hidden lg:table-cell">Ghi chú</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {service.payments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                      Chưa có thanh toán nào.
                    </TableCell>
                  </TableRow>
                )}
                {service.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(p.paidAt)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatMoney(p.amount, p.currency)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{p.paymentMethod ?? "—"}</TableCell>
                    <TableCell className="hidden md:table-cell">{p.transactionId ?? "—"}</TableCell>
                    <TableCell className="hidden lg:table-cell">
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
        </TabsContent>

        <TabsContent value="invoices" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Thêm hoá đơn</CardTitle>
            </CardHeader>
            <CardContent>
              <InvoiceForm
                serviceId={service.id}
                defaultAmount={service.cost}
                defaultCurrency={service.currency}
                payments={paymentsForInvoice}
              />
            </CardContent>
          </Card>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Số hoá đơn</TableHead>
                  <TableHead>Ngày phát hành</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                  <TableHead className="hidden sm:table-cell">Thanh toán liên kết</TableHead>
                  <TableHead className="hidden md:table-cell">File / ghi chú</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {service.invoices.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                      Chưa có hoá đơn nào. Sau khi thanh toán, thêm hoá đơn ở đây để lưu trữ.
                    </TableCell>
                  </TableRow>
                )}
                {service.invoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="whitespace-nowrap font-medium">
                      {inv.invoiceNumber ?? "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(inv.issuedAt)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {formatMoney(inv.amount, inv.currency)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell whitespace-nowrap">
                      {inv.payment ? `TT ${formatDate(inv.payment.paidAt)}` : "—"}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {inv.fileUrl ? (
                        <a
                          href={inv.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline"
                        >
                          Mở file
                        </a>
                      ) : (
                        (inv.notes ?? "—")
                      )}
                    </TableCell>
                    <TableCell>
                      <DeleteInvoiceButton id={inv.id} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="reminders" className="mt-4">
          <ReminderManager
            serviceId={service.id}
            reminders={reminderItems}
            defaultEmail={service.accountEmail ?? settings.reminderEmail}
          />
        </TabsContent>

        <TabsContent value="notes" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              {service.notes ? (
                <pre className="text-sm whitespace-pre-wrap font-sans">{service.notes}</pre>
              ) : (
                <p className="text-muted-foreground text-sm">
                  Chưa có ghi chú. Dùng nút “Sửa” để thêm.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
