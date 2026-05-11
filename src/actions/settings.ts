"use server";

import { revalidatePath } from "next/cache";
import { settingsSchema } from "@/lib/schemas";
import { saveSettings } from "@/lib/settings";
import { err, ok, toMessage, type ActionResult } from "@/lib/action-result";

export async function saveAppSettings(raw: unknown): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return err(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
  try {
    await saveSettings(parsed.data);
    revalidatePath("/", "layout");
    return ok();
  } catch (e) {
    return err(toMessage(e));
  }
}
