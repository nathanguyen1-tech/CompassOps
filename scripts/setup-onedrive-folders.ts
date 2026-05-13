/**
 * setup-onedrive-folders.ts — tạo cấu trúc folder OneDrive cho skill add-invoice.
 *
 * Tạo:
 *   <Drive root>/<MS_GRAPH_ONEDRIVE_ROOT>/
 *     <Vendor.name>/        ← 1 folder cho mỗi Vendor trong DB
 *
 * Idempotent: chạy nhiều lần ok — đã có thì skip, chưa có thì tạo.
 *
 * Dùng:
 *   npx tsx scripts/setup-onedrive-folders.ts
 */
import "./_load-env";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import {
  getOneDriveRoot,
  graphJson,
  listChildrenByPath,
  loadAuth,
  type DriveItem,
} from "../src/lib/ms-graph";

async function ensureFolder(parentPath: string, name: string): Promise<{
  created: boolean;
  item: DriveItem;
}> {
  // Liệt kê children của parentPath, xem có folder tên `name` chưa.
  const children = await listChildrenByPath(parentPath);
  const existing = children.find((c) => c.name === name && c.folder);
  if (existing) return { created: false, item: existing };

  // Chưa có → tạo.
  const encoded = parentPath
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  const url = encoded
    ? `/me/drive/root:/${encoded}:/children`
    : `/me/drive/root/children`;
  const item = await graphJson<DriveItem>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      folder: {},
      "@microsoft.graph.conflictBehavior": "fail",
    }),
  });
  return { created: true, item };
}

async function main() {
  const auth = await loadAuth();
  if (!auth) {
    console.error("❌ Chưa đăng nhập. Chạy: npx tsx scripts/ms-auth-login.ts");
    process.exit(1);
  }

  // Verify /me works (token còn hạn / refresh ok)
  const me = await graphJson<{ userPrincipalName: string }>("/me");
  console.log(`✅ Đã login: ${me.userPrincipalName}`);

  const root = getOneDriveRoot();

  // 1. Đảm bảo root folder tồn tại
  const rootRes = await ensureFolder("", root);
  console.log(
    rootRes.created
      ? `✓ Đã tạo folder gốc: ${root}`
      : `· Folder gốc đã có: ${root}`,
  );

  // 2. Lấy list vendor từ DB
  const prisma = new PrismaClient({
    adapter: new PrismaBetterSqlite3({
      url: process.env.DATABASE_URL ?? "file:./dev.db",
    }),
  });

  try {
    const vendors = await prisma.vendor.findMany({
      select: { name: true },
      orderBy: { name: "asc" },
    });
    console.log(`\nTạo subfolder cho ${vendors.length} vendor:`);

    let createdCount = 0;
    let existingCount = 0;
    for (const v of vendors) {
      const res = await ensureFolder(root, v.name);
      if (res.created) {
        console.log(`  ✓ Tạo: ${v.name}`);
        createdCount += 1;
      } else {
        console.log(`  · Đã có: ${v.name}`);
        existingCount += 1;
      }
    }

    console.log(
      `\n✅ Xong: ${createdCount} folder mới, ${existingCount} đã tồn tại.`,
    );
    console.log(`\nMở thử trên web: https://onedrive.live.com (hoặc OneDrive M365)`);
    console.log(`Folder gốc: /<Drive>/${root}/`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(async (e) => {
  // Một số lỗi Graph trả 4xx + JSON body — in nguyên text để debug.
  if (e instanceof Error) {
    console.error("\n❌ Lỗi:", e.message);
  } else {
    console.error("\n❌ Lỗi:", e);
  }
  process.exit(1);
});
