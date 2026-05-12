"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { serviceSchema, serviceStatusEnum } from "@/lib/schemas";
import { addCycle, calculateNextRenewal, type BillingCycle } from "@/lib/renewal";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";
import { z } from "zod";

function revalidateAll() {
  revalidatePath("/", "layout");
}

function normalizeCustomDays(billingCycle: BillingCycle, customDays: number | null | undefined) {
  return billingCycle === "CUSTOM" ? (customDays ?? 30) : null;
}

export async function createService(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = serviceSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  const d = parsed.data;
  try {
    const customDays = normalizeCustomDays(d.billingCycle, d.customDays);
    const nextRenewalDate = calculateNextRenewal(
      d.startDate,
      d.billingCycle,
      customDays,
      d.lastRenewalDate,
    );
    const created = await prisma.service.create({
      data: {
        name: d.name,
        description: d.description,
        vendorId: d.vendorId,
        categoryId: d.categoryId,
        cost: d.cost,
        currency: d.currency,
        billingCycle: d.billingCycle,
        customDays,
        startDate: d.startDate,
        lastRenewalDate: d.lastRenewalDate,
        nextRenewalDate,
        status: d.status,
        autoRenew: d.autoRenew,
        projectName: d.projectName,
        authMethod: d.authMethod,
        billingOwner: d.billingOwner,
        accountUrl: d.accountUrl,
        accountEmail: d.accountEmail,
        notes: d.notes,
        tags: d.tags,
      },
      select: { id: true },
    });
    revalidateAll();
    return ok({ id: created.id });
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function updateService(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = serviceSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  const d = parsed.data;
  try {
    const customDays = normalizeCustomDays(d.billingCycle, d.customDays);
    const nextRenewalDate = calculateNextRenewal(
      d.startDate,
      d.billingCycle,
      customDays,
      d.lastRenewalDate,
    );
    await prisma.service.update({
      where: { id },
      data: {
        name: d.name,
        description: d.description,
        vendorId: d.vendorId,
        categoryId: d.categoryId,
        cost: d.cost,
        currency: d.currency,
        billingCycle: d.billingCycle,
        customDays,
        startDate: d.startDate,
        lastRenewalDate: d.lastRenewalDate,
        nextRenewalDate,
        status: d.status,
        autoRenew: d.autoRenew,
        projectName: d.projectName,
        authMethod: d.authMethod,
        billingOwner: d.billingOwner,
        accountUrl: d.accountUrl,
        accountEmail: d.accountEmail,
        notes: d.notes,
        tags: d.tags,
      },
    });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function deleteService(id: string): Promise<ActionResult> {
  try {
    await prisma.service.delete({ where: { id } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

/** "Đã gia hạn": tạo Payment + đẩy lastRenewalDate=hôm nay, nextRenewalDate=+1 chu kỳ. */
export async function markServiceRenewed(
  id: string,
  opts?: { paidAt?: Date; amount?: number },
): Promise<ActionResult> {
  try {
    const service = await prisma.service.findUnique({ where: { id } });
    if (!service) return err("Không tìm thấy dịch vụ");
    const paidAt = opts?.paidAt ?? new Date();
    const amount = opts?.amount ?? service.cost;
    const nextRenewalDate =
      service.billingCycle === "ONE_TIME"
        ? paidAt
        : addCycle(paidAt, service.billingCycle as BillingCycle, service.customDays);

    await prisma.$transaction([
      prisma.payment.create({
        data: {
          serviceId: id,
          amount,
          currency: service.currency,
          paidAt,
          paymentMethod: service.currency === "VND" ? "Chuyển khoản" : "Credit Card",
          notes: "Đánh dấu đã gia hạn",
        },
      }),
      prisma.service.update({
        where: { id },
        data: {
          lastRenewalDate: paidAt,
          nextRenewalDate,
          status: service.status === "EXPIRED" ? "ACTIVE" : service.status,
        },
      }),
    ]);
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function setServiceStatus(
  id: string,
  status: z.infer<typeof serviceStatusEnum>,
): Promise<ActionResult> {
  const parsed = serviceStatusEnum.safeParse(status);
  if (!parsed.success) return err("Trạng thái không hợp lệ");
  try {
    await prisma.service.update({ where: { id }, data: { status: parsed.data } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function bulkDeleteServices(ids: string[]): Promise<ActionResult> {
  if (!ids.length) return err("Chưa chọn dịch vụ nào");
  try {
    await prisma.service.deleteMany({ where: { id: { in: ids } } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function bulkSetServiceStatus(
  ids: string[],
  status: z.infer<typeof serviceStatusEnum>,
): Promise<ActionResult> {
  if (!ids.length) return err("Chưa chọn dịch vụ nào");
  const parsed = serviceStatusEnum.safeParse(status);
  if (!parsed.success) return err("Trạng thái không hợp lệ");
  try {
    await prisma.service.updateMany({
      where: { id: { in: ids } },
      data: { status: parsed.data },
    });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
