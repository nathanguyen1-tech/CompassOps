import Link from "next/link";
import { Download } from "lucide-react";
import { differenceInCalendarDays } from "date-fns";
import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { getDefaultCurrency } from "@/lib/settings";
import { ServicesFilters } from "@/components/services/services-filters";
import { ServicesTable, type ServiceRow } from "@/components/services/services-table";
import { ImportCsvButton } from "@/components/services/import-csv-button";
import { NewServiceButton } from "@/components/services/new-service-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dịch vụ" };

type SearchParams = Record<string, string | string[] | undefined>;

function str(v: string | string[] | undefined): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const q = str(sp.q);
  const vendor = str(sp.vendor);
  const category = str(sp.category);
  const status = str(sp.status);
  const currency = str(sp.currency);
  const sort = str(sp.sort) ?? "renewal";

  const where: Prisma.ServiceWhereInput = {};
  if (vendor) where.vendorId = vendor;
  if (category) where.categoryId = category;
  if (status) where.status = status as Prisma.ServiceWhereInput["status"];
  if (currency) where.currency = currency;
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { description: { contains: q } },
      { tags: { contains: q } },
      { notes: { contains: q } },
      { accountEmail: { contains: q } },
    ];
  }

  const orderBy: Prisma.ServiceOrderByWithRelationInput =
    sort === "name"
      ? { name: "asc" }
      : sort === "cost"
        ? { cost: "desc" }
        : sort === "created"
          ? { createdAt: "desc" }
          : { nextRenewalDate: "asc" };

  const [services, vendors, categories, defaultCurrency] = await Promise.all([
    prisma.service.findMany({ where, orderBy, include: { vendor: true, category: true } }),
    prisma.vendor.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    getDefaultCurrency(),
  ]);

  const today = new Date();
  const rows: ServiceRow[] = services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    vendorId: s.vendorId,
    vendorName: s.vendor.name,
    categoryId: s.categoryId,
    categoryName: s.category.name,
    categoryIcon: s.category.icon,
    cost: s.cost,
    currency: s.currency,
    billingCycle: s.billingCycle,
    customDays: s.customDays,
    startDate: s.startDate.toISOString(),
    lastRenewalDate: s.lastRenewalDate?.toISOString() ?? null,
    nextRenewalDate: s.nextRenewalDate.toISOString(),
    status: s.status,
    autoRenew: s.autoRenew,
    daysLeft: differenceInCalendarDays(s.nextRenewalDate, today),
    projectName: s.projectName,
    authMethod: s.authMethod,
    billingOwner: s.billingOwner,
    accountUrl: s.accountUrl,
    accountEmail: s.accountEmail,
    notes: s.notes,
    tags: s.tags,
  }));

  const totalCount = await prisma.service.count();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Dịch vụ</h1>
          <p className="text-muted-foreground text-sm">
            {rows.length} / {totalCount} dịch vụ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/api/export"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            <Download className="size-3.5" /> Xuất JSON
          </Link>
          <ImportCsvButton />
          <NewServiceButton vendors={vendors} categories={categories} defaultCurrency={defaultCurrency}>
            Thêm dịch vụ
          </NewServiceButton>
        </div>
      </div>

      <ServicesFilters
        vendors={vendors}
        categories={categories}
        current={{ q, vendor, category, status, currency, sort }}
      />

      <ServicesTable
        rows={rows}
        vendors={vendors}
        categories={categories}
        defaultCurrency={defaultCurrency}
      />
    </div>
  );
}
