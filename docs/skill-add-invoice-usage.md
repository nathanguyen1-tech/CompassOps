# Hướng dẫn sử dụng Skill `add-invoice`

> 📘 **Chưa setup?** Đọc [`docs/skill-add-invoice-setup.md`](./skill-add-invoice-setup.md) trước — hướng dẫn setup đầy đủ từ A đến Z. Tài liệu hiện tại tập trung vào **cách dùng skill hằng ngày** sau khi đã setup xong.

> **Skill là gì?** Skill là 1 năng lực được "dạy" thêm cho Claude Code — khi bạn nói chuyện với Claude bằng tiếng Việt tự nhiên, Claude sẽ tự nhận ra ý định và thực hiện chuỗi thao tác phức tạp thay bạn. Skill `add-invoice` đảm nhận **toàn bộ quy trình import hoá đơn vào CompassOps** từ file PDF/ảnh bạn lưu trên OneDrive.

---

## 1. Skill này làm gì?

**Tóm tắt 1 câu**: Bạn upload hoá đơn lên OneDrive đúng folder → bảo Claude "import hoá đơn" → DB CompassOps được cập nhật xong, gồm Invoice + Payment + ngày gia hạn.

**Trước khi có skill (làm tay)**:
1. Mở app CompassOps → vào trang chi tiết dịch vụ
2. Click tab Hoá đơn → form Thêm hoá đơn → điền 6 trường (số HĐ, ngày, tiền, currency, file URL, ghi chú)
3. Click tab Thanh toán → form Thêm thanh toán → điền 7 trường (số tiền, ngày, phương thức, mã giao dịch…)
4. Click nút "Đánh dấu đã gia hạn" để dời ngày gia hạn
5. Lặp lại cho từng dịch vụ — mỗi tháng có thể là 5–10 lần

⏱️ Tổng: ~3–5 phút/hoá đơn. Dễ sót thông tin hoặc nhập sai số.

**Sau khi có skill**:
1. Upload file PDF/ảnh lên OneDrive đúng folder NCC
2. Nói: *"Import hoá đơn mới"*
3. Skill hỏi confirm → bạn duyệt
4. Done.

⏱️ Tổng: ~30 giây/hoá đơn. Không sai vì số liệu copy thẳng từ file.

---

## 2. Setup lần đầu (chỉ làm 1 lần)

Trước khi dùng được skill, cần làm 2 việc một lần duy nhất:

### Việc 1 — Đăng ký app Azure AD

Bạn cần tạo 1 "ứng dụng" trong Microsoft Azure để cấp quyền cho skill truy cập OneDrive. Toàn bộ hướng dẫn từng bước nằm ở:

📄 **[`docs/onedrive-setup.md`](./onedrive-setup.md)** — 6 bước, ~10 phút.

Sau khi xong, bạn có:
- `MS_GRAPH_CLIENT_ID` (UUID)
- `MS_GRAPH_TENANT_ID` (UUID)

### Việc 2 — Chạy wizard setup

```bash
npm run skill:setup
```

Wizard sẽ tự động 3 bước:
1. **Hỏi `MS_GRAPH_CLIENT_ID` + `MS_GRAPH_TENANT_ID`** (nếu `.env.local` chưa có) → tự ghi vào file.
2. **Mở device code login** Microsoft — in mã + URL, bạn mở browser, paste mã, login M365, grant permissions.
3. **Tạo folder OneDrive** `CompassOps-Invoices/<Vendor>/` cho mỗi Vendor trong DB.

```
╔══════════════════════════════════════════════════════════════╗
║  CompassOps — Setup Skill add-invoice                        ║
║  Wizard cài đặt 3 bước: credentials → login → folder OneDrive ║
╚══════════════════════════════════════════════════════════════╝

┌──────────────────────────────────────────────
│  Bước 1/3 — Kiểm tra credentials Azure AD
└──────────────────────────────────────────────
✓ MS_GRAPH_CLIENT_ID: ...
✓ MS_GRAPH_TENANT_ID: ...

┌──────────────────────────────────────────────
│  Bước 2/3 — Login Microsoft Graph
└──────────────────────────────────────────────
✓ Đã login (token còn hạn)
  hoặc → mở mã ABCD-1234 ở https://login.microsoft.com/device

┌──────────────────────────────────────────────
│  Bước 3/3 — Tạo folder OneDrive cho mỗi Vendor
└──────────────────────────────────────────────
  ✓ Tạo: Nhân Hòa
  · Đã có: AWS
  ...
```

Wizard **idempotent** — chạy lại nhiều lần OK, đã có gì giữ nguyên:
- Env có sẵn → skip prompt
- Token còn hạn → skip login (muốn login lại: xoá `.ms-auth.json` rồi chạy lại)
- Folder đã có → skip tạo

### Mỗi khi thêm Vendor mới qua UI `/vendors`

Chạy lại wizard (hoặc gọn hơn):
```bash
npm run skill:folders
```
Script chỉ tạo folder thiếu, không đụng folder đã có.

### Các lệnh tiện ích khác

```bash
npm run skill:status   # Kiểm tra token Microsoft còn hạn không, test /me
npm run skill:scan     # Quét OneDrive thấy file pending (debug)
npm run skill:login    # Login lại Microsoft (xoá .ms-auth.json trước nếu muốn fresh)
npm run skill:folders  # Chỉ tạo lại folder OneDrive
```

---

## 3. Quy trình sử dụng hằng ngày

### Bước A — Lấy hoá đơn về máy

Tuỳ vendor, bạn có thể:
- Tải PDF từ email vendor gửi (Nhân Hòa, AWS billing email…)
- Download từ vendor portal (login → invoice → download)
- Lưu ảnh chụp từ Zalo (vendor gửi ảnh hoá đơn qua Zalo)

→ Có file `.pdf` / `.jpg` / `.png` trên máy.

### Bước B — Upload OneDrive

Mở OneDrive (web hoặc File Explorer nếu đã sync) → vào folder `CompassOps-Invoices/<TÊN VENDOR>/` → upload file vào.

⚠️ **Quan trọng**: tên folder phải **chính xác** = `Vendor.name` trong DB CompassOps. Ví dụ folder phải là `Nhân Hòa` (có dấu, viết hoa chữ N và H), KHÔNG phải `nhanhoa` hay `Nhan Hoa`.

→ Skill nhận diện vendor TỪ TÊN FOLDER, không từ nội dung file. Đặt sai folder = match sai service.

### Bước C — Gọi skill

Trong Claude Code, gõ một trong các câu sau (tự nhiên, không cần copy đúng):

- *"Import hoá đơn mới"*
- *"Đồng bộ hoá đơn từ OneDrive"*
- *"Có hoá đơn nào mới không?"*
- *"Quét OneDrive xem có hoá đơn mới"*
- *"Add invoice mới"*

Skill `add-invoice` sẽ tự kích hoạt (Claude tự nhận diện ý định).

### Bước D — Confirm

Skill sẽ:
1. Quét OneDrive → liệt kê file pending
2. Đọc nội dung file → trích info
3. Match service trong DB
4. **Hiển thị tóm tắt → hỏi bạn confirm**

Ví dụ output:
```
Tìm thấy 2 hoá đơn mới (account: admin@compass247.vn):
  [1] Nhân Hòa / invoice_4839201.pdf (245 KB)
  [2] AWS / aws_2026-04.pdf (88 KB)

Xử lý cả 2?

File: invoice_4839201.pdf
Vendor: Nhân Hòa
Đã trích: Số HĐ INV-2026-0042, ngày 2026-04-15, tiền 350.000 VND
Service match: "Tên miền .VN compass247.vn (VNNIC)"
  cost: 350.000 VND, YEARLY
  lastRenewalDate: 2025-04-15 → sẽ → 2026-04-15
  nextRenewalDate: 2026-04-15 → sẽ → 2027-04-15

Tiếp tục?
```

Bạn trả: `yes` / `sửa amount=355000` / `skip` / `abort`.

### Bước E — Skill ghi DB

Sau khi bạn confirm, skill:
1. Tự gọi Graph API tạo share link cho file trên OneDrive
2. Tạo Payment trong DB
3. Tạo Invoice (link với Payment, fileUrl = share link)
4. Cập nhật Service: lastRenewalDate, nextRenewalDate, reactivate nếu đang EXPIRED

Tất cả trong 1 transaction — hoặc thành công cả, hoặc rollback cả.

### Bước F — Tổng kết

```
✅ Đã import 2/2 hoá đơn:
  - Nhân Hòa / invoice_4839201.pdf → Invoice <id>, mark renewed
  - AWS / aws_2026-04.pdf → Invoice <id>, mark renewed
```

Mở app CompassOps tại http://localhost:3000 → vào dịch vụ tương ứng → tab Hoá đơn / Thanh toán → bạn sẽ thấy data mới.

---

## 4. Skill hoạt động như thế nào? (Behind the scenes)

Phần này giải thích **cơ chế** để bạn hiểu skill làm gì khi chạy, không bắt buộc đọc.

### Các thành phần

| File | Vai trò |
|---|---|
| `.claude/skills/add-invoice/SKILL.md` | "Sách hướng dẫn" cho Claude — quy trình 8 bước |
| `src/lib/ms-graph.ts` | Module gọi Microsoft Graph API: auth, list/download file, tạo share link |
| `scripts/ms-auth-login.ts` | Login lần đầu (device code flow) |
| `scripts/ms-auth-status.ts` | Kiểm tra token còn hạn không |
| `scripts/setup-onedrive-folders.ts` | Tạo `CompassOps-Invoices/<Vendor>/` cho tất cả Vendor |
| `scripts/scan-onedrive.ts` | Quét OneDrive, download file, sha256, check DB → liệt kê file pending |
| `scripts/find-service.ts` | Tìm Service theo keyword |
| `scripts/add-invoice.ts` | Ghi Invoice + Payment + mark renewed |

### Quy trình kỹ thuật

```
┌─────────────────────────────────────────────────────────────┐
│  USER nói: "Import hoá đơn mới"                             │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│  CLAUDE đọc SKILL.md → bắt đầu quy trình                    │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
       [scripts/scan-onedrive.ts]                              
   ┌───────────────────────────────────────────┐               
   │ 1. Đọc .ms-auth.json → access token       │               
   │    (refresh nếu sắp hết hạn)              │               
   │ 2. GET /me/drive/root:/CompassOps-...     │               
   │    → list subfolder (= vendors)           │               
   │ 3. Với mỗi folder, list file PDF/ảnh      │               
   │ 4. Download nội dung mỗi file             │               
   │ 5. Compute sha256                         │               
   │ 6. Query DB: notes LIKE '%sha256: X%'?    │               
   │ 7. Trả JSON: pending vs imported          │               
   │    + cache file vào scripts/_cache/       │               
   └───────────────────────────────────────────┘               
                       │
                       ▼
       Claude lọc files pending → in list → hỏi user xử lý cái nào
                       │
                       ▼ (user trả "tất cả")
       Với mỗi file:                                            
   ┌───────────────────────────────────────────┐               
   │ 1. Read tool đọc PDF/ảnh từ cache local   │               
   │ 2. Vision/OCR trích info                  │               
   │ 3. [find-service.ts] tìm service match    │               
   │ 4. CONFIRM với user                       │               
   └───────────────────────────────────────────┘               
                       │
                       ▼ (user confirm)
       [scripts/add-invoice.ts] với JSON stdin:                
   ┌───────────────────────────────────────────┐               
   │ 1. Validate qua zod (invoiceSchema +      │               
   │    paymentSchema)                         │               
   │ 2. Check sha256 trùng (idempotency)       │               
   │ 3. POST /me/drive/items/X/createLink      │               
   │    → cloud share link                     │               
   │ 4. $transaction:                          │               
   │    - prisma.payment.create()              │               
   │    - prisma.invoice.create() (paymentId)  │               
   │    - prisma.service.update() (renew)      │               
   │ 5. Trả JSON kết quả                       │               
   └───────────────────────────────────────────┘               
                       │
                       ▼
       Claude báo user: ✅ Đã import xong
```

### Cơ chế chống trùng (idempotency)

Mỗi Invoice trong DB có field `notes` lưu sha256 của file gốc, ví dụ:
```
Tên file gốc: invoice_4839201.pdf
sha256: 8b84e4f77a941f1053e1eb65f7ea43e6f14fd021ac46b299574f496b4919aa09
```

Khi scan, mỗi file OneDrive được compute sha256, query DB tìm `notes LIKE '%sha256: <hex>%'`. Nếu tồn tại → đã import → skip.

Nghĩa là:
- Bạn có thể chạy skill nhiều lần liên tiếp — chỉ file mới mới được import.
- Đổi tên file trên OneDrive **không** ảnh hưởng (sha256 dựa trên nội dung).
- Sửa nội dung file (vd resave PDF) **sẽ** đổi sha256 → coi như file mới.

### Cơ chế "mark renewed"

Khi import Invoice với `markRenewed: true`, skill so sánh:
- `invoice.issuedAt` (ngày phát hành HĐ)
- `service.lastRenewalDate` (ngày gia hạn lần trước trong DB)

Chỉ update nếu `issuedAt >= lastRenewalDate`. Logic này tránh trường hợp:
- Bạn import 1 HĐ cũ từ 2024 (vd nhập bù) → KHÔNG được lùi `nextRenewalDate` về 2025.

Nếu update, các trường được set:
- `lastRenewalDate = invoice.issuedAt`
- `nextRenewalDate = invoice.issuedAt + 1 chu kỳ` (theo `billingCycle`)
- Nếu service đang `EXPIRED` → set thành `ACTIVE` (reactivate)

---

## 5. Các tình huống thường gặp

### Q: Tôi thêm Vendor mới qua UI `/vendors`, skill có tự tạo folder OneDrive không?

**Không tự động**. Bạn cần chạy lại:
```bash
npx tsx scripts/setup-onedrive-folders.ts
```
Script idempotent — chỉ tạo folder thiếu, không đụng folder đã có.

### Q: Folder OneDrive đặt sai tên thì sao?

Skill sẽ in warning trong output scan:
```
"warnings": [
  "Folder \"nhanhoa\" không khớp Vendor.name nào trong DB. Đổi tên folder, hoặc tạo Vendor mới qua UI /vendors."
]
```
Bạn có 2 cách sửa:
1. Đổi tên folder OneDrive cho khớp Vendor.name (vd `nhanhoa` → `Nhân Hòa`).
2. Tạo Vendor mới đúng tên folder trong UI `/vendors`.

### Q: PDF của tôi là scan/ảnh chụp, không có text. Skill đọc được không?

**Được** — Read tool dùng vision cho ảnh JPG/PNG, và cũng đọc được PDF dạng ảnh. Tuy nhiên độ chính xác phụ thuộc chất lượng ảnh. Skill sẽ:
- Trích những gì đọc được
- Field nào KHÔNG chắc → đánh `null` và hỏi bạn nhập tay

### Q: Hoá đơn của tôi có 2 dịch vụ trong 1 file (vd domain + hosting). Skill xử lý sao?

Hiện tại skill chỉ tạo **1 Invoice / 1 file**. Nếu HĐ có nhiều dòng → skill chọn 1 service "đại diện" để match (thường theo amount nổi bật nhất) và hỏi bạn xác nhận. Bạn có thể:
- Confirm để gắn vào 1 service (ghi tổng tiền)
- Hoặc tự tách HĐ thành 2 file PDF, upload riêng từng cái

### Q: Tôi muốn dùng folder khác `CompassOps-Invoices` thì sao?

Đổi env trong `.env.local`:
```bash
MS_GRAPH_ONEDRIVE_ROOT=Bills-2026
```
Skill sẽ scan folder mới này. Lưu ý cấu trúc subfolder vẫn phải là `<Vendor.name>/`.

### Q: Skill có ghi đè hay xoá file trên OneDrive không?

**Không.** Skill **chỉ ĐỌC** file OneDrive (download để tính sha256 + đọc nội dung) và **TẠO** share link. KHÔNG bao giờ xoá / move / sửa file. File trên OneDrive là of-record của bạn — skill tôn trọng.

### Q: Cache local ở `scripts/_cache/` có cần xoá không?

Không bắt buộc. Cache giúp scan lại nhanh hơn (không phải download lại). Bạn xoá khi nào muốn:
```bash
rm -rf scripts/_cache
```
Lần scan kế tiếp sẽ download lại từ OneDrive.

### Q: Tôi xoá Invoice trong app, có ảnh hưởng file OneDrive không?

**Không.** Xoá Invoice trong DB chỉ xoá row trong DB. File OneDrive vẫn còn. Nếu scan lại, file sẽ lại được liệt kê là `pending` (vì sha256 không còn trong notes của Invoice nào) → bạn có thể import lại.

### Q: Làm sao biết token Microsoft còn hạn?

```bash
npx tsx scripts/ms-auth-status.ts
```
In ra: account, tenant, token còn bao nhiêu phút, có gọi `/me` thành công không.

### Q: Token hết hạn / refresh fail thì sao?

```bash
npx tsx scripts/ms-auth-login.ts
```
Login lại từ đầu (~30 giây, mở browser paste code).

### Q: Test skill mà không muốn động vào DB thật?

Trong nội bộ session, bạn có thể:
1. `npm run db:reset` — reset DB về state seed cố định
2. Tạo file PDF giả → upload OneDrive
3. Test skill → import vào DB
4. `npm run db:reset` lần nữa để xoá toàn bộ

DB state luôn deterministic (seed cố định ngày & số HĐ).

---

## 6. Khi gặp lỗi

| Triệu chứng | Nguyên nhân | Khắc phục |
|---|---|---|
| "Chưa đăng nhập Microsoft Graph" | Thiếu `.ms-auth.json` | Chạy `ms-auth-login.ts` |
| "Thiếu env MS_GRAPH_*" | `.env.local` chưa có config | Xem `docs/onedrive-setup.md` |
| "Folder X không tồn tại trong OneDrive" | Chưa tạo folder gốc | Chạy `setup-onedrive-folders.ts` |
| "Folder Y không khớp Vendor" | Tên folder sai chính tả | Đổi tên hoặc tạo Vendor |
| "File này đã import" | Bạn upload trùng file (sha256 trùng) | Đây là idempotency — file đã có Invoice trong DB. OK. |
| "Insufficient privileges" khi tạo share link | Permission `Files.ReadWrite` chưa grant admin consent | Xem `docs/onedrive-setup.md` bước 3 |
| "Refresh token thất bại" | Token >90 ngày không refresh / admin revoke | Login lại |
| Skill không tự kích hoạt | Câu nói chưa rõ ý | Thử câu rõ hơn: *"Quét OneDrive import hoá đơn"* hoặc gọi trực tiếp `npx tsx scripts/scan-onedrive.ts` |

---

## 7. Tài liệu liên quan

- 📄 [`docs/onedrive-setup.md`](./onedrive-setup.md) — checklist setup Azure AD app
- 📄 [`.claude/skills/add-invoice/SKILL.md`](../.claude/skills/add-invoice/SKILL.md) — "sách hướng dẫn" cho Claude (kỹ thuật, không cần đọc nếu chỉ dùng)
- 📄 [`AGENTS.md`](../AGENTS.md) — kiến trúc tổng quan dự án
- 📄 [`src/lib/ms-graph.ts`](../src/lib/ms-graph.ts) — module Graph client (đọc nếu muốn debug)

---

## 8. Tổng quan flow ngắn gọn

```
1. Setup 1 lần:
   - Đăng ký Azure AD app (docs/onedrive-setup.md)
   - npm run skill:setup    ← wizard tự hỏi env + login + tạo folder

2. Mỗi lần có hoá đơn:
   - Upload file lên OneDrive/CompassOps-Invoices/<Vendor>/
   - Nói "import hoá đơn" với Claude
   - Confirm tóm tắt → Done

3. Bảo trì:
   - Thêm Vendor mới → npm run skill:folders
   - Token hết hạn (90 ngày) → npm run skill:login
   - Check token còn hạn → npm run skill:status
   - Reset test → npm run db:reset
```
