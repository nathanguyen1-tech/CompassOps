# 📋 PROMPT CHO CLAUDE CODE: Xây Dựng CompassOps

> **Cách dùng**: Copy toàn bộ nội dung dưới đây vào Claude Code (hoặc bất kỳ AI coding agent nào). Có thể chia thành nhiều phase nếu muốn — Phase 1 (MVP) trước, Phase 2 sau.

---

## 🎯 PROJECT BRIEF

**Tên project**: CompassOps — Service & Subscription Management Platform

**Mục tiêu**: Xây dựng một ứng dụng web self-hosted để quản lý toàn bộ dịch vụ trả phí (domain, hosting, SSL, SaaS, API, cloud infrastructure...) với khả năng tracking chu kỳ thanh toán, cảnh báo gia hạn, và phân tích chi phí.

**Người dùng**: Cá nhân/team kỹ thuật quản lý nhiều dịch vụ trả phí từ nhiều nhà cung cấp khác nhau (Nhân Hòa, AWS, Railway, OpenAI, GitHub, Twilio, Plivo, các SaaS tools...).

**Vấn đề đang giải quyết**:
1. Hiện đang quản lý phân tán qua Excel — khó tracking, không có cảnh báo tự động
2. Có nhiều dịch vụ với chu kỳ khác nhau (monthly, yearly, one-time) → dễ quên gia hạn
3. Cần view tổng chi phí theo tháng/năm để dự trù ngân sách
4. Cần hỗ trợ nhiều đơn vị tiền tệ (VND, USD)

---

## 🛠️ TECH STACK (Bắt buộc)

- **Frontend**: Next.js 14+ (App Router) + TypeScript
- **UI**: Tailwind CSS + shadcn/ui components
- **Database**: SQLite (qua Prisma ORM) — để self-host dễ dàng, không cần cài thêm DB
- **State**: React Server Components + Server Actions (không cần Redux/Zustand)
- **Charts**: Recharts cho biểu đồ
- **Date handling**: date-fns
- **Forms**: react-hook-form + zod validation
- **Notification (Phase 2)**: Resend hoặc nodemailer cho email; webhook cho Slack/Discord

**Lý do chọn**: Self-contained, deploy được trên 1 server nhỏ (VPS $5/tháng), không cần database server riêng, dễ backup (chỉ 1 file SQLite).

---

## 📊 DATA MODEL (Prisma Schema)

```prisma
// Vendor: Nhà cung cấp dịch vụ
model Vendor {
  id          String    @id @default(cuid())
  name        String    // "Nhân Hòa", "AWS", "OpenAI"...
  website     String?
  contactInfo String?   // email support, hotline
  logoUrl     String?
  notes       String?
  services    Service[]
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

// Category: Phân loại dịch vụ
model Category {
  id       String    @id @default(cuid())
  name     String    @unique // "Domain", "Hosting", "SSL", "AI API", "Cloud", "SaaS"
  icon     String?   // emoji hoặc icon name
  color    String?   // hex color cho UI
  services Service[]
}

// Service: Mỗi dịch vụ đang dùng
model Service {
  id             String       @id @default(cuid())
  name           String       // "compass247.vn domain", "AWS EC2 production"
  description    String?
  vendorId       String
  vendor         Vendor       @relation(fields: [vendorId], references: [id])
  categoryId     String
  category       Category     @relation(fields: [categoryId], references: [id])

  // Billing
  cost           Decimal      // amount per billing cycle
  currency       String       @default("VND") // VND, USD, EUR
  billingCycle   BillingCycle // MONTHLY, QUARTERLY, YEARLY, ONE_TIME, CUSTOM
  customDays     Int?         // chỉ dùng khi billingCycle = CUSTOM

  // Dates
  startDate      DateTime     // ngày bắt đầu sử dụng
  lastRenewalDate DateTime?   // lần gia hạn gần nhất
  nextRenewalDate DateTime    // ngày gia hạn tiếp theo (auto-calculated)

  // Status
  status         ServiceStatus @default(ACTIVE) // ACTIVE, PAUSED, CANCELLED, EXPIRED
  autoRenew      Boolean       @default(true)

  // Meta
  accountUrl     String?       // link đến trang quản lý tài khoản
  accountEmail   String?       // email login (không lưu password!)
  notes          String?
  tags           String?       // comma-separated: "production,critical,compliance"

  // Relations
  payments       Payment[]
  reminders      Reminder[]

  createdAt      DateTime     @default(now())
  updatedAt      DateTime     @updatedAt

  @@index([nextRenewalDate])
  @@index([status])
}

// Payment: Lịch sử thanh toán
model Payment {
  id          String   @id @default(cuid())
  serviceId   String
  service     Service  @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  amount      Decimal
  currency    String
  paidAt      DateTime
  paymentMethod String? // "Credit Card", "Bank Transfer", "PayPal"
  transactionId String? // mã giao dịch của nhà cung cấp
  invoiceUrl   String?  // link/path đến hóa đơn
  notes        String?
  createdAt    DateTime @default(now())
}

// Reminder: Cảnh báo gia hạn
model Reminder {
  id          String       @id @default(cuid())
  serviceId   String
  service     Service      @relation(fields: [serviceId], references: [id], onDelete: Cascade)
  daysBefore  Int          // báo trước N ngày
  channel     ReminderChannel // EMAIL, WEBHOOK, IN_APP
  destination String?      // email address hoặc webhook URL
  enabled     Boolean      @default(true)
  lastSentAt  DateTime?
}

// Exchange rate cache cho multi-currency
model ExchangeRate {
  id       String   @id @default(cuid())
  fromCurrency String
  toCurrency   String
  rate         Decimal
  fetchedAt    DateTime @default(now())

  @@unique([fromCurrency, toCurrency])
}

enum BillingCycle {
  MONTHLY
  QUARTERLY
  YEARLY
  ONE_TIME
  CUSTOM
}

enum ServiceStatus {
  ACTIVE
  PAUSED
  CANCELLED
  EXPIRED
}

enum ReminderChannel {
  EMAIL
  WEBHOOK
  IN_APP
}
```

---

## 🎨 UI/UX REQUIREMENTS

### Layout chung
- Sidebar trái: navigation (Dashboard, Services, Vendors, Categories, Payments, Settings)
- Top bar: search, quick-add button, user menu
- Main content area
- Hỗ trợ dark mode

### Pages cần có (MVP)

#### 1. **Dashboard** (`/`)
- 4 stat cards trên cùng:
  - Tổng số dịch vụ active
  - Tổng chi phí năm hiện tại (quy đổi VND)
  - Số dịch vụ sắp hết hạn 30 ngày
  - Số dịch vụ đã quá hạn
- **Upcoming Renewals**: bảng 10 dịch vụ gia hạn gần nhất, với:
  - Tên dịch vụ
  - Vendor
  - Ngày gia hạn
  - Số ngày còn lại (badge màu: xanh > 90, vàng 30-90, cam 1-30, đỏ < 0)
  - Chi phí
  - Action: "Mark as Renewed" để confirm đã thanh toán
- **Chart 1**: Bar chart chi phí theo tháng (12 tháng tới)
- **Chart 2**: Pie chart chi phí theo Category
- **Alert banner**: Hiện đỏ phía trên nếu có dịch vụ đã quá hạn

#### 2. **Services** (`/services`)
- Bảng list với cột: Name, Vendor, Category, Cost, Next Renewal, Status, Actions
- Filters: Vendor, Category, Status, Currency
- Search bar
- Bulk actions: bulk delete, bulk pause, bulk export
- Mỗi row click → mở detail panel hoặc đi đến `/services/[id]`
- Quick-add button mở modal form
- Hỗ trợ kéo-thả CSV để import hàng loạt

#### 3. **Service Detail** (`/services/[id]`)
- Thông tin tổng quan
- Tab "Payments": lịch sử thanh toán + form add payment
- Tab "Reminders": cấu hình nhắc nhở
- Tab "Notes": markdown editor cho ghi chú dài
- Action buttons: Edit, Pause, Cancel, Delete

#### 4. **Vendors** (`/vendors`) & **Categories** (`/categories`)
- CRUD đơn giản, có thể xem số dịch vụ thuộc mỗi vendor/category
- Click vào vendor → list tất cả services của vendor đó

#### 5. **Payments History** (`/payments`)
- Bảng toàn bộ lịch sử thanh toán
- Filter theo khoảng thời gian, vendor, service
- Export CSV/Excel
- Charts: tổng chi tiêu theo tháng

#### 6. **Settings** (`/settings`)
- Default currency
- Email cho reminder notifications
- Webhook URLs (Slack/Discord)
- Import/Export toàn bộ data (JSON)
- Backup SQLite file

### Design principles
- Clean, minimal, inspired bởi Linear hoặc Notion
- Sử dụng shadcn/ui components: Card, Table, Dialog, Form, Badge, Button
- Mobile responsive (nhưng ưu tiên desktop)
- Vietnamese + English bilingual support qua i18n (next-intl)

---

## ⚙️ CORE BUSINESS LOGIC

### Auto-calculate next renewal
Khi tạo/edit Service, hàm `calculateNextRenewal(startDate, billingCycle, customDays, lastRenewalDate?)`:
- Nếu có `lastRenewalDate`: next = lastRenewal + 1 cycle
- Nếu không: tìm cycle gần nhất sau hôm nay tính từ startDate
- ONE_TIME: next = startDate (không tự cộng)

### "Mark as Renewed" action
Khi user click button này:
1. Tạo Payment record mới với `paidAt = now()`
2. Update Service: `lastRenewalDate = now()`, `nextRenewalDate = now() + 1 cycle`
3. Toast notification thành công

### Reminder cron job
- API route `/api/cron/check-reminders` chạy mỗi 6 tiếng (Vercel Cron hoặc node-cron)
- Query tất cả services có nextRenewalDate trong khoảng [today, today + maxDaysBefore]
- Với mỗi reminder enabled, check xem đã gửi trong cycle này chưa → nếu chưa, gửi qua channel tương ứng

### Multi-currency
- Khi hiển thị tổng chi phí, quy đổi tất cả về `defaultCurrency` (lấy từ Settings)
- Cache exchange rate qua API miễn phí (exchangerate-api.com hoặc frankfurter.app)
- Update rate mỗi 24h

---

## ✅ ACCEPTANCE CRITERIA (MVP)

Phase 1 (MVP) coi như xong khi:

1. ✅ Có thể CRUD Service, Vendor, Category đầy đủ
2. ✅ Dashboard hiển thị đúng stat cards và upcoming renewals
3. ✅ Bảng services có search + filter + sort hoạt động
4. ✅ "Mark as Renewed" tự động tạo payment + update next renewal date
5. ✅ Import CSV với template chuẩn (tải template từ trong app)
6. ✅ Export toàn bộ data ra JSON
7. ✅ Multi-currency hoạt động (ít nhất VND + USD)
8. ✅ Responsive trên màn hình 1280px+
9. ✅ Có README với hướng dẫn cài đặt + deploy
10. ✅ Docker Compose file để deploy 1-command

---

## 🚀 PHASE 2 (After MVP)

- 📧 Email/Slack notifications
- 📱 Mobile-optimized PWA
- 🔐 Multi-user với role-based access (admin/viewer)
- 🤖 AI assistant: chat để hỏi "tháng tới phải trả những gì", "vendor nào đắt nhất"...
- 📎 Upload invoice PDF + OCR auto-fill payment info
- 🔗 Tích hợp API trực tiếp với một số vendor (AWS Cost Explorer, Stripe...)
- 📊 Budget tracking + alerts khi vượt ngân sách
- 🌐 Browser extension để bookmark trang quản lý của vendor

---

## 📁 PROJECT STRUCTURE (Gợi ý)

```
compassops/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts              // sample data
├── src/
│   ├── app/
│   │   ├── (dashboard)/
│   │   │   ├── page.tsx     // Dashboard
│   │   │   ├── services/
│   │   │   ├── vendors/
│   │   │   ├── categories/
│   │   │   ├── payments/
│   │   │   └── settings/
│   │   ├── api/
│   │   │   └── cron/
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/              // shadcn components
│   │   ├── services/
│   │   ├── dashboard/
│   │   └── shared/
│   ├── lib/
│   │   ├── db.ts            // prisma client
│   │   ├── currency.ts      // exchange rate logic
│   │   ├── renewal.ts       // next renewal calculator
│   │   └── notifications.ts
│   ├── actions/             // server actions
│   └── types/
├── public/
├── docker-compose.yml
├── Dockerfile
├── .env.example
└── README.md
```

---

## 🎬 BẮT ĐẦU

Yêu cầu Claude Code thực hiện theo các bước:

1. **Bước 1**: Setup project structure với Next.js + Prisma + Tailwind + shadcn/ui
2. **Bước 2**: Implement Prisma schema và seed data mẫu (dùng đúng các dịch vụ Nhân Hòa của compass247.vn làm seed)
3. **Bước 3**: Build Service CRUD (form + list + detail page)
4. **Bước 4**: Build Vendor + Category CRUD
5. **Bước 5**: Build Dashboard với stat cards và upcoming renewals
6. **Bước 6**: Build Payments tracking
7. **Bước 7**: Implement multi-currency với exchange rate caching
8. **Bước 8**: Build Settings page + Import/Export
9. **Bước 9**: Viết README + Dockerfile + docker-compose
10. **Bước 10**: Tạo CSV import template với 5 dịch vụ mẫu của compass247.vn

Sau mỗi bước, commit code với message rõ ràng và mô tả những gì đã làm.

---

## 💡 CONSTRAINTS & NOTES

- **KHÔNG lưu password** của các tài khoản dịch vụ — chỉ lưu email login để tham chiếu
- **KHÔNG tự động thanh toán** — chỉ tracking, mọi giao dịch user tự làm bên vendor
- Mọi formatting tiền tệ phải có dấu phân cách đúng locale: `1,234,567 đ` cho VND, `$1,234.56` cho USD
- Ngày tháng format theo `dd/MM/yyyy` (Vietnamese standard)
- Code comments có thể bằng tiếng Việt, nhưng tên biến/hàm/component bằng tiếng Anh
- Bảo đảm có error handling và loading states ở mọi async operations
- Sử dụng Server Actions thay vì API routes cho CRUD operations

---

**END OF PROMPT**
