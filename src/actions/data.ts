"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { calculateNextRenewal, type BillingCycle } from "@/lib/renewal";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";
import { billingCycleEnum, serviceStatusEnum } from "@/lib/schemas";

type AnyRecord = Record<string, unknown>;

function asString(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}
function asDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  const d = new Date(v as string);
  return Number.isNaN(d.getTime()) ? null : d;
}
function asBool(v: unknown, dflt = true): boolean {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "").trim().toLowerCase();
  if (["true", "1", "yes", "y", "co", "có"].includes(s)) return true;
  if (["false", "0", "no", "n", "khong", "không"].includes(s)) return false;
  return dflt;
}
function asNumber(v: unknown): number {
  if (typeof v === "number") return v;
  const cleaned = String(v ?? "").replace(/[,\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

/** Thay thế toàn bộ dữ liệu bằng nội dung file JSON đã export. */
export async function importJson(payload: unknown): Promise<ActionResult<{ services: number }>> {
  const data = payload as AnyRecord;
  if (!data || data.app !== "CompassOps" || !Array.isArray(data.services)) {
    return err("File không đúng định dạng export của CompassOps.");
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.payment.deleteMany();
      await tx.reminder.deleteMany();
      await tx.service.deleteMany();
      await tx.vendor.deleteMany();
      await tx.category.deleteMany();
      await tx.exchangeRate.deleteMany();
      await tx.setting.deleteMany();

      const vendorIdMap = new Map<string, string>();
      for (const v of (data.vendors as AnyRecord[]) ?? []) {
        const created = await tx.vendor.create({
          data: {
            name: asString(v.name) ?? "Không tên",
            website: asString(v.website),
            contactInfo: asString(v.contactInfo),
            logoUrl: asString(v.logoUrl),
            notes: asString(v.notes),
          },
        });
        if (v.id) vendorIdMap.set(String(v.id), created.id);
      }

      const categoryIdMap = new Map<string, string>();
      for (const c of (data.categories as AnyRecord[]) ?? []) {
        const created = await tx.category.create({
          data: {
            name: asString(c.name) ?? "Không tên",
            icon: asString(c.icon),
            color: asString(c.color),
          },
        });
        if (c.id) categoryIdMap.set(String(c.id), created.id);
      }

      const serviceIdMap = new Map<string, string>();
      for (const s of data.services as AnyRecord[]) {
        const vendorId = vendorIdMap.get(String(s.vendorId));
        const categoryId = categoryIdMap.get(String(s.categoryId));
        if (!vendorId || !categoryId) continue;
        const billingCycle = (billingCycleEnum.safeParse(s.billingCycle).success
          ? s.billingCycle
          : "MONTHLY") as BillingCycle;
        const startDate = asDate(s.startDate) ?? new Date();
        const lastRenewalDate = asDate(s.lastRenewalDate);
        const customDays = billingCycle === "CUSTOM" ? Number(s.customDays) || 30 : null;
        const created = await tx.service.create({
          data: {
            name: asString(s.name) ?? "Không tên",
            description: asString(s.description),
            vendorId,
            categoryId,
            cost: asNumber(s.cost) || 0,
            currency: asString(s.currency) ?? "VND",
            billingCycle,
            customDays,
            startDate,
            lastRenewalDate,
            nextRenewalDate:
              asDate(s.nextRenewalDate) ??
              calculateNextRenewal(startDate, billingCycle, customDays, lastRenewalDate),
            status: serviceStatusEnum.safeParse(s.status).success
              ? (s.status as "ACTIVE")
              : "ACTIVE",
            autoRenew: asBool(s.autoRenew),
            accountUrl: asString(s.accountUrl),
            accountEmail: asString(s.accountEmail),
            notes: asString(s.notes),
            tags: asString(s.tags),
          },
        });
        if (s.id) serviceIdMap.set(String(s.id), created.id);
      }

      for (const p of (data.payments as AnyRecord[]) ?? []) {
        const serviceId = serviceIdMap.get(String(p.serviceId));
        if (!serviceId) continue;
        await tx.payment.create({
          data: {
            serviceId,
            amount: asNumber(p.amount) || 0,
            currency: asString(p.currency) ?? "VND",
            paidAt: asDate(p.paidAt) ?? new Date(),
            paymentMethod: asString(p.paymentMethod),
            transactionId: asString(p.transactionId),
            invoiceUrl: asString(p.invoiceUrl),
            notes: asString(p.notes),
          },
        });
      }

      for (const r of (data.reminders as AnyRecord[]) ?? []) {
        const serviceId = serviceIdMap.get(String(r.serviceId));
        if (!serviceId) continue;
        const channel = ["EMAIL", "WEBHOOK", "IN_APP"].includes(String(r.channel))
          ? (r.channel as "IN_APP")
          : "IN_APP";
        await tx.reminder.create({
          data: {
            serviceId,
            daysBefore: Number(r.daysBefore) || 7,
            channel,
            destination: asString(r.destination),
            enabled: asBool(r.enabled),
          },
        });
      }

      for (const st of (data.settings as AnyRecord[]) ?? []) {
        const key = asString(st.key);
        if (!key) continue;
        await tx.setting.create({ data: { key, value: String(st.value ?? "") } });
      }
    });
    revalidatePath("/", "layout");
    const services = await prisma.service.count();
    return ok({ services });
  } catch (e) {
    return err(toMessage(e, "Import thất bại."));
  }
}

export type CsvServiceRow = Record<string, string>;

/** Import dịch vụ hàng loạt từ CSV. Vendor/Category tự tạo nếu chưa có (khớp theo tên). */
export async function importServicesCsv(
  rows: CsvServiceRow[],
): Promise<ActionResult<{ imported: number; skipped: number; errors: string[] }>> {
  if (!Array.isArray(rows) || rows.length === 0) return err("File CSV rỗng.");
  const errors: string[] = [];
  let imported = 0;
  let skipped = 0;
  try {
    const vendorCache = new Map<string, string>();
    const categoryCache = new Map<string, string>();

    const getVendorId = async (name: string) => {
      const key = name.toLowerCase();
      if (vendorCache.has(key)) return vendorCache.get(key)!;
      const existing = await prisma.vendor.findFirst({ where: { name } });
      const v = existing ?? (await prisma.vendor.create({ data: { name } }));
      vendorCache.set(key, v.id);
      return v.id;
    };
    const getCategoryId = async (name: string) => {
      const key = name.toLowerCase();
      if (categoryCache.has(key)) return categoryCache.get(key)!;
      const existing = await prisma.category.findUnique({ where: { name } }).catch(() => null);
      const c = existing ?? (await prisma.category.create({ data: { name } }));
      categoryCache.set(key, c.id);
      return c.id;
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const lineNo = i + 2; // +1 cho header, +1 cho 1-based
      const name = (row.name ?? row.Name ?? "").trim();
      const vendorName = (row.vendor ?? row.Vendor ?? "").trim();
      const categoryName = (row.category ?? row.Category ?? "").trim();
      if (!name || !vendorName || !categoryName) {
        errors.push(`Dòng ${lineNo}: thiếu name/vendor/category — bỏ qua.`);
        skipped++;
        continue;
      }
      const cost = asNumber(row.cost ?? row.Cost);
      if (!Number.isFinite(cost)) {
        errors.push(`Dòng ${lineNo}: chi phí không hợp lệ — bỏ qua.`);
        skipped++;
        continue;
      }
      const billingCycleRaw = (row.billingCycle ?? row.BillingCycle ?? "MONTHLY")
        .trim()
        .toUpperCase();
      const billingCycle = (billingCycleEnum.safeParse(billingCycleRaw).success
        ? billingCycleRaw
        : "MONTHLY") as BillingCycle;
      const currency = (row.currency ?? row.Currency ?? "VND").trim().toUpperCase() || "VND";
      const startDate = asDate(row.startDate ?? row.StartDate) ?? new Date();
      const lastRenewalDate = asDate(row.lastRenewalDate ?? row.LastRenewalDate);
      const customDays =
        billingCycle === "CUSTOM" ? Number(row.customDays ?? row.CustomDays) || 30 : null;
      const statusRaw = (row.status ?? row.Status ?? "ACTIVE").trim().toUpperCase();
      const status = serviceStatusEnum.safeParse(statusRaw).success
        ? (statusRaw as "ACTIVE")
        : "ACTIVE";

      const vendorId = await getVendorId(vendorName);
      const categoryId = await getCategoryId(categoryName);

      await prisma.service.create({
        data: {
          name,
          description: asString(row.description ?? row.Description),
          vendorId,
          categoryId,
          cost,
          currency,
          billingCycle,
          customDays,
          startDate,
          lastRenewalDate,
          nextRenewalDate: calculateNextRenewal(startDate, billingCycle, customDays, lastRenewalDate),
          status,
          autoRenew: asBool(row.autoRenew ?? row.AutoRenew),
          accountUrl: asString(row.accountUrl ?? row.AccountUrl),
          accountEmail: asString(row.accountEmail ?? row.AccountEmail),
          tags: asString(row.tags ?? row.Tags),
          notes: asString(row.notes ?? row.Notes),
        },
      });
      imported++;
    }
    revalidatePath("/", "layout");
    return ok({ imported, skipped, errors });
  } catch (e) {
    return err(toMessage(e, "Import CSV thất bại."));
  }
}
