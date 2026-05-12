"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { invoiceSchema } from "@/lib/schemas";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createInvoice(raw: unknown): Promise<ActionResult> {
  const parsed = invoiceSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  const d = parsed.data;
  try {
    if (d.paymentId) {
      const pay = await prisma.payment.findUnique({
        where: { id: d.paymentId },
        select: { serviceId: true, invoice: { select: { id: true } } },
      });
      if (!pay || pay.serviceId !== d.serviceId)
        return err("Thanh toán liên kết không thuộc dịch vụ này.");
      if (pay.invoice) return err("Thanh toán này đã có hoá đơn.");
    }
    await prisma.invoice.create({
      data: {
        serviceId: d.serviceId,
        paymentId: d.paymentId,
        invoiceNumber: d.invoiceNumber,
        issuedAt: d.issuedAt,
        amount: d.amount,
        currency: d.currency,
        fileUrl: d.fileUrl,
        notes: d.notes,
      },
    });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function deleteInvoice(id: string): Promise<ActionResult> {
  try {
    await prisma.invoice.delete({ where: { id } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
