/**
 * skill-setup.ts — wizard tự động setup skill `add-invoice` từ đầu tới cuối.
 *
 * Dùng:
 *   npm run skill:setup
 *   (hoặc: npx tsx scripts/skill-setup.ts)
 *
 * Wizard sẽ tuần tự:
 *   1. Kiểm tra `.env.local` có MS_GRAPH_CLIENT_ID + MS_GRAPH_TENANT_ID chưa.
 *      Nếu thiếu → hỏi user, ghi vào file.
 *   2. Chạy device code login (spawn `scripts/ms-auth-login.ts`).
 *   3. Tạo folder OneDrive (spawn `scripts/setup-onedrive-folders.ts`).
 *   4. In tóm tắt + bước tiếp theo.
 *
 * Mỗi step có thể skip qua bằng env:
 *   SKIP_ENV=1 SKIP_LOGIN=1 SKIP_FOLDERS=1  npm run skill:setup
 *
 * Idempotent: chạy lại được — đã có gì thì giữ.
 */
import "./_load-env";
import * as readline from "node:readline/promises";
import { promises as fs } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { stdin, stdout } from "node:process";

const ENV_FILE = path.resolve(process.cwd(), ".env.local");
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function banner(title: string) {
  console.log("");
  console.log("┌" + "─".repeat(60));
  console.log(`│  ${title}`);
  console.log("└" + "─".repeat(60));
}

async function readEnvLocal(): Promise<Record<string, string>> {
  try {
    const raw = await fs.readFile(ENV_FILE, "utf8");
    const out: Record<string, string> = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let val = m[2];
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      out[m[1]] = val;
    }
    return out;
  } catch {
    return {};
  }
}

async function writeEnvLocal(updates: Record<string, string>): Promise<void> {
  // Đọc nguyên file, replace từng key nếu đã có, append nếu chưa.
  let raw = "";
  try {
    raw = await fs.readFile(ENV_FILE, "utf8");
  } catch {
    raw = "";
  }

  const lines = raw.split(/\r?\n/);
  const seen = new Set<string>();

  const updatedLines = lines.map((line) => {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=/);
    if (!m) return line;
    const key = m[1];
    if (key in updates) {
      seen.add(key);
      return `${key}=${updates[key]}`;
    }
    return line;
  });

  // Append những key chưa có
  for (const [k, v] of Object.entries(updates)) {
    if (!seen.has(k)) {
      if (
        updatedLines.length > 0 &&
        updatedLines[updatedLines.length - 1].trim() !== ""
      ) {
        updatedLines.push("");
      }
      updatedLines.push(`${k}=${v}`);
    }
  }

  // Đảm bảo có header nếu file vừa tạo
  if (!raw) {
    updatedLines.unshift(
      "# Local overrides — KHÔNG commit (đã gitignored qua `.env*`).",
      "",
      "# --- Microsoft Graph (skill add-invoice) ---",
      "# Lấy từ Azure AD App registration. Xem docs/onedrive-setup.md.",
    );
  }

  await fs.writeFile(ENV_FILE, updatedLines.join("\n"), "utf8");
}

async function promptEnv(): Promise<void> {
  if (process.env.SKIP_ENV) {
    console.log("⏭  Skip env check (SKIP_ENV=1)");
    return;
  }

  banner("Bước 1/3 — Kiểm tra credentials Azure AD");
  const current = await readEnvLocal();
  const hasClient = current.MS_GRAPH_CLIENT_ID && UUID_RE.test(current.MS_GRAPH_CLIENT_ID);
  const hasTenant = current.MS_GRAPH_TENANT_ID && UUID_RE.test(current.MS_GRAPH_TENANT_ID);

  if (hasClient && hasTenant) {
    console.log(`✓ MS_GRAPH_CLIENT_ID: ${current.MS_GRAPH_CLIENT_ID}`);
    console.log(`✓ MS_GRAPH_TENANT_ID: ${current.MS_GRAPH_TENANT_ID}`);
    console.log(`  (đọc từ ${ENV_FILE})`);
    return;
  }

  console.log("");
  console.log("Chưa có credentials đầy đủ trong .env.local.");
  console.log("Bạn cần đăng ký Azure AD app trước — xem docs/onedrive-setup.md.");
  console.log("");

  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    let clientId = current.MS_GRAPH_CLIENT_ID ?? "";
    while (!UUID_RE.test(clientId)) {
      clientId = (
        await rl.question(`MS_GRAPH_CLIENT_ID (UUID): `)
      ).trim();
      if (!UUID_RE.test(clientId)) {
        console.log(`  ❌ Không đúng định dạng UUID. Ví dụ: 8308288a-ce14-4eef-a668-5683ce95e2cc`);
      }
    }

    let tenantId = current.MS_GRAPH_TENANT_ID ?? "";
    while (!UUID_RE.test(tenantId)) {
      tenantId = (
        await rl.question(`MS_GRAPH_TENANT_ID (UUID): `)
      ).trim();
      if (!UUID_RE.test(tenantId)) {
        console.log(`  ❌ Không đúng định dạng UUID.`);
      }
    }

    await writeEnvLocal({
      MS_GRAPH_CLIENT_ID: clientId,
      MS_GRAPH_TENANT_ID: tenantId,
    });
    console.log(`✓ Đã ghi vào ${ENV_FILE}`);
  } finally {
    rl.close();
  }
}

function runScript(scriptName: string, label: string, skipEnv?: string): boolean {
  if (skipEnv && process.env[skipEnv]) {
    console.log(`⏭  Skip ${label} (${skipEnv}=1)`);
    return true;
  }

  console.log("");
  console.log(`▶ Chạy: npx tsx scripts/${scriptName}`);
  console.log("");

  const result = spawnSync("npx", ["tsx", `scripts/${scriptName}`], {
    stdio: "inherit",
    shell: true,
  });

  if (result.status !== 0) {
    console.error(`\n❌ ${label} thất bại (exit ${result.status}).`);
    return false;
  }
  return true;
}

async function main() {
  console.log("");
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  CompassOps — Setup Skill add-invoice                        ║");
  console.log("║  Wizard cài đặt 3 bước: credentials → login → folder OneDrive ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");

  // 1. Env check / prompt
  await promptEnv();

  // 2. Login Microsoft Graph
  banner("Bước 2/3 — Login Microsoft Graph (device code flow)");

  // Idempotency: nếu đã có .ms-auth.json + token còn dùng được → skip
  const authFile = path.resolve(process.cwd(), ".ms-auth.json");
  let alreadyAuthed = false;
  try {
    await fs.access(authFile);
    const statusRes = spawnSync(
      "npx",
      ["tsx", "scripts/ms-auth-status.ts"],
      { stdio: "pipe", shell: true },
    );
    if (statusRes.status === 0) {
      alreadyAuthed = true;
      console.log("✓ Đã login Microsoft Graph (token còn hạn).");
      console.log("  Muốn login lại? Xoá `.ms-auth.json` rồi chạy lại wizard.");
    } else {
      console.log("⚠ Có .ms-auth.json nhưng token không hoạt động → login lại.");
    }
  } catch {
    // No auth file — fall through to login
  }

  if (!alreadyAuthed) {
    console.log("Script sẽ in 1 mã + URL. Mở browser, paste mã, login M365 và cấp quyền.");
    console.log("");
    const loginOk = runScript("ms-auth-login.ts", "Login Microsoft", "SKIP_LOGIN");
    if (!loginOk) {
      console.error("\nDừng wizard. Sửa lỗi rồi chạy lại `npm run skill:setup`.");
      process.exit(1);
    }
  }

  // 3. Tạo folder OneDrive
  banner("Bước 3/3 — Tạo folder OneDrive cho mỗi Vendor");
  const foldersOk = runScript(
    "setup-onedrive-folders.ts",
    "Tạo folder OneDrive",
    "SKIP_FOLDERS",
  );
  if (!foldersOk) {
    console.error("\nDừng wizard. Sửa lỗi rồi chạy lại `npm run skill:setup`.");
    process.exit(1);
  }

  // 4. Summary
  banner("✅ Setup hoàn tất");
  console.log("");
  console.log("Skill add-invoice đã sẵn sàng. Cách dùng:");
  console.log("");
  console.log("  1. Upload hoá đơn lên OneDrive:");
  console.log("     <OneDrive>/CompassOps-Invoices/<Vendor>/<file>.pdf");
  console.log("");
  console.log("  2. Trong Claude Code, nói:");
  console.log('     "Import hoá đơn mới"');
  console.log("");
  console.log("Lệnh khác:");
  console.log("  npm run skill:status   — kiểm tra token Microsoft");
  console.log("  npm run skill:scan     — quét OneDrive (debug)");
  console.log("");
  console.log("Hướng dẫn chi tiết: docs/skill-add-invoice-usage.md");
}

main().catch((e) => {
  console.error("\n❌ Lỗi:", e instanceof Error ? e.message : e);
  process.exit(1);
});
