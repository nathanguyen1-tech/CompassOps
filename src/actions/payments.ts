"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { paymentSchema } from "@/lib/schemas";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createPayment(raw: unknown): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  try {
    await prisma.payment.create({ data: parsed.data });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function deletePayment(id: string): Promise<ActionResult> {
  try {
    await prisma.payment.delete({ where: { id } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
