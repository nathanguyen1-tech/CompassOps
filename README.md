# CompassOps

Ứng dụng web **self-hosted** để quản lý mọi dịch vụ trả phí (domain, hosting, SSL, email, SaaS, API, cloud…): theo dõi chu kỳ thanh toán, cảnh báo gia hạn, và phân tích chi phí — gọn trong **một file SQLite**.

> Thay thế việc quản lý phân tán qua Excel: không quên gia hạn, có cái nhìn tổng chi phí theo tháng/năm, hỗ trợ nhiều đơn vị tiền (VND, USD, EUR).

## Tính năng

- **Dashboard**: số dịch vụ đang dùng, chi phí ước tính/năm (quy đổi), số dịch vụ sắp hết hạn (≤30 ngày) & đã quá hạn; banner cảnh báo; bảng *sắp gia hạn* với nút **"Đã gia hạn"**; biểu đồ chi phí 12 tháng tới + biểu đồ theo danh mục.
- **Dịch vụ**: CRUD đầy đủ, tìm kiếm + lọc (nhà cung cấp / danh mục / trạng thái / đơn vị tiền) + sắp xếp, thao tác hàng loạt (xoá / đổi trạng thái), form thêm/sửa nhanh trong modal. Mỗi dịch vụ có thêm các trường tổ chức: **Thuộc Project** (dự án nào), **Hình thức xác thực** (OTP / Email xác nhận / MS Authenticator…), **Thuộc Billing** (billing/chi phí thuộc dự án — công ty con nào).
- **Chi tiết dịch vụ**: tổng quan, tab **Thanh toán** (lịch sử + thêm), tab **Hoá đơn** (lưu trữ hoá đơn từng dịch vụ — số HĐ, ngày phát hành, số tiền, link/file, gắn với lần thanh toán tương ứng), tab **Nhắc nhở** (bật/tắt, thêm/xoá), tab **Ghi chú**.
- **"Đánh dấu đã gia hạn"**: tự tạo bản ghi thanh toán + đẩy ngày gia hạn kế tiếp = +1 chu kỳ.
- **Nhà cung cấp** & **Danh mục**: CRUD, xem số dịch vụ, click để xem dịch vụ liên quan.
- **Thanh toán**: toàn bộ lịch sử, lọc theo khoảng thời gian / nhà cung cấp / dịch vụ, xuất CSV, biểu đồ chi tiêu 12 tháng gần nhất.
- **Đa tiền tệ**: quy đổi về đơn vị mặc định; tỉ giá lấy từ API miễn phí [open.er-api.com](https://open.er-api.com) và cache 24h trong DB.
- **Nhập / Xuất**: xuất toàn bộ dữ liệu ra JSON; khôi phục từ JSON; **nhập dịch vụ hàng loạt từ CSV** (có file mẫu tải từ trong app); nhà cung cấp/danh mục tự tạo khi cần.
- **Nhắc nhở tự động** qua endpoint cron — email (Resend) hoặc webhook (Slack/Discord).
- **Dark mode**, giao diện responsive (tối ưu desktop ≥ 1280px), tiếng Việt.

## Tech stack

Next.js 16 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui (Base UI) · Prisma 7 + SQLite (driver adapter `better-sqlite3`) · Recharts · date-fns · react-hook-form + zod · sonner · next-themes.

## Chạy ở máy local

Yêu cầu: **Node.js ≥ 20** (khuyến nghị 22).

```bash
npm install                 # cài deps (đã tự chạy `prisma generate`)
npm run db:reset            # tạo file SQLite + áp dụng schema + nạp dữ liệu mẫu
npm run dev                 # http://localhost:3000
```

> File `dev.db` **không** nằm trong repo (`.gitignore`). `npm run db:reset` (= `prisma migrate reset`: drop + migrate + seed) dựng lại DB từ `prisma/seed.ts`. Seed dùng **ngày & số hoá đơn cố định** nên ai chạy cũng ra **database giống hệt nhau** (chỉ id cuid là ngẫu nhiên). Muốn đổi dữ liệu mẫu chia sẻ → sửa `prisma/seed.ts` rồi `db:reset` lại, **không commit `dev.db`**. (Lần đầu Prisma sẽ hỏi xác nhận reset — gõ `y`.)

Biến môi trường — tạo `.env` từ `.env.example`:

| Biến             | Mô tả                                                                  |
| ---------------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`   | Đường dẫn file SQLite, vd `file:./dev.db` (tương đối với gốc project). |
| `CRON_SECRET`    | Token bảo vệ `/api/cron/check-reminders`. Để trống → endpoint mở.      |
| `RESEND_API_KEY` | (tuỳ chọn) bật gửi email nhắc nhở qua Resend.                          |
| `EMAIL_FROM`     | (tuỳ chọn) địa chỉ gửi email, vd `CompassOps <noreply@compass247.vn>`. |

### Scripts

| Lệnh                 | Việc                                       |
| -------------------- | ------------------------------------------ |
| `npm run dev`        | Dev server.                                |
| `npm run build`      | `prisma generate` + build production.      |
| `npm run start`      | Chạy bản build production.                  |
| `npm run lint`       | ESLint.                                    |
| `npm run db:migrate` | `prisma migrate dev`.                      |
| `npm run db:deploy`  | `prisma migrate deploy` (production).      |
| `npm run db:seed`    | Nạp dữ liệu mẫu.                           |
| `npm run db:studio`  | Mở Prisma Studio.                          |
| `npm run db:reset`   | Xoá & tạo lại DB rồi seed.                 |

## Triển khai bằng Docker (1 lệnh)

```bash
docker compose up -d --build
```

Mặc định:
- App ở `http://localhost:3000`.
- Dữ liệu (file SQLite) nằm trong volume `compassops-data` tại `/data/compassops.db` — sao lưu = copy file đó.
- Container tự chạy `prisma migrate deploy` lúc khởi động.
- **Đổi `CRON_SECRET`** trong `docker-compose.yml` (hoặc đặt biến môi trường cùng tên trước khi `up`).

Nạp dữ liệu mẫu vào container đang chạy (tuỳ chọn):

```bash
docker compose exec compassops npx prisma db seed
```

## Nhắc nhở gia hạn (cron)

Đặt một cron job gọi endpoint mỗi ~6 giờ:

```
GET /api/cron/check-reminders?token=<CRON_SECRET>
# hoặc header:  Authorization: Bearer <CRON_SECRET>
# thêm &dryRun=1 để xem trước — không gửi & không đánh dấu đã gửi
```

Ví dụ crontab: `0 */6 * * * curl -fsS "https://your-host/api/cron/check-reminders?token=XXX" >/dev/null`. Endpoint duyệt các nhắc nhở đang bật, gửi qua kênh tương ứng (IN_APP / EMAIL / WEBHOOK) cho dịch vụ tới hạn trong cửa sổ `daysBefore`, và đánh dấu đã gửi cho chu kỳ hiện tại.

## Nhập CSV

Tải file mẫu trong app (trang **Dịch vụ** → "Nhập CSV" → "Tải file mẫu", hoặc trực tiếp `/compassops-import-template.csv`). Cột: `name, vendor, category, cost, currency, billingCycle, customDays, startDate, lastRenewalDate, status, autoRenew, accountUrl, accountEmail, tags, notes`. `billingCycle` ∈ `MONTHLY|QUARTERLY|YEARLY|ONE_TIME|CUSTOM`; ngày dạng `YYYY-MM-DD`; `tags` ngăn cách bởi dấu phẩy (đặt trong `"…"`).

## Cấu trúc thư mục

```
prisma/                schema.prisma · migrations/ · seed.ts
prisma.config.ts       cấu hình Prisma 7 (datasource url, seed command)
src/
  app/
    (app)/             layout (sidebar + topbar) + các trang: / (dashboard), services, services/[id], vendors, categories, payments, settings
    api/               export (GET JSON), cron/check-reminders
  actions/             Server Actions: services, vendors, categories, payments, invoices, reminders, settings, data (import/export CSV+JSON)
  components/          ui/ (shadcn) · layout/ · services/ · payments/ · invoices/ · reminders/ · vendors/ · categories/ · settings/ · dashboard/
  lib/                 db (prisma + adapter) · renewal (calculateNextRenewal) · currency (tỉ giá) · format · settings · labels · dashboard · notify · schemas (zod)
  generated/prisma/    Prisma Client (sinh ra — đã gitignore)
public/                file mẫu CSV
```

## Ràng buộc & lưu ý

- **Không lưu mật khẩu** của tài khoản dịch vụ — chỉ lưu email đăng nhập để tham chiếu.
- **Không tự động thanh toán** — app chỉ theo dõi; mọi giao dịch bạn tự thực hiện bên nhà cung cấp.
- Tiền tệ lưu dạng `Float` (đủ cho mục đích theo dõi; tránh rắc rối serialize sang Client Components).
- Định dạng tiền theo locale (`1.234.567 ₫`, `$1,234.56`); ngày `dd/MM/yyyy`.
- i18n đa ngôn ngữ (next-intl), PWA, multi-user, AI assistant, OCR hoá đơn… thuộc Phase 2 (xem `CompassOps_ClaudeCode_Prompt.md`).
