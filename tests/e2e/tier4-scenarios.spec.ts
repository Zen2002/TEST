import { expect, test } from "@playwright/test";
import {
  clearGuestCart,
  getAuthMe,
  getCartViaAPI,
  loginAsDemoAdmin,
  loginAsDemoCustomer,
  logoutViaUIOrAPI,
  readGuestCart,
  registerViaUI,
  uniqueE2EEmail,
} from "../helpers/e2e-auth";
import {
  cleanupTestUsers,
  disconnectE2EPrisma,
  resetE2ECartState,
} from "../helpers/e2e-db";
import {
  SEEDED_PRODUCTS,
  formatTHB,
  getAddToCartButton,
  getAdminNavLink,
  getCatalogSearchInput,
  getCategoryLink,
  getDecrementButton,
  getIncrementButton,
  getProductLink,
  getRemoveItemButton,
} from "../helpers/e2e-locators";

test.describe("Tier 4 — Real-World Thai Shopper E2E Scenarios (M1–M2)", () => {
  test.beforeEach(async () => {
    await resetE2ECartState();
  });

  test.afterAll(async () => {
    await cleanupTestUsers();
    await resetE2ECartState();
    await disconnectE2EPrisma();
  });

  test("T4-SCEN-01: New Thai customer discovery, filter, PDP specs, guest cart persistence, and registration sync", async ({
    page,
  }) => {
    await clearGuestCart(page);

    // 1. Land on Home and browse desk-setup category
    await page.goto("/");
    await expect(page.getByText(/สินค้าแนะนำ/).first()).toBeVisible();
    await getCategoryLink(page, "desk-setup").click();
    await expect(page).toHaveURL(/\/products\?.*category=desk-setup/);

    // 2. Sort ascending and inspect Minimalist Stand specs, then add qty 1
    await page.goto("/products?category=desk-setup&sort=price_asc");
    await getProductLink(page, SEEDED_PRODUCTS.aluminumLaptopStand.slug).click();
    await expect(
      page.getByText(/อะลูมิเนียมอัลลอยด์ CNC Anodized/).first()
    ).toBeVisible();
    await getAddToCartButton(page).click();

    // 3. Search Keychron, add Keychron K2 Pro qty 1
    await page.goto("/products");
    const searchInput = getCatalogSearchInput(page);
    await searchInput.fill("Keychron");
    await searchInput.press("Enter");
    await expect(page).toHaveURL(/q=Keychron/i);
    await getProductLink(page, SEEDED_PRODUCTS.keychronK2Pro.slug).click();
    await getAddToCartButton(page).click();

    // 4. Confirm out-of-stock Keychron M3 Mini cannot be added
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronM3Mini.slug}`);
    await expect(page.getByText("สินค้าหมด").first()).toBeVisible();
    await expect(getAddToCartButton(page)).toBeDisabled();

    // 5. Verify /cart shows both items and exact subtotal across reload
    const expectedSubtotal =
      SEEDED_PRODUCTS.aluminumLaptopStand.price +
      SEEDED_PRODUCTS.keychronK2Pro.price;
    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.aluminumLaptopStand.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(formatTHB(expectedSubtotal)).first()
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByText(formatTHB(expectedSubtotal)).first()
    ).toBeVisible();

    // 6. Register new Thai account and confirm guest cart auto-merges to DB
    const email = uniqueE2EEmail("t4-shopper");
    await registerViaUI(page, {
      name: "นักช้อป ทดสอบ",
      email,
      password: "Password123!",
    });
    await expect(page).toHaveURL(/\/(\?.*)?$/);

    await expect
      .poll(async () => (await getCartViaAPI(page)).body.subtotal)
      .toBe(expectedSubtotal);
    await expect
      .poll(async () => (await readGuestCart(page)).length)
      .toBe(0);

    await page.goto("/cart");
    await expect(
      page.getByText(formatTHB(expectedSubtotal)).first()
    ).toBeVisible();
  });

  test("T4-SCEN-02: Returning demo customer low-stock awareness, cart qty edits, removal, persistence, and logout", async ({
    page,
  }) => {
    // 1. Login via Demo Customer button
    await loginAsDemoCustomer(page);

    // 2. Filter audio under 5000 THB and inspect low-stock Edifier MR4 (stock 2)
    await page.goto("/products?category=audio&maxPrice=5000");
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.edifierMr4.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.marshallMinorIv.slug)
    ).toBeVisible();

    await getProductLink(page, SEEDED_PRODUCTS.edifierMr4.slug).click();
    await expect(page.getByText("ใกล้หมด").first()).toBeVisible();

    // Add qty 2 (exact stock boundary)
    await getIncrementButton(page.locator("main").first()).click();
    const [addEdifierRes] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/cart") && r.request().method() === "POST"
      ),
      getAddToCartButton(page).click(),
    ]);
    expect(addEdifierRes.ok()).toBe(true);

    // 3. Add UGREEN USB-C 240W qty 1
    await page.goto(`/products/${SEEDED_PRODUCTS.ugreenUsbC240w.slug}`);
    const [addCableRes] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/cart") && r.request().method() === "POST"
      ),
      getAddToCartButton(page).click(),
    ]);
    expect(addCableRes.ok()).toBe(true);

    // 4. Verify initial subtotal (3290 * 2 + 590 = 7170)
    const initialSubtotal =
      SEEDED_PRODUCTS.edifierMr4.price * 2 +
      SEEDED_PRODUCTS.ugreenUsbC240w.price;
    await page.goto("/cart");
    await expect(
      page.getByText(formatTHB(initialSubtotal)).first()
    ).toBeVisible();

    // 5. Decrement Edifier MR4 qty 2 -> 1 (subtotal 3290 + 590 = 3880)
    const edifierRow = page
      .locator("main li, main article, main tr, main div")
      .filter({ hasText: SEEDED_PRODUCTS.edifierMr4.shortName })
      .filter({
        has: page.getByRole("button", { name: /^-$|^−$|ลดจำนวน|ลด/i }),
      })
      .last();
    const [decRes] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/api/cart/") && r.request().method() === "PATCH"
      ),
      getDecrementButton(edifierRow).click(),
    ]);
    expect(decRes.ok()).toBe(true);

    const afterDecSubtotal =
      SEEDED_PRODUCTS.edifierMr4.price + SEEDED_PRODUCTS.ugreenUsbC240w.price;
    await expect(
      page.getByText(formatTHB(afterDecSubtotal)).first()
    ).toBeVisible();

    // 6. Remove UGREEN USB-C 240W (subtotal 3290)
    const cableRow = page
      .locator("main li, main article, main tr, main div")
      .filter({ hasText: SEEDED_PRODUCTS.ugreenUsbC240w.shortName })
      .filter({
        has: page.getByRole("button", { name: /ลบ|นำออก|Remove/i }),
      })
      .last();
    const [delRes] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/api/cart/") && r.request().method() === "DELETE"
      ),
      getRemoveItemButton(cableRow).click(),
    ]);
    expect(delRes.ok()).toBe(true);

    await page.reload();
    await expect(
      page.getByText(SEEDED_PRODUCTS.edifierMr4.formattedPrice).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.ugreenUsbC240w.shortName)
    ).toHaveCount(0);

    // 7. Logout and confirm protected route redirects to login
    await logoutViaUIOrAPI(page);
    const me = await getAuthMe(page);
    expect(me.user).toBeNull();

    await page.goto("/orders");
    await expect(page).toHaveURL(/\/login\?redirect=%2Forders/);
  });

  test("T4-SCEN-03: Admin login, storefront navigation with Admin link, logout, and guest /admin protection", async ({
    page,
  }) => {
    await loginAsDemoAdmin(page);
    expect(page.url()).not.toContain("error=forbidden");
    expect(page.url()).not.toContain("/login");

    await page.goto("/");
    await expect(getAdminNavLink(page)).toBeVisible();

    await page.goto("/products");
    await expect(getAdminNavLink(page)).toBeVisible();

    await logoutViaUIOrAPI(page);
    const me = await getAuthMe(page);
    expect(me.user).toBeNull();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fadmin/);
  });
});
