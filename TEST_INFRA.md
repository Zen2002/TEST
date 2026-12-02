# TechSpace Thailand — E2E Test Infrastructure (`TEST_INFRA.md`)

> **Scope:** Milestone 1 (Auth & Roles, Route Protection, Login/Register UI) & Milestone 2 (Storefront Shell & Home, Catalog Listing/Search/Filter/Sort, Product Detail, Cart Drawer & `/cart` with Guest Sync, Out-of-Scope Guardrails)
> **Framework:** Playwright (`@playwright/test@1.65.1`) + TypeScript (`strict: true`) + Isolated SQLite (`prisma/e2e.db`)

---

## 1. Test Philosophy (Opaque-Box, Requirement-Driven)

All E2E tests in `tests/e2e/` are strictly **opaque-box** and derived from the product specifications in `ORIGINAL_REQUEST.md` and `PROJECT.md`:

- **Opaque-Box Discipline:** Tests interact with the application exclusively through real browser interactions, URL contracts, standard ARIA roles/labels, Thai/English user-facing text, `localStorage` contracts (`techstore_guest_cart`), HTTP-only session cookies (`techstore_session`), and documented REST API envelopes. Tests never depend on internal React state, fragile CSS utility classes, or unstandardized custom `data-testid` attributes on Milestone 2 components.
- **Category-Partition:** Input domains and user states are partitioned into meaningful equivalence classes:
  - User roles: `Guest` (unauthenticated) vs `CUSTOMER` vs `ADMIN`
  - Stock states: `IN_STOCK` (`> 5`, `มีสินค้า`) vs `LOW_STOCK` (`1..5`, `ใกล้หมด`) vs `OUT_OF_STOCK` (`0`, `สินค้าหมด`)
  - Cart states: empty vs single-item vs multi-item; guest `localStorage` vs authenticated DB cart; overlapping vs disjoint merge
  - Catalog filters: keyword search, category slug, price range, sort orders (`price_asc`, `price_desc`, `newest`, `name_asc`), pagination
- **Boundary Value Analysis (BVA):** Explicit boundary assertions cover:
  - Stock `0` (`keychron-m3-mini`, add-to-cart disabled & API rejected)
  - Low stock `2` (`edifier-mr4-monitor`, quantity cap & guest-cart merge overflow capping with Thai warning)
  - Password validation (`< 8` vs `>= 8` chars, confirm-password mismatch)
  - Price filter extremes (`minPrice=999999`, inverted `minPrice > maxPrice`)
  - Pagination boundary (`14` seeded products with default limit `12` → page 1 has 12, page 2 has 2)
  - Security boundaries (role escalation attempt `role: "ADMIN"` on register, open-redirect URLs like `https://evil.example.com` and `//evil.example.com`)
- **Pairwise Combinations:** Tier 3 exercises high-value cross-feature interactions (Auth × Guest Cart × Stock Cap; Role × Middleware × Navbar; Catalog Filter × Sort × PDP × Cart Drawer × `/cart`; Register × Guest Auto-Merge).
- **Real-World Workload Simulation:** Tier 4 simulates complete multi-step Thai shopper journeys across navigation, reloads, `localStorage`, HTTP-only cookies, and server-side SQLite persistence.

---

## 2. Feature Inventory (M1–M2 Active; M3–M4 Planned)

### Active in M1–M2 E2E Suite

| ID | Feature | Milestone | Coverage Tiers | Key Contracts Verified |
|---|---|---|---|---|
| `F1.1` | Auth API (`bcryptjs` + `jose` HTTP-only Cookie) | M1 | Tier 1, 2, 3, 4 | `POST /api/auth/register` (hardcoded `CUSTOMER`), `login`, `logout`, `GET /api/auth/me`, HTTP-only `techstore_session` cookie |
| `F1.2` | Edge Middleware & Server RBAC | M1 | Tier 1, 2, 3, 4 | `/admin/*`, `/checkout/*`, `/orders/*` redirect guests to `/login?redirect=...`; `CUSTOMER` on `/admin/*` redirects to `/?error=forbidden`; open-redirect sanitization |
| `F1.3` | Login & Register UI | M1 | Tier 1, 2, 3, 4 | `/login` (with Demo Accounts quick-fill for Admin & Customer) and `/register` in Thai |
| `F2.1` | Storefront Shell & Home Page (`/`) | M2 | Tier 1, 2, 3, 4 | Minimalist Thai Navbar (search, cart badge, auth menu, Admin link for `ADMIN`), Footer, Hero, 5 Categories, Featured Products (`สินค้าแนะนำ`), local SVGs |
| `F2.2` | Product Listing (`/products`) & APIs | M2 | Tier 1, 2, 3, 4 | `GET /api/categories`, `GET /api/products` (`q`, `category`, `minPrice`, `maxPrice`, `sort`, `page`, `limit`), URL-driven Thai catalog UI |
| `F2.3` | Product Detail (`/products/[slug]`) | M2 | Tier 1, 2, 3, 4 | `GET /api/products/[slug]`, image, `฿` price, description, Specs Table, stock badge (`มีสินค้า`/`ใกล้หมด`/`สินค้าหมด`), stock-capped qty selector |
| `F2.4` | Cart Drawer, `/cart` & Guest Sync | M2 | Tier 1, 2, 3, 4 | `GET/POST /api/cart`, `PATCH/DELETE /api/cart/[productId]`, `POST /api/cart/merge`; `techstore_guest_cart` persistence & auto-merge with stock capping & Thai warnings |
| `F2.7` | Out-of-Scope Guardrail | M2 | Tier 2 | Confirmed absence of discount coupons, product reviews/ratings, wishlist, and clothing-style variants |

### Planned for Future Milestones (NOT Asserted in M1–M2 Specs)

| ID | Feature | Milestone | Status |
|---|---|---|---|
| `F2.5` | Checkout & Mock Payment (PromptPay QR / Credit Card / COD + Atomic Stock) | M3 | Planned — specs will be added in M3 |
| `F2.6` | Customer Order History & Status Stepper (`/orders`, `/orders/[id]`) | M3 | Planned — specs will be added in M3 |
| `F3.1` | Admin Layout & Dashboard (`/admin`: KPIs, Recharts Daily/Monthly, Top Selling, Low Stock) | M4 | Planned — specs will be added in M4 |
| `F3.2` | Admin Product CRUD (`/admin/products` with Image Preview & Soft-Delete) | M4 | Planned — specs will be added in M4 |
| `F3.3` | Admin Order Management (`/admin/orders` with State Machine & Atomic Cancel Restock) | M4 | Planned — specs will be added in M4 |

> Note: While `/checkout`, `/orders`, and `/admin` pages are built in M3/M4, `src/middleware.ts` already protects those routes in M1–M2. M1–M2 E2E tests verify the middleware redirect behavior without asserting unbuilt M3/M4 page internals.

---

## 3. Test Architecture

### Runner & Execution Model
- **Command:** `npm run test:e2e` (executes `playwright test` using `playwright.config.ts`)
- **Concurrency:** Sequential (`workers: 1`, `fullyParallel: false`) to prevent SQLite write contention and cross-test state interference.
- **Browser Binary Auto-Detection:** `playwright.config.ts` automatically probes for an executable pre-installed Chromium binary in order:
  1. `chromium.executablePath()` (Playwright's resolved path under `PLAYWRIGHT_BROWSERS_PATH`)
  2. `/opt/ms-playwright/chromium-1255/chrome-linux64/chrome`
  3. `/opt/ms-playwright/chromium-1255/chrome-linux/chrome`
  4. `/usr/bin/google-chrome`
  5. `/usr/bin/chromium`
  6. `/usr/bin/chromium-browser`
  This allows `npm run test:e2e` to run fully offline without downloading browsers.
- **Web Server:** Managed by Playwright `webServer` running `npx tsx tests/helpers/e2e-prepare-db.ts && npm run start -- -p 3005` on `http://127.0.0.1:3005` with:
  - `PORT=3005`
  - `DATABASE_URL=file:<repo>/prisma/e2e.db`
  - `COOKIE_SECURE=false` (so HTTP-only `techstore_session` works over local HTTP)
  - `JWT_SECRET` set deterministically
  - `reuseExistingServer: !process.env.CI`

### Database Isolation (`prisma/e2e.db`)
- **Strict Isolation:** All E2E execution targets `prisma/e2e.db` exclusively via absolute `file:${path.resolve(process.cwd(), "prisma/e2e.db")}`. `tests/helpers/e2e-db.ts` enforces a runtime guard (`assertIsolatedE2EDatabase()`) that refuses to operate on `dev.db` or `test.db`.
- **Pre-Server Bootstrap (`tests/helpers/e2e-prepare-db.ts`):** Runs inside `webServer.command` **before** `next start -p 3005` launches to cleanly remove stale `e2e.db` (and SQLite `-wal`/`-shm`/`-journal` sidecars), push the Prisma schema (`npx prisma db push --skip-generate --accept-data-loss`), and seed deterministic Thai catalog + demo accounts (`npx tsx prisma/seed.ts`).
- **Global Setup (`tests/helpers/e2e-global-setup.ts`):** Runs after `webServer` is ready; verifies `assertIsolatedE2EDatabase()` and seeded row counts, and performs safe row-level cleanup (`cleanupTestUsers()`, `resetE2ECartState()`) without unlinking the open SQLite file (preventing Linux unlinked-inode split-brain).
- **Per-Test Hygiene:** Helper functions `resetE2ECartState()` and `cleanupTestUsers()` clean demo customer `CartItem` rows and `@e2e.test` test users between tests while preserving the 14 seeded products and 5 categories.

### Directory Layout

```text
/home/antigravity/Zen2002/TEST/
├── TEST_INFRA.md                         # This document
├── TEST_READY.md                         # Readiness manifest & exact test counts
├── playwright.config.ts                  # Chromium detection, workers:1, e2e.db webServer, globalSetup
└── tests/
    ├── helpers/
    │   ├── e2e-db.ts                     # Isolated e2e.db PrismaClient, safety guard, seed/cleanup helpers
    │   ├── e2e-prepare-db.ts             # Pre-server CLI bootstrap: recreates, pushes schema & seeds prisma/e2e.db
    │   ├── e2e-global-setup.ts           # Post-server readiness check & safe row-level cleanup (never unlinks e2e.db)
    │   ├── e2e-locators.ts               # Seed constants & opaque-box semantic locator helpers
    │   └── e2e-auth.ts                   # UI/API auth, guest cart localStorage, and cookie helpers
    └── e2e/
        ├── tier1-auth.spec.ts            # F1.1, F1.2, F1.3 happy paths (10 tests: Auth 5 + RBAC 5)
        ├── tier1-storefront-home.spec.ts # F2.1 Storefront Shell & Home happy paths (5 tests)
        ├── tier1-catalog.spec.ts         # F2.2 Catalog Search/Filter/Sort/Pagination (6 tests)
        ├── tier1-pdp.spec.ts             # F2.3 Product Detail happy paths (5 tests)
        ├── tier1-cart.spec.ts            # F2.4 Guest Cart, Drawer, /cart & Merge (6 tests)
        ├── tier2-boundaries.spec.ts      # Boundaries, corner cases, security & F2.7 guardrails (14 tests)
        ├── tier3-pairwise.spec.ts        # Cross-feature pairwise combinations (7 tests)
        └── tier4-scenarios.spec.ts       # Real-world Thai shopper E2E journeys (3 tests)
```

---

## 4. Tier 4 Real-World Scenarios

1. **`T4-SCEN-01` — New Thai Customer Discovery, Research, Guest Cart & Registration Sync:**
   - Guest lands on `/`, browses categories, navigates to `อุปกรณ์จัดโต๊ะทำงาน` (`desk-setup`), sorts by `price_asc`, inspects `แท่นวางโน้ตบุ๊กอะลูมิเนียม Minimalist Stand` (`฿1,190`) specs, adds qty `1`, searches `Keychron`, adds `Keychron K2 Pro` (`฿3,890`) qty `1`, verifies out-of-stock `keychron-m3-mini` cannot be added, checks `/cart` (`฿5,080`) across reload, registers a new Thai customer account, and confirms guest cart auto-merges into DB (`GET /api/cart`) with `techstore_guest_cart` cleared.
2. **`T4-SCEN-02` — Returning Demo Customer Session, Low-Stock Awareness, Cart Management & Logout:**
   - Customer logs in via Demo Accounts quick-fill (`customer@techstore.th`), filters `/products` by `category=audio` + `maxPrice=5000`, inspects low-stock `Edifier MR4` (`stock: 2`, `ใกล้หมด`), adds qty `2`, adds `UGREEN USB-C 240W` (`฿590`) qty `1`, verifies `/cart` subtotal (`฿7,170`), decrements qty (`฿3,880`), removes item (`฿3,290`), reloads to verify DB persistence, logs out, and verifies `/orders` redirects to `/login?redirect=%2Forders`.
3. **`T4-SCEN-03` — Admin Role Verification vs Storefront Browsing:**
   - Admin logs in via Demo Accounts quick-fill (`admin@techstore.th`), confirms `/admin` access (no redirect to `/login` or `/?error=forbidden`), browses `/` and `/products` confirming the Admin nav link is visible, logs out, and verifies guest access to `/admin` redirects to `/login?redirect=%2Fadmin`.

---

## 5. Coverage Thresholds & Quality Gates

| Tier | Category | Minimum Threshold | Implemented (M1–M2) |
|---|---|---:|---:|
| Tier 1 | Isolated Feature Happy Paths (`>= 5` per major area × 6 areas) | `>= 30` | **32** |
| Tier 2 | Boundary, Corner Cases, Security & `F2.7` Guardrails | `>= 12` | **14** |
| Tier 3 | Cross-Feature Pairwise Combinations | `>= 6` | **7** |
| Tier 4 | Real-World Thai Shopper Journeys | `>= 2` | **3** |
| **Total** | **M1–M2 E2E Suite** | **`>= 50`** | **56** |

### Hard Quality Gates
- **0** TypeScript errors (`npx tsc --noEmit`) across `playwright.config.ts`, `tests/helpers/e2e-*.ts`, and `tests/e2e/**/*.spec.ts`.
- **0** `test.skip`, `test.fixme`, or `test.only` calls.
- **0** `page.waitForTimeout` sleeps; all synchronization uses Playwright auto-waiting assertions and network/URL waits.
- **0** mutations to `prisma/dev.db` or `prisma/test.db`.
- **100%** pass rate required on clean `prisma/e2e.db` during Verification / M5 Gate.
