/**
 * scan-onedrive.ts — quét folder OneDrive `<MS_GRAPH_ONEDRIVE_ROOT>/<Vendor>/...`
 * qua Microsoft Graph API, download mỗi file để compute sha256, so với DB.
 *
 * Dùng:
 *   npx tsx scripts/scan-onedrive.ts
 *
 * Config qua env:
 *   MS_GRAPH_TENANT_ID, MS_GRAPH_CLIENT_ID — bắt buộc (xem docs/onedrive-setup.md)
 *   MS_GRAPH_ONEDRIVE_ROOT — folder gốc, mặc định "CompassOps-Invoices"
 *
 * File được cache xuống `scripts/_cache/<vendorFolder>/<fileName>` để:
 *   1. Skill dùng Read tool đọc PDF/ảnh từ local path
 *   2. Tránh download lại nếu chạy lại scan
 *
 * Output (stdout, JSON):
 *   {
 *     "root":     "CompassOps-Invoices",
 *     "account":  "user@tenant.onmicrosoft.com",
 *     "files":    [
 *       {
 *         "oneDriveItemId":   "01ABC...",        // ID Graph để download / tạo share link
 *         "vendorFolder":     "Nhân Hòa",
 *         "vendorId":         "cmp..." | null,
 *         "fileName":         "invoice_xyz.pdf",
 *         "localCachePath":   "scripts/_cache/Nhân Hòa/invoice_xyz.pdf",
 *         "sha256":           "abc123...",
 *         "sizeBytes":        12345,
 *         "mimeType":         "application/pdf",
 *         "status":           "pending" | "imported",
 *         "existingInvoiceId": "..." | null
 *       }
 *     ],
 *     "warnings": [ ... ]
 *   }
 */
import "./_load-env";
import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import {
  downloadItem,
  getOneDriveRoot,
  graphJson,
  listChildrenByPath,
  loadAuth,
  type DriveItem,
} from "../src/lib/ms-graph";

const SUPPORTED_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);
const CACHE_ROOT = path.resolve(process.cwd(), "scripts", "_cache");

async function ensureDir(p: string) {
  await fs.mkdir(p, { recursive: true });
}

function sha256(buf: Buffer): string {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function fileExistsWithHash(filePath: string, expectedHash: string): Promise<boolean> {
  try {
    const buf = await fs.readFile(filePath);
    return sha256(buf) === expectedHash;
  } catch {
    return false;
  }
}

async function main() {
  const auth = await loadAuth();
  if (!auth) {
    process.stdout.write(
      JSON.stringify(
        {
          error: "Chưa đăng nhập Microsoft Graph. Chạy: npx tsx scripts/ms-auth-login.ts",
        },
        null,
        2,
      ) + "\n",
    );
    process.exit(1);
  }

  const root = getOneDriveRoot();
  const warnings: string[] = [];

  // 1. List subfolder = vendor
  let subfolders: DriveItem[];
  try {
    subfolders = (await listChildrenByPath(root)).filter((c) => c.folder);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg.includes("itemNotFound") || msg.includes("404")) {
      process.stdout.write(
        JSON.stringify(
          {
            root,
            files: [],
            warnings: [
              `Folder "${root}" không tồn tại trong OneDrive. Tạo folder này qua web https://onedrive.live.com hoặc File Explorer.`,
            ],
          },
          null,
          2,
        ) + "\n",
      );
      return;
    }
    throw e;
  }

  if (subfolders.length === 0) {
    process.stdout.write(
      JSON.stringify(
        {
          root,
          files: [],
          warnings: [
            `Folder "${root}" rỗng. Tạo subfolder theo tên Vendor (vd "Nhân Hòa", "AWS"…) rồi upload hoá đơn vào.`,
          ],
        },
        null,
        2,
      ) + "\n",
    );
    return;
  }

  // 2. Connect DB, load vendors
  const prisma = new PrismaClient({
    adapter: new PrismaBetterSqlite3({
      url: process.env.DATABASE_URL ?? "file:./dev.db",
    }),
  });

  try {
    const vendors = await prisma.vendor.findMany({ select: { id: true, name: true } });
    const vendorByName = new Map(vendors.map((v) => [v.name, v.id]));

    type OutFile = {
      oneDriveItemId: string;
      vendorFolder: string;
      vendorId: string | null;
      fileName: string;
      localCachePath: string;
      sha256: string;
      sizeBytes: number;
      mimeType: string;
      status: "pending" | "imported";
      existingInvoiceId: string | null;
    };

    const out: OutFile[] = [];

    for (const folder of subfolders) {
      const vendorFolder = folder.name;
      const vendorId = vendorByName.get(vendorFolder) ?? null;
      if (!vendorId) {
        warnings.push(
          `Folder "${vendorFolder}" không khớp Vendor.name nào trong DB. Đổi tên folder, hoặc tạo Vendor mới qua UI /vendors.`,
        );
      }

      // List file trong folder vendor
      const items = await listChildrenByPath(`${root}/${vendorFolder}`);
      for (const item of items) {
        if (item.folder) continue; // skip nested folder
        const ext = path.extname(item.name).toLowerCase();
        if (!SUPPORTED_EXT.has(ext)) continue;

        // Path cache local
        const cacheDir = path.join(CACHE_ROOT, vendorFolder);
        await ensureDir(cacheDir);
        const cachePath = path.join(cacheDir, item.name);

        // Tải file nếu cache không có hoặc hash khác (Graph cung cấp sha256Hash cho 1 số tenant
        // nhưng KHÔNG đảm bảo — vẫn compute lại từ bytes).
        let buf: Buffer;
        const graphHash = item.file?.hashes?.sha256Hash?.toLowerCase();
        if (graphHash && (await fileExistsWithHash(cachePath, graphHash))) {
          buf = await fs.readFile(cachePath);
        } else {
          buf = await downloadItem(item.id);
          await fs.writeFile(cachePath, buf);
        }
        const hash = sha256(buf);

        // Query DB xem đã import chưa
        const existing = await prisma.invoice.findFirst({
          where: { notes: { contains: `sha256: ${hash}` } },
          select: { id: true },
        });

        out.push({
          oneDriveItemId: item.id,
          vendorFolder,
          vendorId,
          fileName: item.name,
          localCachePath: path.relative(process.cwd(), cachePath),
          sha256: hash,
          sizeBytes: item.size ?? buf.length,
          mimeType: item.file?.mimeType ?? "application/octet-stream",
          status: existing ? "imported" : "pending",
          existingInvoiceId: existing?.id ?? null,
        });
      }
    }

    // Optional: lấy info account để in
    let accountUpn: string | undefined;
    try {
      const me = await graphJson<{ userPrincipalName: string }>("/me");
      accountUpn = me.userPrincipalName;
    } catch {
      /* không sao */
    }

    process.stdout.write(
      JSON.stringify(
        { root, account: accountUpn, files: out, warnings },
        null,
        2,
      ) + "\n",
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("Lỗi:", e);
  process.exit(1);
});
