<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# CompassOps — agent guide

Self-hosted web app for tracking paid services (domains, hosting, SaaS, APIs…): billing cycles, renewal alerts, cost analytics. Single SQLite file. Vietnamese UI. See `CompassOps_ClaudeCode_Prompt.md` for the original product brief.

## Stack (versions matter — newer than typical training data)

- **Next.js 16** (App Router, Turbopack, Server Actions stable). `params`/`searchParams` in pages are **Promises** — `await` them. `cookies()`/`headers()` are async.
- **React 19**, **Tailwind CSS v4** (CSS-based config in `src/app/globals.css` via `@theme` / `@import "tailwindcss"` — there is no `tailwind.config.js`).
- **shadcn/ui** built on **Base UI** (`@base-ui/react`), *not* Radix. Composition uses the **`render` prop**, not `asChild` (e.g. `<DialogTrigger render={<Button />}>`). Form selects use a plain `<NativeSelect>` (`src/components/ui/native-select.tsx`) — the Base UI Select is avoided in forms.
- **Prisma 7**: generator is `prisma-client` → output `src/generated/prisma` (TypeScript, gitignored). Import client from `@/generated/prisma/client`. Datasource `url` lives in **`prisma.config.ts`**, not in `schema.prisma`. The runtime client **requires a driver adapter** — `src/lib/db.ts` uses `@prisma/adapter-better-sqlite3`. Seed command is configured in `prisma.config.ts` (`migrations.seed`).
- Recharts, date-fns, react-hook-form + zod (v4), sonner, next-themes, papaparse.

## Commands

```bash
npm run dev            # dev server
npm run build          # prisma generate + next build
npm run lint
npm run db:migrate     # prisma migrate dev
npm run db:seed        # nạp dữ liệu mẫu compass247.vn
npm run db:studio
npm run db:reset       # drop + migrate + seed
```

No test suite yet — if you add one, document how to run a single test here.

### Khởi tạo lần đầu (clone repo)

`dev.db` **không** được commit (xem `.gitignore`). Sau khi clone, tạo & nạp DB từ seed:

```bash
npm install            # postinstall đã chạy prisma generate
npm run db:reset       # tạo DB, áp migration, nạp dữ liệu mẫu
npm run dev
```

`prisma/seed.ts` dùng **ngày cố định + số hoá đơn cố định** nên `db:reset` cho ra **database giống hệt nhau trên mọi máy** (trừ id cuid sinh ngẫu nhiên — không ảnh hưởng). Đó là "nguồn sự thật" của dữ liệu mẫu: muốn đổi dữ liệu chia sẻ thì sửa `seed.ts` rồi `db:reset`, đừng commit `dev.db`.

## Architecture

- **Routes** — `src/app/(app)/` is the shell route group: `layout.tsx` (server) fetches vendors+categories for the topbar; renders `Sidebar` + `Topbar` (both `'use client'`). Pages: `/` (dashboard), `/services`, `/services/[id]`, `/vendors`, `/categories`, `/payments`, `/settings`. DB-reading pages without dynamic params export `dynamic = "force-dynamic"` (so they aren't statically prerendered against the build-time DB). API routes: `GET /api/export` (JSON download), `GET|POST /api/cron/check-reminders` (token-guarded).
- **Mutations = Server Actions** in `src/actions/*.ts` (`'use server'`): `services`, `vendors`, `categories`, `payments`, `invoices`, `reminders`, `settings`, `data` (CSV/JSON import). They validate with zod (`src/lib/schemas.ts`), return `ActionResult` (`{ok:true}|{ok:false,error}` from `src/lib/action-result.ts`), and call `revalidatePath("/", "layout")`. Client components await them and `router.refresh()` + `toast`.
- **`src/lib/`** — `db.ts` (prisma singleton + adapter), `renewal.ts` (**`calculateNextRenewal`** + `addCycle` + `cycleMonths` — the core date logic), `currency.ts` (USD-pivot rate cache in `ExchangeRate`, refreshed 24h from open.er-api.com, `convertWith`/`convert`), `format.ts` (`formatMoney`/`formatDate dd/MM/yyyy`), `settings.ts` (key/value `Setting` model), `labels.ts` (Vietnamese enum labels + badge classes + chart colors), `dashboard.ts` (`getDashboardData` — all dashboard computation server-side), `notify.ts` (Resend email / webhook POST), `export-data.ts`, `schemas.ts`.
- **Forms** use react-hook-form + `zodResolver`; because the zod schemas use `.coerce`/`.transform` (idempotent — re-parsing the parsed output is safe), the resolver type is cast (`as unknown as Resolver<FormValues>`). Dates are `<input type="date">` (yyyy-MM-dd strings) coerced to `Date` by the schema.

## Data model (`prisma/schema.prisma`)

`Vendor 1—N Service`, `Category 1—N Service` (Category.name unique), `Service 1—N Payment`, `1—N Reminder` & `1—N Invoice` (all cascade-delete with the Service). `Invoice 0..1—1 Payment` (`Invoice.paymentId @unique`, `onDelete: SetNull` — xoá Payment thì Invoice giữ lại, chỉ rớt liên kết). `ExchangeRate` (unique `[fromCurrency,toCurrency]`), `Setting` (key/value). Enums `BillingCycle` / `ServiceStatus` / `ReminderChannel`. **Money is `Float`** (not Decimal) — keeps RSC serialization simple; convert at the boundary via `lib/currency`. `Service.nextRenewalDate` is always derived (`calculateNextRenewal`) — never user-entered. **Never store account passwords** — only `accountEmail` for reference. `Service` also has free-text org fields: `projectName` ("Thuộc Project"), `authMethod` ("Hình thức xác thực"), `billingOwner` ("Thuộc Billing").

## Conventions

- UI strings & comments in Vietnamese; identifiers (vars/functions/components) in English.
- Money formatted per-currency locale (`1.234.567 ₫`, `$1,234.56`); dates `dd/MM/yyyy`. Renewal badge colors: `renewalUrgency(daysLeft)` in `lib/labels.ts` (green >90, yellow 30–90, orange 1–30, red ≤0).
- "Đánh dấu đã gia hạn" (`markServiceRenewed`): creates a `Payment(paidAt=now)`, sets `lastRenewalDate=now` and `nextRenewalDate = now + 1 cycle`, reactivates if it was EXPIRED.
- This app only **tracks** — it never makes payments or auto-renews anything externally.

## Deploy

`docker compose up -d --build` — fat single-stage image (`Dockerfile`), `prisma migrate deploy` on startup, SQLite in the `compassops-data` volume at `/data/compassops.db`. `DATABASE_URL` & `CRON_SECRET` come from env (see `docker-compose.yml`, `.env.example`).
