# E2E Test Suite Ready (`TEST_READY.md`) — Milestone 1 & Milestone 2

> **Project:** Gadget & Tech E-Commerce (TechSpace Thailand)
> **Scope Covered:** Milestone 1 (`F1.1`, `F1.2`, `F1.3`) & Milestone 2 (`F2.1`, `F2.2`, `F2.3`, `F2.4`, `F2.7`)
> **Runner Command:** `npm run test:e2e`
> **Test Database:** Isolated `prisma/e2e.db` (never touches `prisma/dev.db` or `prisma/test.db`)
> **Execution Mode:** Sequential (`workers: 1`, `fullyParallel: false`), headless Chromium (auto-detected pre-installed binary, zero downloads)

---

## Tier 1–4 Test Counts (Verified via `npx playwright test --list`)

| Tier | Spec File(s) | Test Count | Focus |
|---|---|---:|---|
| **Tier 1** | `tests/e2e/tier1-auth.spec.ts` | 10 | Auth & Roles (`F1.1`, `F1.3`: 5) + Edge RBAC & Redirects (`F1.2`: 5) |
| **Tier 1** | `tests/e2e/tier1-storefront-home.spec.ts` | 5 | Storefront Shell & Home Page (`F2.1`) |
| **Tier 1** | `tests/e2e/tier1-catalog.spec.ts` | 6 | Catalog Listing, Search, Filter, Sort & Pagination (`F2.2`) |
| **Tier 1** | `tests/e2e/tier1-pdp.spec.ts` | 5 | Product Detail Page, Specs Table, Stock Badges & Qty (`F2.3`) |
| **Tier 1** | `tests/e2e/tier1-cart.spec.ts` | 6 | Guest Cart (`techstore_guest_cart`), `/cart`, DB Persistence & Auto-Merge (`F2.4`) |
| **Tier 2** | `tests/e2e/tier2-boundaries.spec.ts` | 14 | Boundary Values, Security (Role Escalation, Open Redirect), Error Envelopes & `F2.7` Guardrails |
| **Tier 3** | `tests/e2e/tier3-pairwise.spec.ts` | 7 | Cross-Feature Pairwise Combinations (`M1 × M2`) |
| **Tier 4** | `tests/e2e/tier4-scenarios.spec.ts` | 3 | Full Real-World Thai Shopper Journeys |
| **Total** | **8 Spec Files** | **56** | **All M1–M2 Requirements Covered** |

---

## M1–M2 Feature Checklist

- [x] **`F1.1` Auth API (`bcryptjs` + `jose` HTTP-only Cookie):** Register (hardcoded `CUSTOMER`), Login, Logout, `/api/auth/me`, `techstore_session` HTTP-only cookie
- [x] **`F1.2` Edge Middleware & Server RBAC:** Guest redirects on `/admin`, `/checkout`, `/orders` → `/login?redirect=...`; `CUSTOMER` on `/admin/*` → `/?error=forbidden`; open-redirect sanitization
- [x] **`F1.3` Login & Register UI:** Thai `/login` with Demo Accounts quick-fill (`admin@techstore.th`, `customer@techstore.th`), `/register` validation & duplicate email handling
- [x] **`F2.1` Storefront Shell & Home Page (`/`):** Thai `lang="th"`, Navbar, Footer, Hero, 5 Categories, Featured Products (`สินค้าแนะนำ`), local SVG images
- [x] **`F2.2` Product Listing (`/products`) & APIs:** `GET /api/categories`, `GET /api/products`, keyword search, category filter, price range filter, sort (`price_asc`, `price_desc`), pagination
- [x] **`F2.3` Product Detail (`/products/[slug]`):** Title, description, `฿` price, SVG image, parsed JSON Specs Table, stock badges (`มีสินค้า` / `ใกล้หมด` / `สินค้าหมด`), stock-capped quantity selector, disabled out-of-stock button
- [x] **`F2.4` Cart Drawer, `/cart` & Guest Sync:** Guest `localStorage` (`techstore_guest_cart`), Navbar cart badge, qty increment/decrement, item removal, subtotal calculation, DB persistence, auto-merge on login/register with stock capping & Thai warnings
- [x] **`F2.7` Out-of-Scope Guardrail:** Verified zero discount coupons, zero product reviews/ratings, zero wishlist buttons, zero clothing-style size/variant selectors

---

## Future Milestones Note (M3–M4)

Milestone 3 (`F2.5` Checkout & Mock Payment with Atomic Stock Deduction, `F2.6` Customer Order History `/orders`) and Milestone 4 (`F3.1` Admin Dashboard `/admin`, `F3.2` Admin Product CRUD `/admin/products`, `F3.3` Admin Order Management `/admin/orders`) are **intentionally excluded** from this M1–M2 suite and will be added in subsequent milestone E2E tracks.
