# OneDrive (Microsoft Graph) — Quick Setup Checklist

> 📘 **Mới setup lần đầu?** Đọc [`docs/skill-add-invoice-setup.md`](./skill-add-invoice-setup.md) — tài liệu đầy đủ từ A đến Z (prerequisites + clone + Azure + wizard + test).
>
> Doc này là **quick checklist** chỉ phần Azure AD app — dành cho người đã quen / setup lại app mới.

Skill `add-invoice` dùng **Microsoft Graph API** để đọc hoá đơn từ OneDrive for Business và tự tạo share link. Tài liệu này hướng dẫn setup 1 lần.

## 1. Đăng ký App trong Azure AD / Entra ID

1. Vào https://entra.microsoft.com → **Identity** → **Applications** → **App registrations** → **New registration**.
2. Điền:
   - **Name**: `CompassOps Invoice Importer`
   - **Supported account types**: *Accounts in this organizational directory only (single tenant)*
   - **Redirect URI**: để **trống** (dùng device code flow, không cần redirect)
3. Click **Register**.
4. Trang **Overview** sau khi tạo → ghi lại 2 giá trị:
   - **Application (client) ID** → đây là `MS_GRAPH_CLIENT_ID`
   - **Directory (tenant) ID** → đây là `MS_GRAPH_TENANT_ID`

## 2. Bật public client flows (cho device code)

1. Sang tab **Authentication** (sidebar).
2. Cuộn xuống **Advanced settings** → **Allow public client flows** = **Yes**.
3. **Save**.

> Vì sao? Device code flow là "public client" (CLI tool, không có client secret). Mặc định Azure tắt.

## 3. Cấp permissions

1. Sang tab **API permissions** → **Add a permission** → **Microsoft Graph** → **Delegated permissions**.
2. Tick các quyền sau:
   - `Files.Read.All` — đọc file trong OneDrive của user
   - `Files.ReadWrite` — tạo share link
   - `offline_access` — refresh token (auto-refresh sau khi access token hết hạn ~1h)
3. Click **Add permissions**.
4. **Quan trọng**: click **Grant admin consent for `<tên tổ chức>`** (chỉ admin tenant làm được).
5. Cột **Status** của 3 quyền phải xanh ✅ "Granted for `<tên tổ chức>`".

## 4. Điền vào `.env.local`

Tạo (hoặc sửa) file `.env.local` ở gốc repo (đã gitignored):

```bash
MS_GRAPH_CLIENT_ID="<paste Application ID ở bước 1>"
MS_GRAPH_TENANT_ID="<paste Directory ID ở bước 1>"

# Optional — folder gốc trong OneDrive. Mặc định "CompassOps-Invoices".
# Path tương đối với Drive root của user.
# MS_GRAPH_ONEDRIVE_ROOT="CompassOps-Invoices"
```

## 5. Login lần đầu

```bash
npx tsx scripts/ms-auth-login.ts
```

Script sẽ in:

```
Hãy mở https://microsoft.com/devicelogin và nhập mã: ABCD-1234
Đang chờ bạn xác thực…
```

- Mở URL trên browser (bất kỳ máy nào — desktop/mobile).
- Nhập mã, login với tài khoản M365 của bạn.
- Cấp quyền cho app (sẽ thấy 3 permission đã liệt kê).
- Quay lại terminal — script lưu token vào `.ms-auth.json` (gitignored) và thoát.

## 6. Cấu trúc folder trên OneDrive

Tạo trên OneDrive (qua web hoặc File Explorer):

```
<OneDrive root>/CompassOps-Invoices/
  Nhân Hòa/             ← tên CHÍNH XÁC giống Vendor.name trong DB
  AWS/
  Twilio/
  …
```

Mỗi lần có hoá đơn mới, drop vào subfolder vendor tương ứng. Skill sẽ tự tìm.

## Kiểm tra trạng thái

```bash
npx tsx scripts/ms-auth-status.ts
```

In ra: username đang login, expiry, scopes. Token tự refresh khi gần hết hạn — bạn không phải làm gì.

## Troubleshooting

| Lỗi | Nguyên nhân | Khắc phục |
|---|---|---|
| `AADSTS7000218: The request body must contain... client_assertion or client_secret` | "Allow public client flows" chưa bật | Bước 2 |
| `AADSTS65001: The user or administrator has not consented` | Permission chưa grant admin consent | Bước 3.4 |
| `AADSTS50194: Application is not configured as a multi-tenant` | Login bằng account khác tenant | Login đúng tài khoản của tenant đã đăng ký |
| `Insufficient privileges` khi tạo share link | Thiếu `Files.ReadWrite` | Bước 3.2 — thêm permission + re-consent |
| `.ms-auth.json` mất / corrupt | Xoá file, chạy lại `ms-auth-login.ts` |
