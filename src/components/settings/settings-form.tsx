"use client";

import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { settingsSchema } from "@/lib/schemas";
import { saveAppSettings } from "@/actions/settings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { SUPPORTED_CURRENCIES } from "@/lib/format";
import type { AppSettings } from "@/lib/settings";

export function SettingsForm({ initial }: { initial: AppSettings }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AppSettings>({
    resolver: zodResolver(settingsSchema) as unknown as Resolver<AppSettings>,
    defaultValues: initial,
  });

  async function onSubmit(values: AppSettings) {
    const res = await saveAppSettings(values);
    if (res.ok) {
      toast.success("Đã lưu cài đặt.");
      router.refresh();
    } else {
      toast.error(res.error);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="set-currency">Đơn vị tiền mặc định</Label>
          <NativeSelect id="set-currency" {...register("defaultCurrency")}>
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
          <p className="text-muted-foreground mt-1 text-xs">
            Dùng để quy đổi tổng chi phí trên Dashboard và trang Thanh toán.
          </p>
        </div>
        <div>
          <Label htmlFor="set-email">Email nhận nhắc nhở</Label>
          <Input id="set-email" type="email" placeholder="admin@compass247.vn" {...register("reminderEmail")} />
          {errors.reminderEmail?.message && (
            <p className="text-destructive mt-1 text-xs">{errors.reminderEmail.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="set-slack">Webhook Slack</Label>
          <Input id="set-slack" placeholder="https://hooks.slack.com/services/…" {...register("slackWebhookUrl")} />
          {errors.slackWebhookUrl?.message && (
            <p className="text-destructive mt-1 text-xs">{errors.slackWebhookUrl.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="set-discord">Webhook Discord</Label>
          <Input id="set-discord" placeholder="https://discord.com/api/webhooks/…" {...register("discordWebhookUrl")} />
          {errors.discordWebhookUrl?.message && (
            <p className="text-destructive mt-1 text-xs">{errors.discordWebhookUrl.message}</p>
          )}
        </div>
      </div>
      <div>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Đang lưu…" : "Lưu cài đặt"}
        </Button>
      </div>
    </form>
  );
}
