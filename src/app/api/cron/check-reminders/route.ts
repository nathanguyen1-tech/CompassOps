import { differenceInCalendarDays } from "date-fns";
import { prisma } from "@/lib/db";
import { notifyReminder } from "@/lib/notify";

export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // chưa đặt secret → cho phép (tiện dev / self-host đơn giản)
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const auth = req.headers.get("authorization");
  return token === secret || auth === `Bearer ${secret}`;
}

async function run(req: Request) {
  if (!authorized(req)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const dryRun = new URL(req.url).searchParams.get("dryRun") === "1";
  const today = new Date();

  const reminders = await prisma.reminder.findMany({
    where: { enabled: true, service: { status: "ACTIVE" } },
    include: { service: { include: { vendor: true } } },
  });

  const fired: {
    service: string;
    vendor: string;
    channel: string;
    destination: string | null;
    daysLeft: number;
    sent: boolean;
    reason?: string;
  }[] = [];

  for (const r of reminders) {
    const daysLeft = differenceInCalendarDays(r.service.nextRenewalDate, today);
    const dueWindow = daysLeft <= r.daysBefore; // bao gồm cả đã quá hạn
    if (!dueWindow) continue;

    // Đã gửi trong chu kỳ hiện tại chưa? (mốc chu kỳ ≈ lần gia hạn gần nhất / ngày bắt đầu)
    const cycleStart = r.service.lastRenewalDate ?? r.service.startDate;
    if (r.lastSentAt && r.lastSentAt >= cycleStart) continue;

    const notice = {
      serviceName: r.service.name,
      vendorName: r.service.vendor.name,
      nextRenewalDate: r.service.nextRenewalDate,
      daysLeft,
      cost: r.service.cost,
      currency: r.service.currency,
    };
    const result = dryRun
      ? { sent: false, reason: "dry run" }
      : await notifyReminder(r.channel as "EMAIL", r.destination ?? r.service.accountEmail ?? null, notice);

    if (!dryRun && result.sent) {
      await prisma.reminder.update({ where: { id: r.id }, data: { lastSentAt: new Date() } });
    }
    fired.push({
      service: r.service.name,
      vendor: r.service.vendor.name,
      channel: r.channel,
      destination: r.destination ?? r.service.accountEmail ?? null,
      daysLeft,
      sent: result.sent,
      reason: result.reason,
    });
  }

  return Response.json({
    ok: true,
    checkedAt: today.toISOString(),
    dryRun,
    remindersChecked: reminders.length,
    fired,
  });
}

export const GET = run;
export const POST = run;
