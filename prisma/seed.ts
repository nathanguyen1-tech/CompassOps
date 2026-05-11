import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { subDays, subMonths, subYears } from "date-fns";
import { calculateNextRenewal, type BillingCycle } from "../src/lib/renewal";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

const now = new Date();

type SeedService = {
  name: string;
  description?: string;
  vendor: string;
  category: string;
  cost: number;
  currency: string;
  billingCycle: BillingCycle;
  customDays?: number;
  startDate: Date;
  lastRenewalDate?: Date;
  status?: "ACTIVE" | "PAUSED" | "CANCELLED" | "EXPIRED";
  autoRenew?: boolean;
  accountUrl?: string;
  accountEmail?: string;
  tags?: string;
  notes?: string;
};

const CATEGORIES = [
  { name: "Domain", icon: "🌐", color: "#6366f1" },
  { name: "Hosting", icon: "🖥️", color: "#22c55e" },
  { name: "SSL", icon: "🔒", color: "#f59e0b" },
  { name: "Email", icon: "✉️", color: "#06b6d4" },
  { name: "AI API", icon: "🤖", color: "#a855f7" },
  { name: "Cloud", icon: "☁️", color: "#0ea5e9" },
  { name: "SaaS", icon: "🧩", color: "#ec4899" },
  { name: "SMS / Voice", icon: "📞", color: "#84cc16" },
];

const VENDORS = [
  { name: "Nhân Hòa", website: "https://nhanhoa.com", contactInfo: "support@nhanhoa.com · 1900 6680" },
  { name: "OpenAI", website: "https://openai.com", contactInfo: "help.openai.com" },
  { name: "GitHub", website: "https://github.com", contactInfo: "support@github.com" },
  { name: "Vercel", website: "https://vercel.com", contactInfo: "support@vercel.com" },
  { name: "Amazon Web Services", website: "https://aws.amazon.com", contactInfo: "AWS Support Console" },
  { name: "Cloudflare", website: "https://cloudflare.com", contactInfo: "support@cloudflare.com" },
  { name: "Twilio", website: "https://twilio.com", contactInfo: "help.twilio.com" },
  { name: "Plivo", website: "https://plivo.com", contactInfo: "support@plivo.com" },
  { name: "Microsoft", website: "https://microsoft.com", contactInfo: "Microsoft 365 Admin" },
];

const SERVICES: SeedService[] = [
  {
    name: "Tên miền compass247.vn",
    description: "Domain chính của hệ thống CompassOps",
    vendor: "Nhân Hòa",
    category: "Domain",
    cost: 750_000,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: subYears(now, 2),
    lastRenewalDate: subDays(now, 355), // sắp đến hạn (~10 ngày nữa)
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production,critical",
    notes: "Gia hạn sớm để tránh mất domain.",
  },
  {
    name: "Hosting Cloud Pro — compass247.vn",
    description: "Gói hosting cloud cho website chính",
    vendor: "Nhân Hòa",
    category: "Hosting",
    cost: 2_400_000,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: subYears(now, 1),
    lastRenewalDate: subMonths(now, 4),
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production,critical",
  },
  {
    name: "Chứng chỉ SSL DV — compass247.vn",
    description: "SSL domain validation",
    vendor: "Nhân Hòa",
    category: "SSL",
    cost: 180_000,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: subYears(now, 2),
    lastRenewalDate: subMonths(now, 13), // ĐÃ QUÁ HẠN
    accountEmail: "admin@compass247.vn",
    tags: "production,compliance",
    notes: "Cần gia hạn gấp — đã quá hạn.",
  },
  {
    name: "Email Hosting 10GB",
    description: "Email doanh nghiệp @compass247.vn",
    vendor: "Nhân Hòa",
    category: "Email",
    cost: 1_200_000,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: subMonths(now, 8),
    accountEmail: "admin@compass247.vn",
    tags: "production",
  },
  {
    name: "OpenAI API",
    description: "GPT API cho AI assistant",
    vendor: "OpenAI",
    category: "AI API",
    cost: 50,
    currency: "USD",
    billingCycle: "MONTHLY",
    startDate: subMonths(now, 6),
    lastRenewalDate: subDays(now, 12),
    accountUrl: "https://platform.openai.com",
    accountEmail: "billing@compass247.vn",
    tags: "production,variable-cost",
  },
  {
    name: "GitHub Team",
    description: "Private repos cho team dev",
    vendor: "GitHub",
    category: "SaaS",
    cost: 16,
    currency: "USD",
    billingCycle: "MONTHLY",
    startDate: subMonths(now, 10),
    lastRenewalDate: subDays(now, 5),
    accountUrl: "https://github.com/settings/billing",
    tags: "production",
  },
  {
    name: "Vercel Pro",
    description: "Hosting frontend / preview deployments",
    vendor: "Vercel",
    category: "Cloud",
    cost: 20,
    currency: "USD",
    billingCycle: "MONTHLY",
    startDate: subMonths(now, 4),
    lastRenewalDate: subDays(now, 20),
    accountUrl: "https://vercel.com/account/billing",
  },
  {
    name: "AWS — S3 + CloudFront",
    description: "Lưu trữ static assets & CDN",
    vendor: "Amazon Web Services",
    category: "Cloud",
    cost: 15,
    currency: "USD",
    billingCycle: "MONTHLY",
    startDate: subMonths(now, 14),
    lastRenewalDate: subDays(now, 8),
    accountUrl: "https://console.aws.amazon.com/billing",
    tags: "production,variable-cost",
  },
  {
    name: "Cloudflare Pro",
    description: "WAF + analytics cho compass247.vn",
    vendor: "Cloudflare",
    category: "SaaS",
    cost: 20,
    currency: "USD",
    billingCycle: "MONTHLY",
    startDate: subMonths(now, 7),
    lastRenewalDate: subDays(now, 25),
    accountUrl: "https://dash.cloudflare.com",
  },
  {
    name: "Twilio SMS — compass247",
    description: "Gửi OTP / thông báo SMS",
    vendor: "Twilio",
    category: "SMS / Voice",
    cost: 25,
    currency: "USD",
    billingCycle: "MONTHLY",
    startDate: subMonths(now, 9),
    lastRenewalDate: subDays(now, 18),
    accountUrl: "https://console.twilio.com",
    tags: "production,variable-cost",
  },
  {
    name: "Plivo Voice",
    description: "Tổng đài thoại dự phòng",
    vendor: "Plivo",
    category: "SMS / Voice",
    cost: 30,
    currency: "USD",
    billingCycle: "QUARTERLY",
    startDate: subMonths(now, 5),
    lastRenewalDate: subMonths(now, 2),
    status: "PAUSED",
    autoRenew: false,
  },
  {
    name: "Microsoft 365 Business Standard",
    description: "Office + Teams cho nhân viên",
    vendor: "Microsoft",
    category: "SaaS",
    cost: 6,
    currency: "USD",
    billingCycle: "YEARLY",
    startDate: subMonths(now, 3),
    accountUrl: "https://admin.microsoft.com",
  },
  {
    name: "Theme Premium — Landing page",
    description: "Mua một lần, license vĩnh viễn",
    vendor: "Microsoft",
    category: "SaaS",
    cost: 59,
    currency: "USD",
    billingCycle: "ONE_TIME",
    startDate: subMonths(now, 11),
    autoRenew: false,
  },
];

async function main() {
  // Reset (idempotent)
  await prisma.payment.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.service.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.category.deleteMany();
  await prisma.exchangeRate.deleteMany();
  await prisma.setting.deleteMany();

  const categoryByName = new Map<string, string>();
  for (const c of CATEGORIES) {
    const created = await prisma.category.create({ data: c });
    categoryByName.set(c.name, created.id);
  }

  const vendorByName = new Map<string, string>();
  for (const v of VENDORS) {
    const created = await prisma.vendor.create({ data: v });
    vendorByName.set(v.name, created.id);
  }

  for (const s of SERVICES) {
    const nextRenewalDate = calculateNextRenewal(
      s.startDate,
      s.billingCycle,
      s.customDays,
      s.lastRenewalDate ?? null,
      now,
    );
    const created = await prisma.service.create({
      data: {
        name: s.name,
        description: s.description,
        vendorId: vendorByName.get(s.vendor)!,
        categoryId: categoryByName.get(s.category)!,
        cost: s.cost,
        currency: s.currency,
        billingCycle: s.billingCycle,
        customDays: s.customDays,
        startDate: s.startDate,
        lastRenewalDate: s.lastRenewalDate ?? null,
        nextRenewalDate,
        status: s.status ?? "ACTIVE",
        autoRenew: s.autoRenew ?? true,
        accountUrl: s.accountUrl,
        accountEmail: s.accountEmail,
        tags: s.tags,
        notes: s.notes,
      },
    });

    // Vài bản ghi thanh toán lịch sử cho dịch vụ đã gia hạn
    if (s.lastRenewalDate) {
      await prisma.payment.create({
        data: {
          serviceId: created.id,
          amount: s.cost,
          currency: s.currency,
          paidAt: s.lastRenewalDate,
          paymentMethod: s.currency === "VND" ? "Chuyển khoản" : "Credit Card",
          notes: "Gia hạn (dữ liệu mẫu)",
        },
      });
    }

    // Reminder mặc định: báo trước 30 ngày và 7 ngày
    await prisma.reminder.createMany({
      data: [
        { serviceId: created.id, daysBefore: 30, channel: "IN_APP", enabled: true },
        { serviceId: created.id, daysBefore: 7, channel: "EMAIL", enabled: true, destination: s.accountEmail ?? "" },
      ],
    });
  }

  // Vài thanh toán bổ sung cho trang lịch sử
  const openai = await prisma.service.findFirst({ where: { name: "OpenAI API" } });
  if (openai) {
    await prisma.payment.createMany({
      data: [
        { serviceId: openai.id, amount: 42.18, currency: "USD", paidAt: subDays(now, 42), paymentMethod: "Credit Card" },
        { serviceId: openai.id, amount: 67.5, currency: "USD", paidAt: subDays(now, 72), paymentMethod: "Credit Card" },
      ],
    });
  }

  // Tỉ giá dự phòng (sẽ tự làm mới từ API sau 24h)
  await prisma.exchangeRate.createMany({
    data: [
      { fromCurrency: "USD", toCurrency: "VND", rate: 25_400 },
      { fromCurrency: "USD", toCurrency: "EUR", rate: 0.92 },
    ],
  });

  await prisma.setting.createMany({
    data: [
      { key: "defaultCurrency", value: "VND" },
      { key: "reminderEmail", value: "admin@compass247.vn" },
    ],
  });

  const count = await prisma.service.count();
  console.log(`✅ Seed xong: ${VENDORS.length} vendor, ${CATEGORIES.length} category, ${count} service.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
