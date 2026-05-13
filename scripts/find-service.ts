/**
 * find-service.ts — tra cứu Service phục vụ skill `add-invoice`.
 *
 * Dùng:
 *   npx tsx scripts/find-service.ts "<keyword>"
 *
 * Logic match (theo thứ tự ưu tiên):
 *   1) name exact (case-insensitive)
 *   2) name contains
 *   3) vendor.name contains
 *   4) projectName / billingOwner contains
 *
 * In ra JSON array để skill parse dễ:
 *   [{ id, name, vendor, category, cost, currency, billingCycle, status }, ...]
 *
 * Code/comment tiếng Việt theo convention CompassOps; identifier giữ English.
 */
import "./_load-env";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const q = (process.argv[2] ?? "").trim();
  if (!q) {
    console.error("Usage: tsx scripts/find-service.ts <keyword>");
    process.exit(1);
  }

  // SQLite không hỗ trợ `mode: 'insensitive'` qua Prisma; dùng LIKE đã case-insensitive
  // mặc định cho ASCII, còn tiếng Việt thì so khớp lowercase trong JS sau khi fetch.
  const all = await prisma.service.findMany({
    include: {
      vendor: { select: { name: true } },
      category: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  });

  const needle = q.toLowerCase();
  const scored = all
    .map((s) => {
      const name = s.name.toLowerCase();
      const vendor = s.vendor.name.toLowerCase();
      const project = (s.projectName ?? "").toLowerCase();
      const billing = (s.billingOwner ?? "").toLowerCase();

      let score = 0;
      if (name === needle) score = 100;
      else if (name.includes(needle)) score = 80;
      else if (vendor.includes(needle)) score = 60;
      else if (project.includes(needle) || billing.includes(needle)) score = 40;

      return { s, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const result = scored.map(({ s, score }) => ({
    id: s.id,
    name: s.name,
    vendor: s.vendor.name,
    category: s.category.name,
    cost: s.cost,
    currency: s.currency,
    billingCycle: s.billingCycle,
    status: s.status,
    projectName: s.projectName,
    billingOwner: s.billingOwner,
    matchScore: score,
  }));

  process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
