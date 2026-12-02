# Project: Gadget & Tech E-Commerce (TechSpace Thailand)

> Single-vendor Gadget, Tech & Lifestyle E-Commerce web application with Thai UI, THB (`฿`) currency, minimalist modern design, Auth & Roles, Storefront, Checkout & Mock Payment with atomic stock deduction, Admin Portal, Seed Data, and Vitest + Playwright automated testing.

---

## Architecture

- **Tech Stack (Pinned Versions — mandatory to avoid breaking npm `latest` tags):**
  - Framework: `next@15.5.29` (App Router), `react@19.3.1`, `react-dom@19.3.1`, `react-is@19.3.1`
  - Language & Styling: `typescript@5.9.3`, `tailwindcss@3.4.19`, `postcss@8.5.34`, `autoprefixer@10.7.1`, `lucide-react@1.85.0`
  - Database & ORM: `prisma@6.19.3`, `@prisma/client@6.19.3`, SQLite (`provider = "sqlite"` with WAL mode & `busy_timeout = 5000`), `tsx@4.23.15`
  - Auth & Validation: `bcryptjs@3.0.3`, `jose@6.2.19`, `zod@3.25.76`
  - Charts: `recharts@3.11.3`
  - Testing: `vitest@3.2.7`, `@vitejs/plugin-react@^4.3.4`, `@testing-library/react@16.3.3`, `@testing-library/jest-dom@^6.6.3`, `jsdom@^26.0.0`, `@playwright/test@1.65.1` (reuses pre-installed `/opt/ms-playwright/chromium-1255` or `/usr/bin/google-chrome`)
- **Critical Environment & Config Rules:**
  - `next.config.ts`: MUST set `images: { unoptimized: true }` so local SVGs and arbitrary Admin-entered image URLs render cleanly without domain errors.
  - Edge vs Node split: `src/lib/jwt.ts` (Edge-safe `jose` only, imported by `src/middleware.ts`) vs `src/lib/auth.ts` (Node-only `bcryptjs`, `prisma`, `next/headers`).
  - Cookie settings: `name: "techstore_session"`, `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `maxAge: 604800` (7 days), `secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "true"` (so HTTP `localhost:3000` works in Playwright against `next start`).
  - Currency: Whole Thai Baht (`Int` in SQLite), formatted via `formatTHB(amount)` → `฿${amount.toLocaleString("th-TH")}`.
  - Timezone for Admin charts: `Asia/Bangkok` (`UTC+7`).
  - Out-of-Scope Guardrail: NO discount coupons, NO product reviews/ratings, NO wishlist, NO complex clothing-style variants.
- **Database Models (`prisma/schema.prisma`, SQLite):**
  - `User` (`id`, `email @unique`, `passwordHash`, `name`, `role` `"CUSTOMER"|"ADMIN"`, `createdAt`, `updatedAt`)
  - `Category` (`id`, `name`, `slug @unique`, `description?`, `imageUrl?`, `createdAt`, `updatedAt`)
  - `Product` (`id`, `name`, `slug @unique`, `description`, `specs` JSON string, `price Int`, `stock Int`, `lowStockThreshold Int @default(5)`, `imageUrl`, `featured Boolean`, `isActive Boolean @default(true)`, `categoryId`, `createdAt`, `updatedAt`)
  - `CartItem` (`id`, `userId`, `productId`, `quantity Int`, `@@unique([userId, productId])`)
  - `Order` (`id`, `orderNumber @unique`, `userId`, `status` `"Pending"|"Paid"|"Processing"|"Shipped"|"Delivered"|"Cancelled"`, `paymentMethod` `"PROMPTPAY"|"CREDIT_CARD"|"COD"`, `paymentStatus` `"UNPAID"|"PAID"|"FAILED"|"REFUNDED"`, `stockDeducted Boolean @default(false)`, `shippingName`, `shippingPhone`, `shippingAddress`, `subtotal Int`, `shippingFee Int @default(0)`, `total Int`, `paidAt?`, `cancelledAt?`, `createdAt`, `updatedAt`)
  - `OrderItem` (`id`, `orderId`, `productId?` `onDelete: SetNull`, `productName`, `productImage`, `unitPrice Int`, `quantity Int`)
- **Demo Accounts (Seeded):**
  - Admin: `admin@techstore.th` / `Admin1234!` (`ADMIN`, `"ผู้ดูแลระบบ TechStore"`)
  - Customer 1: `customer@techstore.th` / `Customer1234!` (`CUSTOMER`, `"สมชาย ใจดี"`)
  - Customer 2: `suda@techstore.th` / `Customer1234!` (`CUSTOMER`, `"สุดา รักเทคโนโลยี"`)

---

## Feature Inventory

Every Survey feature is assigned to a milestone (0 unassigned).

| # | ID | Feature | Description | Milestone | Source |
|---|---|---|---|---|---|
| 1 | `F0.1` | Project Scaffold & Thai Design System | Next.js 15, TS 5.9, Tailwind 3.4, Thai font stack, `formatTHB` (`฿`), `.gitignore`, `next.config.ts` (`images.unoptimized`), Vitest config | M1 | survey_1, survey_3 |
| 2 | `F0.2` | Prisma SQLite Schema & Singleton | 6 models (`User`, `Category`, `Product`, `CartItem`, `Order`, `OrderItem`), indexes, `isActive` soft-delete, `Order.stockDeducted`, WAL + busy_timeout singleton | M1 | survey_1, survey_2 |
| 3 | `F0.3` | Seed Data & Local Product SVGs | Idempotent `prisma/seed.ts`: 3 demo accounts, 5 categories, 14 gadget products with `/images/products/<slug>.svg` (3 low-stock, 1 out-of-stock), 20 historical orders across 14 days & 6 months | M1 | survey_1, survey_2, survey_3 |
| 4 | `F1.1` | Auth API (`bcryptjs` + `jose` Cookie) | `POST /api/auth/register` (hardcoded `CUSTOMER`), `login`, `logout`, `GET /api/auth/me`, HTTP-only `techstore_session` cookie | M1 | survey_1, survey_2 |
| 5 | `F1.2` | Edge Middleware & Server RBAC | `src/middleware.ts` protecting `/admin/*`, `/checkout`, `/orders/*`; server `requireAuth()` / `requireAdmin()` + IDOR checks | M1 | survey_1, survey_2 |
| 6 | `F1.3` | Login & Register UI | `/login` (with Demo Accounts quick-fill card for Admin & Customer) and `/register` in Thai | M1 | survey_1, survey_3 |
| 7 | `F2.1` | Storefront Shell & Home Page (`/`) | Minimalist Thai Navbar (search, cart badge, auth menu, Admin link if ADMIN), Footer, Hero banner, 5 Categories, 4–6 Featured Products (`สินค้าแนะนำ`) | M2 | survey_1, survey_3 |
| 8 | `F2.2` | Product Listing (`/products`) & APIs | `GET /api/categories`, `GET /api/products` (`q`, `category`, `minPrice`, `maxPrice`, `featured`, `sort`, `page`), URL-driven Thai catalog UI with stock badges | M2 | survey_1, survey_2, survey_3 |
| 9 | `F2.3` | Product Detail (`/products/[slug]`) | `GET /api/products/[slug]`, image, `฿` price, description, Specs Table (`specs` JSON), Stock badge (`มีสินค้า`/`ใกล้หมด`/`สินค้าหมด`), qty selector capped by stock | M2 | survey_1, survey_2, survey_3 |
| 10 | `F2.4` | Cart Drawer, `/cart` & Guest Sync | `GET/POST /api/cart`, `PATCH/DELETE /api/cart/[productId]`, `POST /api/cart/merge`; guest `localStorage` (`techstore_guest_cart`) auto-merged on login/register with stock capping & Thai warnings | M2 | survey_1, survey_2, survey_3 |
| 11 | `F2.5` | Checkout & Mock Payment (Atomic Stock) | `POST /api/orders`, `POST /api/orders/[id]/pay` (`SUCCESS`/`FAILURE`), `POST /api/orders/[id]/cancel`; `/checkout` shipping form, PromptPay QR SVG / Credit Card / COD, explicit Simulate Success & Failure buttons, atomic conditional `updateMany` stock deduction preventing negative stock | M3 | survey_1, survey_2, survey_3 |
| 12 | `F2.6` | Customer Order History (`/orders`) | `GET /api/orders`, `GET /api/orders/[id]` (IDOR-safe); `/orders` list & `/orders/[id]` Thai Order Status Stepper, line item snapshots, shipping info | M3 | survey_1, survey_2, survey_3 |
| 13 | `F2.7` | Out-of-Scope Guardrail | Confirmed absence of coupons, product reviews, wishlist, and clothing-style variants | M2, M3 | survey_3 |
| 14 | `F3.1` | Admin Layout & Dashboard (`/admin`) | `GET /api/admin/dashboard`; Sidebar layout, 4 KPI cards, `recharts` Daily (14d) & Monthly (6m) sales chart (Bangkok TZ), Top Selling Products (excl. Cancelled), Low Stock Alert (`stock <= lowStockThreshold`) | M4 | survey_1, survey_2, survey_3 |
| 15 | `F3.2` | Admin Product CRUD (`/admin/products`) | `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/[id]`; create/edit modal with Image URL + Live Preview, specs editor, stock adjustment, soft-delete fallback if referenced by `OrderItem` | M4 | survey_1, survey_2, survey_3 |
| 16 | `F3.3` | Admin Order Management (`/admin/orders`) | `GET /api/admin/orders`, `GET/PATCH /api/admin/orders/[id]`; status filter, order detail, strict state machine (`Pending`→`Paid`→`Processing`→`Shipped`→`Delivered`/`Cancelled`), atomic restock on `Cancelled` guarded by `stockDeducted` (no double/phantom restock) | M4 | survey_1, survey_2, survey_3 |
| 17 | `F4.1` | Vitest Unit & API Integration Suite | Isolated `test.db` sequential suites covering pricing/validators, auth/RBAC, cart merge, concurrent checkout atomic stock deduction, payment fail/success, admin CRUD, cancel restock & dashboard analytics | M1–M4 | survey_1, survey_2, survey_3 |
| 18 | `F4.2` | Playwright E2E Suite (Tiers 1–4) | Opaque-box requirement-driven E2E test infrastructure (`TEST_INFRA.md`, `playwright.config.ts`, `tests/e2e/`) + `TEST_READY.md` | E2E Track | survey_1, survey_3 |
| 19 | `F4.3` | Final E2E Pass & Tier 5 Hardening | Pass 100% of Tiers 1–4 E2E tests + Tier 5 adversarial white-box coverage hardening + clean production `npm run build` | M5 | survey_3 |

---

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|---|---|---|---|
| M1 | Foundation, Database, Auth & Seed | Next.js/Tailwind/Prisma SQLite scaffold, `lib/` utilities, Edge `middleware.ts`, `/api/auth/*`, `/login`, `/register`, 14 SVG product assets, idempotent `prisma/seed.ts`, Foundation & Auth Vitest tests | none | DONE (Iter 2, 5/5 pass, 29/29 Vitest) |
| M2 | Storefront Catalog, PDP & Cart (Guest Sync) | Storefront layout/Navbar/Footer, `AuthContext`, `CartContext`, Catalog/Product/Cart APIs + `/api/cart/merge`, `/`, `/products`, `/products/[slug]`, Cart Drawer & `/cart`, Cart Vitest tests | M1 | IN_PROGRESS (Victory Audit remediation `sub_orch_m2_cart_race_fix`: `650a2d066fc0a3bddf82719c64294cbd`) |
| M3 | Checkout, Mock Payment & Customer Orders | Order/Pay/Cancel APIs with atomic stock deduction, `/checkout` (PromptPay QR / Credit Card / COD + Simulate Success/Failure), `/orders`, `/orders/[id]` status stepper, Checkout & Concurrency Vitest tests | M2 | PLANNED (STOP BEFORE M3) |
| M4 | Admin Portal (Dashboard, Product CRUD, Orders) | Admin layout/sidebar, `/api/admin/*` (dashboard, products CRUD with soft-delete, orders status & atomic cancel restock), `/admin`, `/admin/products`, `/admin/orders`, Admin Vitest tests | M3 | PLANNED |
| E2E | E2E Testing Track (Parallel — M1–M2) | Opaque-box Playwright test infra (`TEST_INFRA.md`, `playwright.config.ts`, isolated `e2e.db`), Tiers 1–4 test specs covering M1–M2 features in `Feature Inventory`, publishes `TEST_READY.md` | M1 (for `package.json`/deps) | DONE (M1–M2: 5/5 Specs + 5/5 Execution Gate, 56/56 Playwright E2E, 49/49 Vitest; M3–M4 specs planned) |
| M5 | Final Milestone: E2E Pass & Tier 5 Hardening | Phase 1: Pass 100% E2E Tiers 1–4 sequentially + Vitest + `npm run build`; Phase 2: Tier 5 Challenger-initiated adversarial coverage hardening | M4, E2E (`TEST_READY.md`) | PLANNED |

---

## Interface Contracts

### Standard Error Envelope (All `/api/*` Routes)
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "ข้อความแจ้งเตือนภาษาไทย",
    "details": {}
  }
}
```
HTTP status codes: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`.

### Auth & Middleware ↔ All Modules
- Cookie: `techstore_session` (HS256 JWT via `jose`, payload `{ sub, email, name, role }`).
- `src/lib/jwt.ts` (Edge-safe): `signSessionToken(payload)`, `verifySessionToken(token)`.
- `src/lib/auth.ts` (Node-only): `hashPassword`, `verifyPassword`, `setSessionCookie`, `clearSessionCookie`, `getSessionUser`, `requireAuth`, `requireAdmin`.
- `src/middleware.ts`: protects `/admin/:path*` (non-admin → `/?error=forbidden`, guest → `/login?redirect=...`), `/checkout/:path*`, `/orders/:path*` (guest → `/login?redirect=...`).
- Routes: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` (returns `{ user: User | null }` with HTTP 200).

### Storefront Catalog & Cart ↔ Checkout
- Guest `localStorage` key: `techstore_guest_cart` (`Array<{ productId: string; quantity: number }>`).
- Routes:
  - `GET /api/categories` → `{ categories }`
  - `GET /api/products?q=&category=&minPrice=&maxPrice=&featured=&sort=&page=&limit=` → `{ products, pagination }`
  - `GET /api/products/[slug]` → `{ product }` (supports lookup by `slug` or `id`, active only)
  - `GET /api/cart`, `POST /api/cart`, `PATCH /api/cart/[productId]`, `DELETE /api/cart/[productId]` → `{ items, subtotal, itemCount }`
  - `POST /api/cart/merge` (`{ items: [{ productId, quantity }] }`) → `{ items, subtotal, itemCount, warnings: string[] }`

### Checkout & Orders ↔ Admin Order Management
- Order Status values: `"Pending"`, `"Paid"`, `"Processing"`, `"Shipped"`, `"Delivered"`, `"Cancelled"`.
- Allowed transitions:
  - `Pending` → `Paid` | `Processing` (COD only) | `Cancelled`
  - `Paid` → `Processing` | `Cancelled`
  - `Processing` → `Shipped` | `Cancelled`
  - `Shipped` → `Delivered` | `Cancelled`
  - `Delivered`, `Cancelled` → terminal (no transitions).
- Atomic Stock Invariant:
  - Every `Paid | Processing | Shipped | Delivered` order and every active `COD` order has `stockDeducted === true`.
  - Deduction uses conditional `tx.product.updateMany({ where: { id, isActive: true, stock: { gte: qty } }, data: { stock: { decrement: qty } } })` (`count === 1` else rollback + `409 INSUFFICIENT_STOCK`).
  - Cancellation uses optimistic guard `tx.order.updateMany({ where: { id, status: order.status }, data: { status: "Cancelled", stockDeducted: false, cancelledAt: new Date(), paymentStatus: order.paymentStatus === "PAID" ? "REFUNDED" : order.paymentStatus } })` and restocks ONLY if prior `order.stockDeducted === true`.
- Routes:
  - `GET /api/orders`, `POST /api/orders` → `{ order, requiresPaymentSimulation }`
  - `GET /api/orders/[id]`, `POST /api/orders/[id]/pay` (`{ outcome: "SUCCESS" | "FAILURE" }`), `POST /api/orders/[id]/cancel`
  - `GET /api/admin/dashboard?days=14&months=6` → `{ kpis, dailySales, monthlySales, topProducts, lowStockProducts }`
  - `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/[id]`
  - `GET /api/admin/orders`, `GET/PATCH /api/admin/orders/[id]`

---

## Code Layout

```
/home/antigravity/Zen2002/TEST/
├── prisma/
│   ├── schema.prisma              # M1
│   └── seed.ts                    # M1
├── public/images/products/        # M1 (14 local SVG assets)
├── src/
│   ├── app/
│   │   ├── layout.tsx             # M1 (root Thai HTML layout)
│   │   ├── globals.css            # M1 (Tailwind directives)
│   │   ├── (store)/
│   │   │   ├── layout.tsx         # M2 (Storefront Navbar, CartDrawer, Footer)
│   │   │   ├── page.tsx           # M2 (Home: Hero, Categories, Featured)
│   │   │   ├── login/page.tsx     # M1 (Login + Demo Accounts card)
│   │   │   ├── register/page.tsx  # M1 (Register)
│   │   │   ├── products/
│   │   │   │   ├── page.tsx       # M2 (Catalog: search, filter, sort)
│   │   │   │   └── [slug]/page.tsx# M2 (PDP: specs, stock, add to cart)
│   │   │   ├── cart/page.tsx      # M2 (Full Cart page)
│   │   │   ├── checkout/page.tsx  # M3 (Shipping + Mock Payment)
│   │   │   └── orders/
│   │   │       ├── page.tsx       # M3 (Order History)
│   │   │       └── [id]/page.tsx  # M3 (Order Detail + Stepper)
│   │   ├── admin/
│   │   │   ├── layout.tsx         # M4 (Admin Sidebar + Guard)
│   │   │   ├── page.tsx           # M4 (Dashboard: KPIs, Charts, Top Selling, Low Stock)
│   │   │   ├── products/page.tsx  # M4 (Product CRUD + Image Preview + Stock)
│   │   │   └── orders/page.tsx    # M4 (Order Management + Status + Cancel Restock)
│   │   └── api/
│   │       ├── auth/              # M1 (register, login, logout, me)
│   │       ├── categories/        # M2
│   │       ├── products/          # M2
│   │       ├── cart/              # M2 (route, [productId], merge)
│   │       ├── orders/            # M3 (route, [id], [id]/pay, [id]/cancel)
│   │       └── admin/             # M4 (dashboard, products, orders)
│   ├── components/
│   │   ├── ui/                    # M1/M2 (shared minimalist UI primitives)
│   │   ├── store/                 # M2/M3 (Navbar, CartDrawer, ProductCard, CheckoutForm, etc.)
│   │   └── admin/                 # M4 (Sidebar, SalesChart, ProductModal, OrderDetailModal)
│   ├── context/                   # M2 (AuthContext, CartContext)
│   ├── lib/
│   │   ├── prisma.ts              # M1 (Singleton + WAL/busy_timeout)
│   │   ├── constants.ts           # M1 (Order statuses, payment methods, Thai labels)
│   │   ├── format.ts              # M1 (formatTHB, Thai dates, parseProductSpecs)
│   │   ├── validators.ts          # M1 (Zod v3 schemas + state transition helper)
│   │   ├── jwt.ts                 # M1 (Edge-safe jose helpers)
│   │   └── auth.ts                # M1 (Node-only bcrypt + cookie + requireAuth/Admin)
│   └── middleware.ts              # M1 (Edge route protection)
├── tests/
│   ├── helpers/                   # M1 (test DB setup & auth helpers)
│   ├── unit/                      # M1 (unit tests)
│   ├── api/                       # M1-M4 (Vitest API integration & concurrency tests)
│   └── e2e/                       # E2E Track (Playwright Tiers 1-4 specs)
├── next.config.ts                 # M1
├── tailwind.config.ts             # M1
├── tsconfig.json                  # M1
├── vitest.config.ts               # M1
└── playwright.config.ts           # E2E Track
```

## Canonical Commands
- `npm run db:push` (`prisma db push`)
- `npm run db:seed` (`tsx prisma/seed.ts`)
- `npm run typecheck` (`tsc --noEmit`)
- `npm run build` (`prisma generate && next build`)
- `npm run test` (`vitest run`)
- `npm run test:e2e` (`playwright test`)
