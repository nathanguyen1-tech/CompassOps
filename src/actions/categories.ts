"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { categorySchema } from "@/lib/schemas";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createCategory(raw: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  try {
    const created = await prisma.category.create({ data: parsed.data, select: { id: true } });
    revalidateAll();
    return ok({ id: created.id });
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function updateCategory(id: string, raw: unknown): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  try {
    await prisma.category.update({ where: { id }, data: parsed.data });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  try {
    const count = await prisma.service.count({ where: { categoryId: id } });
    if (count > 0) return err(`Không thể xoá: còn ${count} dịch vụ thuộc danh mục này.`);
    await prisma.category.delete({ where: { id } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
