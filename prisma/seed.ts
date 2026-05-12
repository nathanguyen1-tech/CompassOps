import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { subDays, subMonths } from "date-fns";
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
  projectName?: string;
  authMethod?: string;
  billingOwner?: string;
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

// Ngày cố định (00:00 UTC) — khớp định dạng dd/MM/yyyy không lệ thuộc múi giờ.
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

const SERVICES: SeedService[] = [
  // --- Nhân Hòa — theo bảng "QuanLy_DichVu_NhanHoa_compass247" (cập nhật 11/05/2026).
  //     Tất cả gắn vendor "Nhân Hòa" (nhà đăng ký / nơi quản lý qua id.nhanhoa.com);
  //     registry/CA thực tế (VNNIC, Sectigo) ghi trong mô tả & ghi chú.
  {
    name: "Tên miền .VN compass247.vn (VNNIC)",
    description: "Phí duy trì tên miền .VN nộp cho VNNIC (đăng ký qua Nhân Hòa)",
    vendor: "Nhân Hòa",
    category: "Domain",
    cost: 350_000,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: day("2026-04-10"),
    lastRenewalDate: day("2026-04-10"),
    projectName: "compass247.vn",
    billingOwner: "Compass247 (compass247.vn)",
    authMethod: "Email xác nhận (id.nhanhoa.com)",
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production,critical",
    notes: "Phí duy trì tên miền .VN nộp cho VNNIC",
  },
  {
    name: "Phí dịch vụ tên miền .VN (Nhân Hòa)",
    description: "Phí dịch vụ quản lý tên miền của nhà đăng ký Nhân Hòa",
    vendor: "Nhân Hòa",
    category: "Domain",
    cost: 152_900,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: day("2026-04-10"),
    lastRenewalDate: day("2026-04-10"),
    projectName: "compass247.vn",
    billingOwner: "Compass247 (compass247.vn)",
    authMethod: "Email xác nhận (id.nhanhoa.com)",
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production",
    notes: "Phí dịch vụ quản lý tên miền của nhà đăng ký",
  },
  {
    name: "DNSSEC Tên miền .VN",
    description: "DNSSEC cho tên miền compass247.vn (qua Nhân Hòa)",
    vendor: "Nhân Hòa",
    category: "Domain",
    cost: 42_900,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: day("2025-05-05"),
    lastRenewalDate: day("2025-05-05"), // hết hạn 05/05/2026 — đã quá hạn
    status: "EXPIRED",
    projectName: "compass247.vn",
    billingOwner: "Compass247 (compass247.vn)",
    authMethod: "Email xác nhận (id.nhanhoa.com)",
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production",
    notes: "⚠️ KIỂM TRA: Đã hết hạn 05/05/2026 - cần gia hạn",
  },
  {
    name: "SSL Positive Wildcard *.compass247.vn",
    description:
      "Chứng chỉ SSL Wildcard Sectigo PositiveSSL (qua Nhân Hòa) — bảo vệ tên miền chính + tất cả subdomain",
    vendor: "Nhân Hòa",
    category: "SSL",
    cost: 2_157_840,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: day("2026-05-11"),
    lastRenewalDate: day("2026-05-11"),
    projectName: "compass247.vn",
    billingOwner: "Compass247 (compass247.vn)",
    authMethod: "Email xác nhận (id.nhanhoa.com)",
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production,compliance",
    notes: "Bảo vệ tên miền chính + tất cả subdomain",
  },
  {
    name: "Hosting Cá Nhân compass247.vn",
    description: "Gói shared hosting entry-level (Hosting Cá Nhân) tại Nhân Hòa",
    vendor: "Nhân Hòa",
    category: "Hosting",
    cost: 686_400,
    currency: "VND",
    billingCycle: "YEARLY",
    startDate: day("2025-09-17"),
    lastRenewalDate: day("2025-09-17"),
    projectName: "compass247.vn",
    billingOwner: "Compass247 (compass247.vn)",
    authMethod: "Email xác nhận (id.nhanhoa.com)",
    accountUrl: "https://id.nhanhoa.com",
    accountEmail: "admin@compass247.vn",
    tags: "production,critical",
    notes: "Gói shared hosting entry-level",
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
  await prisma.invoice.deleteMany();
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
        projectName: s.projectName,
        authMethod: s.authMethod,
        billingOwner: s.billingOwner,
        accountUrl: s.accountUrl,
        accountEmail: s.accountEmail,
        tags: s.tags,
        notes: s.notes,
      },
    });

    // Vài bản ghi thanh toán lịch sử cho dịch vụ đã gia hạn
    if (s.lastRenewalDate) {
      const payment = await prisma.payment.create({
        data: {
          serviceId: created.id,
          amount: s.cost,
          currency: s.currency,
          paidAt: s.lastRenewalDate,
          paymentMethod: s.currency === "VND" ? "Chuyển khoản" : "Credit Card",
          notes: "Gia hạn (dữ liệu mẫu)",
        },
      });
      // Hoá đơn mẫu cho các dịch vụ Nhân Hòa — gắn với lần thanh toán vừa tạo.
      if (s.vendor === "Nhân Hòa") {
        await prisma.invoice.create({
          data: {
            serviceId: created.id,
            paymentId: payment.id,
            invoiceNumber: `NH-${s.lastRenewalDate.getFullYear()}-${String(
              created.id.slice(-4),
            ).toUpperCase()}`,
            issuedAt: s.lastRenewalDate,
            amount: s.cost,
            currency: s.currency,
            notes: "Hoá đơn gia hạn (dữ liệu mẫu)",
          },
        });
      }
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
