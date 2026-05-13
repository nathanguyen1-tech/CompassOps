/**
 * add-invoice.ts — ghi Invoice (+ Payment + tuỳ chọn mark-renewed) vào DB.
 *
 * Dùng: đẩy 1 object JSON qua stdin
 *   echo '{ ...json... }' | npx tsx scripts/add-invoice.ts
 *
 * JSON shape:
 *   {
 *     "invoice": {
 *       "serviceId":     "<cuid>",          // bắt buộc
 *       "invoiceNumber": "INV-...",         // optional
 *       "issuedAt":      "2026-04-15",      // yyyy-MM-dd hoặc ISO
 *       "amount":        1234567,
 *       "currency":      "VND",
 *       "fileUrl":       "https://...",     // cloud share link (OPTIONAL nếu có oneDriveItemId)
 *       "notes":         "..."              // SKILL ghi: "Tên file gốc: ...\nsha256: ..."
 *     },
 *     "payment": {                           // OPTIONAL — tạo Payment + gắn vào Invoice
 *       "amount":        1234567,
 *       "currency":      "VND",
 *       "paidAt":        "2026-04-15",
 *       "paymentMethod": "Chuyển khoản",
 *       "transactionId": "FT26...",
 *       "notes":         "..."
 *     },
 *     "linkExistingPaymentId": "<cuid>",     // OPTIONAL — link Payment có sẵn (thay vì tạo mới)
 *     "markRenewed":          true,          // OPTIONAL — sau khi ghi, update Service:
 *                                            //   lastRenewalDate = issuedAt
 *                                            //   nextRenewalDate = issuedAt + 1 cycle
 *                                            //   reactivate nếu đang EXPIRED
 *                                            //   CHỈ thực hiện nếu issuedAt >= service.lastRenewalDate hiện tại
 *                                            //   (hoặc >= service.startDate nếu chưa có lastRenewal)
 *     "sha256":              "<hex>",        // OPTIONAL — idempotency: nếu Invoice đã có
 *                                            //   sha256 này trong notes thì REFUSE (trả error)
 *     "oneDriveItemId":      "01ABC..."      // OPTIONAL — nếu set, script sẽ tự gọi Graph API
 *                                            //   tạo share link và set vào invoice.fileUrl.
 *                                            //   Bỏ qua nếu invoice.fileUrl đã có giá trị.
 *   }
 *
 * Output (stdout, JSON):
 *   {
 *     "ok": true,
 *     "invoiceId":  "...",
 *     "paymentId":  "..." | null,
 *     "renewed":    true | false,            // có thực sự mark-renewed không
 *     "renewedSkippedReason": "..." | null,  // nếu markRenewed=true nhưng skip
 *     "shareLinkCreated":    true | false    // có tự tạo share link từ oneDriveItemId không
 *   }
 *   { "ok": false, "error": "..." }
 *
 * Toàn bộ ghi DB chạy trong 1 `$transaction` để atomic.
 */
import "./_load-env";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { invoiceSchema, paymentSchema } from "../src/lib/schemas";
import { addCycle, type BillingCycle } from "../src/lib/renewal";
import { createShareLink } from "../src/lib/ms-graph";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./dev.db",
});
const prisma = new PrismaClient({ adapter });

async function readStdin(): Promise<string> {
  return await new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", reject);
  });
}

function fail(msg: string): never {
  process.stdout.write(JSON.stringify({ ok: false, error: msg }) + "\n");
  process.exit(1);
}

async function main() {
  const raw = await readStdin();
  if (!raw.trim()) fail("Stdin trống — cần JSON input.");

  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch (e) {
    fail(`JSON không hợp lệ: ${(e as Error).message}`);
  }

  const obj = input as {
    invoice?: { fileUrl?: string; [k: string]: unknown };
    payment?: unknown;
    linkExistingPaymentId?: string;
    markRenewed?: boolean;
    sha256?: string;
    oneDriveItemId?: string;
  };

  if (!obj.invoice) fail("Thiếu field `invoice`.");
  if (obj.payment && obj.linkExistingPaymentId)
    fail("Không thể vừa tạo Payment mới vừa link Payment cũ.");

  // Idempotency: chặn import file đã có trong DB (theo sha256 lưu trong notes).
  if (obj.sha256) {
    const dup = await prisma.invoice.findFirst({
      where: { notes: { contains: `sha256: ${obj.sha256}` } },
      select: { id: true },
    });
    if (dup) fail(`File này đã import (Invoice id=${dup.id}). Refuse để tránh trùng.`);
  }

  // Nếu có oneDriveItemId và invoice.fileUrl trống → tự tạo share link.
  let shareLinkCreated = false;
  const invoiceInput = { ...obj.invoice };
  if (obj.oneDriveItemId && !invoiceInput.fileUrl) {
    try {
      const url = await createShareLink(obj.oneDriveItemId, {
        type: "view",
        scope: "organization",
      });
      invoiceInput.fileUrl = url;
      shareLinkCreated = true;
    } catch (e) {
      fail(`Tạo share link OneDrive thất bại: ${(e as Error).message}`);
    }
  }

  const parsedInv = invoiceSchema.safeParse(invoiceInput);
  if (!parsedInv.success)
    fail(`Invoice không hợp lệ: ${parsedInv.error.issues[0]?.message ?? "lỗi schema"}`);
  const inv = parsedInv.data;

  const svc = await prisma.service.findUnique({
    where: { id: inv.serviceId },
  });
  if (!svc) fail(`Service id=${inv.serviceId} không tồn tại.`);

  // Quyết định mark-renewed (nếu user yêu cầu)
  let willRenew = false;
  let renewedSkippedReason: string | null = null;
  if (obj.markRenewed) {
    const baseline = svc.lastRenewalDate ?? svc.startDate;
    if (inv.issuedAt.getTime() >= baseline.getTime()) {
      willRenew = true;
    } else {
      renewedSkippedReason = `issuedAt (${inv.issuedAt.toISOString().slice(0, 10)}) sớm hơn lastRenewalDate hiện tại (${baseline.toISOString().slice(0, 10)})`;
    }
  }

  // Chuẩn bị Payment input (nếu có)
  let paymentInput: ReturnType<typeof paymentSchema.parse> | null = null;
  if (obj.payment) {
    const parsedPay = paymentSchema.safeParse({
      ...(obj.payment as object),
      serviceId: inv.serviceId,
    });
    if (!parsedPay.success)
      fail(`Payment không hợp lệ: ${parsedPay.error.issues[0]?.message ?? "lỗi schema"}`);
    paymentInput = parsedPay.data;
  } else if (obj.linkExistingPaymentId) {
    const existing = await prisma.payment.findUnique({
      where: { id: obj.linkExistingPaymentId },
      select: { serviceId: true, invoice: { select: { id: true } } },
    });
    if (!existing) fail(`Payment id=${obj.linkExistingPaymentId} không tồn tại.`);
    if (existing.serviceId !== inv.serviceId)
      fail("Payment liên kết không thuộc dịch vụ này.");
    if (existing.invoice) fail("Payment này đã có hoá đơn rồi.");
  }

  // Chạy atomic: tạo Payment (nếu có) → tạo Invoice với paymentId → mark renewed (nếu có).
  const result = await prisma.$transaction(async (tx) => {
    let paymentId: string | null = null;
    if (paymentInput) {
      const created = await tx.payment.create({
        data: {
          serviceId: paymentInput.serviceId,
          amount: paymentInput.amount,
          currency: paymentInput.currency,
          paidAt: paymentInput.paidAt,
          paymentMethod: paymentInput.paymentMethod,
          transactionId: paymentInput.transactionId,
          invoiceUrl: paymentInput.invoiceUrl,
          notes: paymentInput.notes,
        },
        select: { id: true },
      });
      paymentId = created.id;
    } else if (obj.linkExistingPaymentId) {
      paymentId = obj.linkExistingPaymentId;
    }

    const createdInv = await tx.invoice.create({
      data: {
        serviceId: inv.serviceId,
        paymentId,
        invoiceNumber: inv.invoiceNumber,
        issuedAt: inv.issuedAt,
        amount: inv.amount,
        currency: inv.currency,
        fileUrl: inv.fileUrl,
        notes: inv.notes,
      },
      select: { id: true },
    });

    let renewed = false;
    if (willRenew) {
      const cycle = svc.billingCycle as BillingCycle;
      const nextRenewalDate =
        cycle === "ONE_TIME"
          ? inv.issuedAt
          : addCycle(inv.issuedAt, cycle, svc.customDays);
      await tx.service.update({
        where: { id: svc.id },
        data: {
          lastRenewalDate: inv.issuedAt,
          nextRenewalDate,
          status: svc.status === "EXPIRED" ? "ACTIVE" : svc.status,
        },
      });
      renewed = true;
    }

    return { invoiceId: createdInv.id, paymentId, renewed };
  });

  process.stdout.write(
    JSON.stringify({
      ok: true,
      invoiceId: result.invoiceId,
      paymentId: result.paymentId,
      renewed: result.renewed,
      renewedSkippedReason,
      shareLinkCreated,
    }) + "\n",
  );
}

main()
  .catch((e) => {
    process.stdout.write(
      JSON.stringify({ ok: false, error: (e as Error).message ?? String(e) }) + "\n",
    );
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
