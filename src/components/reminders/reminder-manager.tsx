"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Bell, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { NativeSelect } from "@/components/ui/native-select";
import { upsertReminder, toggleReminder, deleteReminder } from "@/actions/reminders";
import { REMINDER_CHANNEL_LABELS, type ReminderChannel } from "@/lib/labels";

export type ReminderItem = {
  id: string;
  daysBefore: number;
  channel: string;
  destination: string | null;
  enabled: boolean;
  lastSentAt: string | null;
};

export function ReminderManager({
  serviceId,
  reminders,
  defaultEmail,
}: {
  serviceId: string;
  reminders: ReminderItem[];
  defaultEmail: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [daysBefore, setDaysBefore] = React.useState(7);
  const [channel, setChannel] = React.useState<ReminderChannel>("EMAIL");
  const [destination, setDestination] = React.useState(defaultEmail);

  function act(fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) {
    startTransition(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(okMsg);
        router.refresh();
      } else {
        toast.error(r.error ?? "Đã xảy ra lỗi.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-lg border">
        {reminders.length === 0 && (
          <li className="text-muted-foreground p-4 text-sm">Chưa có nhắc nhở nào.</li>
        )}
        {reminders.map((r) => (
          <li key={r.id} className="flex items-center gap-3 p-3 text-sm">
            <Bell className="text-muted-foreground size-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="font-medium">
                Báo trước {r.daysBefore} ngày · {REMINDER_CHANNEL_LABELS[r.channel as ReminderChannel]}
              </div>
              {r.destination && (
                <div className="text-muted-foreground truncate text-xs">{r.destination}</div>
              )}
            </div>
            <Switch
              checked={r.enabled}
              onCheckedChange={(v: boolean) =>
                act(() => toggleReminder(r.id, v), v ? "Đã bật nhắc nhở." : "Đã tắt nhắc nhở.")
              }
              aria-label="Bật/tắt nhắc nhở"
            />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Xoá nhắc nhở"
              disabled={pending}
              onClick={() => act(() => deleteReminder(r.id), "Đã xoá nhắc nhở.")}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </li>
        ))}
      </ul>

      <form
        className="bg-muted/40 grid gap-3 rounded-lg border p-3 sm:grid-cols-[120px_160px_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          act(
            () =>
              upsertReminder({ serviceId, daysBefore, channel, destination, enabled: true }),
            "Đã thêm nhắc nhở.",
          );
        }}
      >
        <div>
          <Label htmlFor="rem-days">Báo trước (ngày)</Label>
          <Input
            id="rem-days"
            type="number"
            min="0"
            value={daysBefore}
            onChange={(e) => setDaysBefore(Number(e.target.value))}
          />
        </div>
        <div>
          <Label htmlFor="rem-channel">Kênh</Label>
          <NativeSelect
            id="rem-channel"
            value={channel}
            onChange={(e) => setChannel(e.target.value as ReminderChannel)}
          >
            {(Object.keys(REMINDER_CHANNEL_LABELS) as ReminderChannel[]).map((c) => (
              <option key={c} value={c}>
                {REMINDER_CHANNEL_LABELS[c]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="rem-dest">Email / Webhook URL</Label>
          <Input
            id="rem-dest"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder={channel === "WEBHOOK" ? "https://hooks.slack.com/…" : "email@…"}
          />
        </div>
        <Button type="submit" size="sm" disabled={pending}>
          <Plus className="size-3.5" /> Thêm
        </Button>
      </form>
      <p className="text-muted-foreground text-xs">
        Việc gửi thật chạy qua endpoint <code>/api/cron/check-reminders</code> (đặt cron mỗi 6 giờ).
        Email cần cấu hình <code>RESEND_API_KEY</code>.
      </p>
    </div>
  );
}
