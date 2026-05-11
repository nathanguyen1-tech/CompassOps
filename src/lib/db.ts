import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

// Prisma 7 dùng query compiler + driver adapter (không còn query engine binary).
// SQLite -> better-sqlite3 (đồng bộ, gọn, lý tưởng cho self-host 1 file DB).

const databaseUrl = process.env.DATABASE_URL ?? "file:./dev.db";

function makeClient() {
  const adapter = new PrismaBetterSqlite3({ url: databaseUrl });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as {
  prisma?: ReturnType<typeof makeClient>;
};

export const prisma = globalForPrisma.prisma ?? makeClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
