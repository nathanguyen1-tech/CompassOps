import Link from "next/link";
import { Download, FileSpreadsheet } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SettingsForm } from "@/components/settings/settings-form";
import { ImportJsonButton } from "@/components/settings/import-json-button";

export const metadata = { title: "Cài đặt" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [settings, counts] = await Promise.all([
    getSettings(),
    Promise.all([
      prisma.service.count(),
      prisma.vendor.count(),
      prisma.category.count(),
      prisma.payment.count(),
    ]),
  ]);
  const [services, vendors, categories, payments] = counts;
  const dbUrl = process.env.DATABASE_URL ?? "file:./dev.db";

  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Cài đặt</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tuỳ chọn chung</CardTitle>
          <CardDescription>Đơn vị tiền mặc định và kênh nhận nhắc nhở.</CardDescription>
        </CardHeader>
        <CardContent>
          <SettingsForm initial={settings} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sao lưu & khôi phục</CardTitle>
          <CardDescription>
            Hiện có {services} dịch vụ · {vendors} nhà cung cấp · {categories} danh mục · {payments} thanh toán.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Link href="/api/export" className={cn(buttonVariants({ variant: "default", size: "sm" }))}>
              <Download className="size-3.5" /> Xuất toàn bộ (JSON)
            </Link>
            <ImportJsonButton />
            <Link
              href="/compassops-import-template.csv"
              download
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <FileSpreadsheet className="size-3.5" /> Tải file mẫu CSV
            </Link>
          </div>
          <p className="text-muted-foreground text-xs">
            Toàn bộ dữ liệu nằm trong một file SQLite (<code>{dbUrl}</code>). Để sao lưu nhanh, chỉ
            cần copy file đó. Import JSON sẽ <strong>thay thế</strong> dữ liệu hiện tại.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nhắc nhở tự động</CardTitle>
          <CardDescription>Chạy định kỳ qua endpoint cron.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Đặt một cron job gọi <code>GET /api/cron/check-reminders?token=$CRON_SECRET</code> mỗi 6
            giờ (Vercel Cron, crontab, GitHub Actions…). Thêm <code>&dryRun=1</code> để xem trước mà
            không gửi/đánh dấu.
          </p>
          <p className="text-muted-foreground text-xs">
            Email cần <code>RESEND_API_KEY</code> + <code>EMAIL_FROM</code>. Webhook gửi POST JSON tới
            URL bạn nhập trong từng nhắc nhở.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
