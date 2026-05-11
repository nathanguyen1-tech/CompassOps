import { prisma } from "@/lib/db";

export type ExportPayload = {
  app: "CompassOps";
  version: 1;
  exportedAt: string;
  vendors: unknown[];
  categories: unknown[];
  services: unknown[];
  payments: unknown[];
  reminders: unknown[];
  settings: { key: string; value: string }[];
};

export async function buildExportPayload(): Promise<ExportPayload> {
  const [vendors, categories, services, payments, reminders, settings] =
    await Promise.all([
      prisma.vendor.findMany(),
      prisma.category.findMany(),
      prisma.service.findMany(),
      prisma.payment.findMany(),
      prisma.reminder.findMany(),
      prisma.setting.findMany(),
    ]);
  return {
    app: "CompassOps",
    version: 1,
    exportedAt: new Date().toISOString(),
    vendors,
    categories,
    services,
    payments,
    reminders,
    settings: settings.map((s) => ({ key: s.key, value: s.value })),
  };
}
