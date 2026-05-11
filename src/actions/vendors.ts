"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { vendorSchema } from "@/lib/schemas";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createVendor(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = vendorSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  try {
    const created = await prisma.vendor.create({ data: parsed.data, select: { id: true } });
    revalidateAll();
    return ok({ id: created.id });
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function updateVendor(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = vendorSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  try {
    await prisma.vendor.update({ where: { id }, data: parsed.data });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function deleteVendor(id: string): Promise<ActionResult> {
  try {
    const count = await prisma.service.count({ where: { vendorId: id } });
    if (count > 0) return err(`Không thể xoá: còn ${count} dịch vụ thuộc nhà cung cấp này.`);
    await prisma.vendor.delete({ where: { id } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
