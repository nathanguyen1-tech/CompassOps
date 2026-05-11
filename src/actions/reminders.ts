"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { reminderSchema } from "@/lib/schemas";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function upsertReminder(raw: unknown): Promise<ActionResult> {
  const parsed = reminderSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  const d = parsed.data;
  try {
    if (d.id) {
      await prisma.reminder.update({
        where: { id: d.id },
        data: { daysBefore: d.daysBefore, channel: d.channel, destination: d.destination, enabled: d.enabled },
      });
    } else {
      await prisma.reminder.create({
        data: {
          serviceId: d.serviceId,
          daysBefore: d.daysBefore,
          channel: d.channel,
          destination: d.destination,
          enabled: d.enabled,
        },
      });
    }
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function toggleReminder(id: string, enabled: boolean): Promise<ActionResult> {
  try {
    await prisma.reminder.update({ where: { id }, data: { enabled } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}

export async function deleteReminder(id: string): Promise<ActionResult> {
  try {
    await prisma.reminder.delete({ where: { id } });
    revalidateAll();
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
