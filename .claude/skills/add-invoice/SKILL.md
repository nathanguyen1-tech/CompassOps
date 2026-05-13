---
name: add-invoice
description: Tự động import hoá đơn từ OneDrive (Microsoft 365) vào CompassOps DB. Kích hoạt khi user nói "import hoá đơn", "scan OneDrive", "có hoá đơn mới", "đồng bộ hoá đơn", hoặc bất cứ yêu cầu nào liên quan tới việc lấy hoá đơn đã upload OneDrive đưa vào hệ thống. Skill scan folder `<MS_GRAPH_ONEDRIVE_ROOT>/<Vendor>/` qua Microsoft Graph API, download file, đọc PDF/ảnh, match service, ghi Invoice + Payment + mark renewed.
---

# Skill: add-invoice

## Bối cảnh CompassOps

- App self-host theo dõi dịch vụ trả phí; DB SQLite; Prisma 7. Xem `AGENTS.md`.
- Schema: `Service 1—N Invoice`, `Invoice 0..1—1 Payment` (`Invoice.paymentId @unique`).
- Money là `Float`; nhập `yyyy-MM-dd` cho ngày.
- Vendor / Service / Category — KHÔNG tạo từ skill (phải tạo qua UI `/vendors`, `/services`).

## Luồng tổng thể

```
User: upload HĐ tay vào OneDrive (subfolder theo vendor)
   <OneDrive root>/CompassOps-Invoices/Nhân Hòa/invoice_xyz.pdf
   ↓
Skill: chạy scan-onedrive.ts → list pending files (Graph API)
   ↓
Skill: với mỗi file pending:
        - đọc file đã cache local
        - extract info
        - match service trong vendor đó
        - CONFIRM với user
        - pipe JSON vào add-invoice.ts (tự tạo share link)
        - ghi Invoice + Payment + mark renewed
```

## Tiền điều kiện (verify trước khi chạy)

1. File `.ms-auth.json` tồn tại (user đã login). Nếu chưa → in:
   > "Bạn chưa login Microsoft Graph. Chạy: `npx tsx scripts/ms-auth-login.ts`. Hướng dẫn setup app Azure AD: `docs/onedrive-setup.md`."
2. Env `MS_GRAPH_TENANT_ID` + `MS_GRAPH_CLIENT_ID` đã có trong `.env.local`.

Có thể quickly verify bằng:
```bash
npx tsx scripts/ms-auth-status.ts
```

## Workflow chi tiết

### Bước 1 — Scan OneDrive

```bash
npx tsx scripts/scan-onedrive.ts
```

Output JSON gồm:
- `root`: folder gốc đang dùng (mặc định `CompassOps-Invoices`)
- `account`: UPN của user đang login
- `files[]`: mỗi file `{ oneDriveItemId, vendorFolder, vendorId, fileName, localCachePath, sha256, sizeBytes, mimeType, status: 'pending'|'imported', existingInvoiceId }`
- `warnings[]`: folder không khớp Vendor.name

**Xử lý cases**:
- Có `error` field (chưa login) → in cho user, dừng.
- `files` rỗng → "Không có hoá đơn mới."
- `warnings` không rỗng → in cho user, **vẫn tiếp tục** xử lý các file thuộc folder hợp lệ.

### Bước 2 — Liệt kê file pending, hỏi user xử lý

```
const pending = files.filter(f => f.status === 'pending' && f.vendorId);
```

In ra:
```
Tìm thấy 3 hoá đơn mới (account: user@tenant.onmicrosoft.com):
  [1] Nhân Hòa / invoice_4839201.pdf (245 KB)
  [2] AWS / aws_2026-04.pdf (88 KB)
  [3] Twilio / twilio_2026-04-30.pdf (12 KB)
Xử lý tất cả, hoặc chọn số nào?
```

User trả "tất cả" / "1,3" / "chỉ AWS" → skill chọn subset, xử lý lần lượt.

### Bước 3 — Với từng file: đọc nội dung

Dùng Read tool với `file_path` = `localCachePath` (đã download bởi scan script).
- PDF: Read đọc text trực tiếp.
- JPG/PNG: Read đọc qua vision.

Trích:
- `invoiceNumber` — số HĐ (có thể null)
- `issuedAt` — yyyy-MM-dd
- `amount` — tổng cuối ĐÃ VAT (KHÔNG subtotal)
- `currency` — `VND` cho HĐ Việt, USD/EUR cho ngoại
- `serviceHint` — tên dịch vụ / domain / SKU trên HĐ

Field không chắc → `null`, hỏi user xác nhận.

### Bước 4 — Match Service

```bash
npx tsx scripts/find-service.ts "<serviceHint hoặc keyword>"
```

Output JSON sorted by score. **Lọc client-side** theo `vendor === vendorFolder` của file.

- 0 match → "Vendor `<X>` không có service nào khớp `<hint>`. Bạn cần tạo service trước qua `/services`."
- 1 match → confirm (xem bước 5).
- Nhiều match → liệt kê top 3, hỏi user chọn số.

### Bước 5 — CONFIRM với user (BẮT BUỘC, không skip)

```
File: invoice_4839201.pdf
Vendor (từ folder): Nhân Hòa
Đã trích:
  - Số HĐ:  INV-2026-0042
  - Ngày:   2026-04-15
  - Tiền:   350.000 VND

Service khớp: "Tên miền .VN compass247.vn (VNNIC)"
  - cost: 350.000 VND, chu kỳ: YEARLY
  - lastRenewalDate: 2025-04-15
  - nextRenewalDate: 2026-04-15

Nếu xác nhận, sẽ:
  1. Tạo Payment(paidAt=2026-04-15, amount=350.000 VND, method="Chuyển khoản")
  2. Tạo Invoice(invoiceNumber=INV-2026-0042, fileUrl=<auto-tạo share link OneDrive>)
  3. Link Payment ↔ Invoice
  4. Mark renewed: set lastRenewalDate=2026-04-15, nextRenewalDate=2027-04-15

Tiếp tục? (yes / sửa <field> = <value> / skip / abort)
```

User có thể nói "yes" / "sửa amount=355000" / "skip file này".

### Bước 6 — Ghi DB

Build JSON theo shape của `scripts/add-invoice.ts`:

```jsonc
{
  "invoice": {
    "serviceId":     "<service.id>",
    "invoiceNumber": "INV-2026-0042",
    "issuedAt":      "2026-04-15",
    "amount":        350000,
    "currency":      "VND",
    "notes":         "Tên file gốc: invoice_4839201.pdf\nsha256: <hex>"
    // fileUrl: KHÔNG SET — script tự tạo từ oneDriveItemId
  },
  "payment": {
    "amount":        350000,
    "currency":      "VND",
    "paidAt":        "2026-04-15",
    "paymentMethod": "Chuyển khoản",
    "notes":         "Tự động tạo từ skill add-invoice"
  },
  "markRenewed":     true,
  "sha256":          "<hex từ scan output>",
  "oneDriveItemId":  "<id từ scan output>"
}
```

**Lưu ý quan trọng**:
- `invoice.notes` **BẮT BUỘC** chứa dòng `sha256: <hex>` — đây là chỉ số idempotency.
- `sha256` field riêng để script double-check trước khi insert.
- KHÔNG set `invoice.fileUrl` thủ công — để script tự lấy share link OneDrive từ `oneDriveItemId`.
- `payment.paymentMethod`: `"Chuyển khoản"` cho VND, `"Credit Card"` cho non-VND.
- `payment.paidAt = invoice.issuedAt` (đa số đúng cho HĐ tự charge).
- `markRenewed: true` luôn (script tự skip nếu `issuedAt` cũ hơn `lastRenewalDate`).

**Cách pipe JSON vào script** (cross-platform an toàn):

Tạo folder tạm nếu chưa có, ghi JSON vào file, pipe, xoá:
```bash
mkdir -p scripts/_inputs
# Bash: dùng heredoc
cat > scripts/_inputs/input.json <<'JSON'
{ ... JSON đầy đủ ... }
JSON
cat scripts/_inputs/input.json | npx tsx scripts/add-invoice.ts
rm scripts/_inputs/input.json
```

Trên PowerShell: thay `cat > ... <<EOF` bằng Set-Content `@'...'@` (heredoc PowerShell).

### Bước 7 — Parse output, báo user

```jsonc
// Thành công:
{ "ok": true, "invoiceId": "...", "paymentId": "...", "renewed": true, "shareLinkCreated": true }
// Lỗi:
{ "ok": false, "error": "..." }
```

- `ok: true` + `renewed: true` → "✅ Đã import + mark renewed: Service nextRenewalDate sẽ là 2027-04-15."
- `ok: true` + `renewed: false`, có `renewedSkippedReason` → "✅ Đã import (KHÔNG mark renewed: `<reason>`)."
- `ok: false`:
  - `"File này đã import (Invoice id=...)"` → duplicate sha256. Báo user, skip, sang file kế.
  - Lỗi validate amount/date → quay lại bước 5, sửa.
  - Lỗi tạo share link → có thể quyền `Files.ReadWrite` chưa grant. Báo user xem `docs/onedrive-setup.md`.

### Bước 8 — Tổng kết

Sau khi xử lý hết files đã chọn:
```
✅ Đã import 2/3 hoá đơn:
   - Nhân Hòa / invoice_4839201.pdf → Invoice <id>, mark renewed
   - AWS / aws_2026-04.pdf → Invoice <id>, mark renewed
   - Twilio / twilio_2026-04-30.pdf → SKIP (duplicate sha256)
```

## Lưu ý

- **KHÔNG** tạo Vendor / Service / Category mới từ skill. Nếu thiếu → user tự tạo qua UI rồi quay lại.
- **KHÔNG** xoá / move / rename file trên OneDrive. File là of-record của user.
- Cache local ở `scripts/_cache/<vendorFolder>/<fileName>` (gitignored). Không xoá sau khi import — user có thể cần đối chiếu.
- **Currency parsing**:
  - `1,500,000 VND` (kiểu Việt — dấu `.` ngăn nghìn, dấu `,` thập phân) → 1500000.
  - `$1,234.56` (kiểu Mỹ) → 1234.56 USD.
- **VAT**: lấy số **tổng cộng đã VAT** (thường ở chân hoá đơn, có dòng "Tổng cộng" / "Total"). KHÔNG subtotal.
- **Trùng sha256** → script refuse với error rõ ràng. Đây là tính năng, không phải bug.
- Nếu file Zalo gửi là ảnh chụp PDF: vẫn xử lý được — Read tool dùng vision cho JPG/PNG.

## Khi gặp lỗi

| Triệu chứng | Nguyên nhân | Khắc phục |
|---|---|---|
| `Chưa đăng nhập` | Chưa có `.ms-auth.json` | Chạy `ms-auth-login.ts` |
| `Refresh token thất bại` | Refresh token hết 90 ngày | Login lại |
| `Folder "..." không tồn tại trong OneDrive` | User chưa tạo folder root | Tạo folder qua web/Explorer |
| `Folder "X" không khớp Vendor` | Tên folder sai chính tả | Đổi tên folder = `Vendor.name` chính xác |
| `Insufficient privileges` khi tạo share link | Permission `Files.ReadWrite` chưa grant admin consent | Xem `docs/onedrive-setup.md` bước 3 |
