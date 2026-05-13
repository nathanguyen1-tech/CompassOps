# Setup Skill `add-invoice` — Từ A đến Z

> **Đối tượng**: người mới clone repo CompassOps, muốn dùng được skill `add-invoice` để import hoá đơn từ OneDrive vào DB.
>
> **Thời gian**: ~20–30 phút (10 phút Azure portal + 5 phút wizard + 5 phút verify).
>
> **Kết quả cuối**: nói *"Import hoá đơn mới"* với Claude Code → skill tự scan OneDrive → ghi DB.

Tài liệu này **self-contained** — đọc 1 mạch là setup được, không phải nhảy doc khác.

---

## Mục lục

1. [Prerequisites — cần gì trước khi bắt đầu](#1-prerequisites)
2. [Clone & setup CompassOps](#2-clone--setup-compassops)
3. [Đăng ký Microsoft Azure AD app](#3-đăng-ký-microsoft-azure-ad-app)
4. [Chạy wizard `npm run skill:setup`](#4-chạy-wizard-npm-run-skillsetup)
5. [Test skill end-to-end](#5-test-skill-end-to-end)
6. [Troubleshooting](#6-troubleshooting)

---

## 1. Prerequisites

### 1.1. Phần mềm bắt buộc

| Phần mềm | Version | Check |
|---|---|---|
| **Node.js** | `>= 22` | `node --version` |
| **npm** | `>= 10` (đi kèm Node 22) | `npm --version` |
| **Git** | bất kỳ version mới | `git --version` |
| **Claude Code** | bất kỳ version mới | `claude --version` |

### 1.2. Tài khoản bắt buộc

| Tài khoản | Vai trò | Lưu ý |
|---|---|---|
| **Microsoft 365 (OneDrive for Business)** | Lưu hoá đơn upload | KHÔNG dùng được với Outlook.com personal — phải là tài khoản M365 (business/EDU) |
| **Admin tenant M365** | Grant consent cho Azure AD app | Nếu bạn không phải admin, nhờ IT trong tổ chức |

### 1.3. OS-specific notes

- **Windows**: dùng PowerShell hoặc Git Bash. Tài liệu này dùng cú pháp Bash.
- **Linux/macOS**: terminal bình thường.

---

## 2. Clone & setup CompassOps

### 2.1. Clone repository

```bash
git clone <repo-url> CompassOps
cd CompassOps
```

### 2.2. Cài dependencies

```bash
npm install
```

> Lệnh này tự chạy `prisma generate` (qua `postinstall`) để generate Prisma client vào `src/generated/prisma/`. Folder này gitignored — KHÔNG có sẵn trong git, phải generate.

### 2.3. Tạo & seed database SQLite

```bash
npm run db:reset
```

Lệnh này:
- Tạo file `dev.db` (SQLite) ở thư mục gốc
- Apply migrations
- Chạy seed (`prisma/seed.ts`) → nạp dữ liệu mẫu compass247.vn với **ngày & số hoá đơn cố định** (deterministic — ai chạy cũng ra DB giống nhau)

> File `dev.db` đã gitignored — không commit. Mỗi máy có 1 file riêng.

### 2.4. Verify app chạy được

```bash
npm run dev
```

Mở browser → http://localhost:3000 — phải thấy dashboard CompassOps tiếng Việt với 9 vendor (Nhân Hòa, AWS, Twilio…) và một số dịch vụ mẫu.

Nếu OK → `Ctrl+C` dừng dev server. App đã hoạt động độc lập.

---

## 3. Đăng ký Microsoft Azure AD app

Skill cần 1 app trong Azure AD / Entra ID để xin quyền truy cập OneDrive qua Microsoft Graph API.

### 3.1. Vào Azure Portal

Mở https://entra.microsoft.com (Microsoft Entra admin center — interface mới).

→ Login với tài khoản M365 admin của tenant bạn.

### 3.2. Đăng ký app mới

1. Sidebar trái → **Identity** → **Applications** → **App registrations**.
2. Click nút **+ New registration** ở thanh trên.

Trang **Register an application**:

| Trường | Giá trị |
|---|---|
| **Name** | `CompassOps Invoice Importer` (hoặc tên bất kỳ bạn thích) |
| **Supported account types** | **Accounts in this organizational directory only** (single tenant) |
| **Redirect URI** | **Để TRỐNG** — device code flow không cần redirect |

→ Click **Register**.

### 3.3. Ghi lại 2 UUID quan trọng

Sau khi tạo, bạn đang ở trang **Overview** của app. Ghi lại:

| Trường trên Overview | Sẽ dùng làm |
|---|---|
| **Application (client) ID** | `MS_GRAPH_CLIENT_ID` |
| **Directory (tenant) ID** | `MS_GRAPH_TENANT_ID` |

Cả 2 đều là UUID dạng `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`.

> Lưu vào notepad tạm — bước 4 cần.

### 3.4. Bật public client flows (cho device code)

1. Sidebar app trái → **Authentication**.
2. Cuộn xuống section **Advanced settings**.
3. **Allow public client flows** → switch sang **Yes**.
4. Click **Save** ở thanh trên.

> **Vì sao?** Device code flow là "public client" (không có client secret). Mặc định Azure tắt vì lo public client kém an toàn hơn server-with-secret. Bật cho phép.

### 3.5. Cấp permissions

1. Sidebar app trái → **API permissions**.
2. Click **+ Add a permission**.
3. Chọn **Microsoft Graph**.
4. Chọn **Delegated permissions** (KHÔNG phải Application permissions).
5. Trong ô search, gõ + tick từng quyền:
   - ☑ `Files.Read.All` — đọc tất cả file trong OneDrive của user
   - ☑ `Files.ReadWrite` — tạo share link
   - ☑ `offline_access` — refresh token (auto-refresh)
6. Click **Add permissions**.

### 3.6. Grant admin consent

Quay lại trang **API permissions**, bạn thấy 3 quyền vừa thêm, **cột Status** là `Not granted` (màu vàng).

Click nút **Grant admin consent for <tên tổ chức>** ở thanh trên → confirm.

→ Status 3 dòng phải chuyển sang **Granted for <tổ chức>** (màu xanh ✓).

> Nếu nút này disabled / không bấm được → bạn không phải admin tenant. Forward steps 3.1–3.6 cho IT/admin.

✅ Phần Azure xong.

---

## 4. Chạy wizard `npm run skill:setup`

```bash
npm run skill:setup
```

Wizard sẽ guide bạn qua 3 bước:

### 4.1. Bước 1/3 — Credentials

Nếu `.env.local` chưa có `MS_GRAPH_*`, wizard sẽ hỏi:

```
MS_GRAPH_CLIENT_ID (UUID): _
MS_GRAPH_TENANT_ID (UUID): _
```

Paste 2 UUID từ bước 3.3. Wizard validate format UUID, sai → hỏi lại.

→ Tự ghi vào `.env.local`:
```env
MS_GRAPH_CLIENT_ID=8308288a-ce14-4eef-a668-5683ce95e2cc
MS_GRAPH_TENANT_ID=4f772492-0816-4ce6-a940-8ed828c0667d
```

> `.env.local` đã gitignored — KHÔNG commit.

### 4.2. Bước 2/3 — Device code login

```
┌──────────────────────────────────────────────
│  📱 Microsoft Login — Device Code Flow
│
│  1. Mở: https://login.microsoft.com/device
│  2. Nhập mã: H3FPE7UA2
│  3. Login với tài khoản M365 + Grant permissions
│
│  Đang chờ… (timeout sau 15 phút)
└──────────────────────────────────────────────
```

Thực hiện:
1. Mở URL `https://login.microsoft.com/device` trên bất kỳ browser nào (kể cả máy khác).
2. Nhập mã (vd `H3FPE7UA2`).
3. Login với tài khoản M365 của bạn.
4. Màn hình hiện app `CompassOps Invoice Importer` + 3 quyền → click **Continue/Accept**.
5. Quay lại terminal — wizard tự nhận token, in `✅ Login thành công!`.

Token lưu vào `.ms-auth.json` (gitignored). Tự refresh sau khi gần hết hạn (~1 giờ access, 90 ngày refresh).

### 4.3. Bước 3/3 — Tạo folder OneDrive

```
Tạo subfolder cho 9 vendor:
  ✓ Tạo: Amazon Web Services
  ✓ Tạo: Cloudflare
  ✓ Tạo: GitHub
  ✓ Tạo: Microsoft
  ✓ Tạo: Nhân Hòa
  ✓ Tạo: OpenAI
  ✓ Tạo: Plivo
  ✓ Tạo: Twilio
  ✓ Tạo: Vercel

✅ Xong: 9 folder mới, 0 đã tồn tại.
```

Wizard tạo trên OneDrive của bạn:
```
<Drive root>/
└── CompassOps-Invoices/
    ├── Amazon Web Services/
    ├── Cloudflare/
    ├── GitHub/
    ├── Microsoft/
    ├── Nhân Hòa/
    ├── OpenAI/
    ├── Plivo/
    ├── Twilio/
    └── Vercel/
```

(Tên folder = `Vendor.name` chính xác trong DB. Sau này thêm Vendor mới qua UI → chạy lại `npm run skill:folders`.)

### 4.4. Summary

Wizard in tóm tắt + hướng dẫn:

```
✅ Setup hoàn tất

Skill add-invoice đã sẵn sàng. Cách dùng:
  1. Upload hoá đơn lên OneDrive:
     <OneDrive>/CompassOps-Invoices/<Vendor>/<file>.pdf
  2. Trong Claude Code, nói: "Import hoá đơn mới"
```

✅ Setup xong. Tổng thời gian từ đầu: ~20 phút.

---

## 5. Test skill end-to-end

Trước khi đi vào production, test 1 vòng để chắc chắn mọi mắt xích hoạt động.

### 5.1. Verify token Microsoft

```bash
npm run skill:status
```

Output mong đợi:
```
✅ Đã đăng nhập:
   Tài khoản:  COMPASS <admin@compass247.vn>
   Tenant ID:  4f772492-...
   Client ID:  8308288a-...
   Access token còn: 60 phút

🔬 Test Graph API /me:
   displayName:        COMPASS
   userPrincipalName:  admin@compass247.vn

✅ Token hoạt động bình thường.
```

Nếu lỗi → xem section 6.

### 5.2. Upload 1 file hoá đơn lên OneDrive

Trên web hoặc OneDrive client:
1. Vào `CompassOps-Invoices/Nhân Hòa/` (hoặc folder vendor bất kỳ).
2. Upload 1 file PDF/ảnh hoá đơn (kích cỡ < 4 MB).

Nếu chưa có file thật: dùng bất kỳ PDF nào để smoke-test (sẽ không match service nhưng wizard verify được pipeline).

### 5.3. Scan OneDrive

```bash
npm run skill:scan
```

Output:
```json
{
  "root": "CompassOps-Invoices",
  "account": "admin@compass247.vn",
  "files": [
    {
      "oneDriveItemId": "01ABC...",
      "vendorFolder": "Nhân Hòa",
      "vendorId": "cmp...",
      "fileName": "invoice.pdf",
      "localCachePath": "scripts\\_cache\\Nhân Hòa\\invoice.pdf",
      "sha256": "...",
      "status": "pending"
    }
  ],
  "warnings": []
}
```

- File pending → skill chưa import.
- `vendorId` không null → vendor folder khớp DB.

Nếu thấy file → ✅ pipeline scan hoạt động.

### 5.4. Test skill qua Claude Code

Mở Claude Code session trong project, gõ:

> Import hoá đơn mới

Claude sẽ:
1. Chạy `npm run skill:scan` thấy file pending.
2. Đọc file PDF/ảnh → trích info.
3. Match service trong vendor folder.
4. **Hỏi bạn confirm** số HĐ, ngày, tiền, service match.
5. Sau khi bạn xác nhận → ghi Invoice + Payment + mark renewed.

Sau khi xong, mở http://localhost:3000 → vào dịch vụ tương ứng → tab Hoá đơn → thấy hoá đơn mới với link OneDrive.

✅ End-to-end pass.

---

## 6. Troubleshooting

### 6.1. Lỗi `npm install`

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| `Unsupported engine` cần node >=22 | Node version cũ | Update Node 22+ |
| `EACCES` permission | npm global folder không có quyền | Dùng `nvm` thay vì system node |
| Build native `better-sqlite3` fail | Thiếu `python3` + `gcc` | macOS: `xcode-select --install`. Win: cài `windows-build-tools`. Linux: `sudo apt install build-essential python3` |

### 6.2. Lỗi `npm run db:reset`

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| `EBUSY: resource busy or locked` | DB đang mở bởi dev server | `Ctrl+C` dừng `npm run dev` trước |
| Migration error | Schema có conflict | Xoá `dev.db`, chạy lại |

### 6.3. Lỗi Azure AD setup

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| Không tìm thấy menu **App registrations** | Account không có quyền | Phải dùng admin tenant |
| **Allow public client flows** disabled | Tenant policy cấm | Liên hệ IT bỏ policy này, hoặc dùng different auth flow |
| Nút **Grant admin consent** disabled | Bạn không phải admin | Forward checklist cho admin |

### 6.4. Lỗi `npm run skill:setup`

#### Bước 1 — Env

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| Wizard hỏi UUID lặp lại | UUID format sai | Paste đúng `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx` |

#### Bước 2 — Login

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| `AADSTS7000218: client_assertion or client_secret missing` | "Allow public client flows" chưa bật | Section 3.4 |
| `AADSTS65001: not consented` | Permission chưa grant admin consent | Section 3.6 |
| `AADSTS50194: not multi-tenant` | Login khác tenant đã đăng ký | Login đúng account thuộc tenant đã đăng ký app |
| `Quá thời gian chờ (15 phút)` | Bạn login chậm | Chạy lại wizard, login nhanh hơn |
| Mã hết hạn | Quá lâu giữa scan và paste | Chạy lại |

#### Bước 3 — Folders

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| `Insufficient privileges` khi tạo folder | Permission `Files.ReadWrite` chưa grant | Section 3.5–3.6 |
| `Folder không tồn tại` | OneDrive chưa được provision | Mở https://onedrive.live.com 1 lần để Microsoft init drive |

### 6.5. Lỗi khi dùng skill

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| `Folder X không khớp Vendor` | Tên folder sai chính tả | Đổi tên folder OneDrive cho khớp `Vendor.name` |
| `File này đã import` | File trùng sha256 đã có trong DB | Đây là **tính năng** (chống trùng), không phải lỗi |
| Skill không tự kích hoạt | Câu nói chưa rõ | Thử *"Quét OneDrive xem có hoá đơn mới"* hoặc *"Import invoice mới"* |
| Token expired sau 90 ngày | Refresh token quá hạn | `npm run skill:login` để login lại |

### 6.6. Re-setup từ đầu (nuclear option)

Nếu lỡ làm rối, reset tất cả về state ban đầu:

```bash
# Xoá local state
rm -f .ms-auth.json
rm -f .env.local                # cẩn thận: chứa MS_GRAPH_* UUID, nếu muốn giữ thì comment các dòng MS_GRAPH_*
rm -rf scripts/_cache

# Xoá folder OneDrive nếu cần test fresh
# Mở https://onedrive.live.com → xoá CompassOps-Invoices/

# Reset DB
npm run db:reset

# Setup lại
npm run skill:setup
```

App Azure AD KHÔNG cần xoá — tái dùng được. Trừ khi bạn muốn đổi tên/quyền thì sửa qua Azure portal.

---

## 7. Tóm tắt — checklist sau setup xong

- [ ] `node --version` ≥ 22
- [ ] `git status` trong repo CompassOps clean
- [ ] `npm install` không lỗi
- [ ] `npm run db:reset` chạy thành công, có file `dev.db`
- [ ] `npm run dev` mở được http://localhost:3000
- [ ] Azure AD app đã đăng ký + grant admin consent
- [ ] `.env.local` có `MS_GRAPH_CLIENT_ID` + `MS_GRAPH_TENANT_ID`
- [ ] `.ms-auth.json` tồn tại (gitignored)
- [ ] `npm run skill:status` báo ✅ token OK
- [ ] OneDrive có folder `CompassOps-Invoices/<Vendor>/` cho mỗi Vendor
- [ ] `npm run skill:scan` chạy không lỗi
- [ ] Claude Code nhận diện được skill (gõ "import hoá đơn" → kích hoạt)

Đạt tất cả 11 mục → skill ready for production. 🎉

---

## 8. Tài liệu liên quan

- 📄 [`docs/skill-add-invoice-usage.md`](./skill-add-invoice-usage.md) — **Cách dùng** skill hằng ngày (sau khi setup xong)
- 📄 [`docs/onedrive-setup.md`](./onedrive-setup.md) — Quick checklist Azure AD (cho người đã quen, không cần đọc lại setup doc)
- 📄 [`.claude/skills/add-invoice/SKILL.md`](../.claude/skills/add-invoice/SKILL.md) — "Sách hướng dẫn" cho Claude (kỹ thuật, không cần đọc nếu chỉ dùng)
- 📄 [`AGENTS.md`](../AGENTS.md) — Kiến trúc tổng quan dự án CompassOps
