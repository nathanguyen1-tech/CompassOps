// Gửi thông báo gia hạn. Email qua Resend HTTP API nếu có RESEND_API_KEY; webhook qua POST JSON.
// IN_APP: không cần gửi gì — bản thân dashboard chính là kênh "trong ứng dụng".

type NotifyResult = { sent: boolean; reason?: string };

export type ReminderNotice = {
  serviceName: string;
  vendorName: string;
  nextRenewalDate: Date;
  daysLeft: number;
  cost: number;
  currency: string;
};

function renderText(n: ReminderNotice): string {
  const when = n.daysLeft < 0 ? `đã quá hạn ${Math.abs(n.daysLeft)} ngày` : `còn ${n.daysLeft} ngày`;
  return `Dịch vụ "${n.serviceName}" (${n.vendorName}) sẽ gia hạn vào ${n.nextRenewalDate.toLocaleDateString("vi-VN")} — ${when}. Chi phí: ${n.cost} ${n.currency}.`;
}

export async function notifyReminder(
  channel: "EMAIL" | "WEBHOOK" | "IN_APP",
  destination: string | null,
  notice: ReminderNotice,
): Promise<NotifyResult> {
  try {
    if (channel === "IN_APP") return { sent: true };

    if (channel === "WEBHOOK") {
      if (!destination) return { sent: false, reason: "thiếu webhook URL" };
      const res = await fetch(destination, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: renderText(notice), ...notice }),
        signal: AbortSignal.timeout(5000),
      });
      return { sent: res.ok, reason: res.ok ? undefined : `webhook trả về ${res.status}` };
    }

    // EMAIL
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return { sent: false, reason: "chưa cấu hình RESEND_API_KEY" };
    if (!destination) return { sent: false, reason: "thiếu email nhận" };
    const from = process.env.EMAIL_FROM || "CompassOps <onboarding@resend.dev>";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [destination],
        subject: `[CompassOps] Gia hạn: ${notice.serviceName}`,
        text: renderText(notice),
      }),
      signal: AbortSignal.timeout(8000),
    });
    return { sent: res.ok, reason: res.ok ? undefined : `Resend trả về ${res.status}` };
  } catch (e) {
    return { sent: false, reason: e instanceof Error ? e.message : "lỗi gửi" };
  }
}
