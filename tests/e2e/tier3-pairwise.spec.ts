import { expect, test } from "@playwright/test";
import {
  clearGuestCart,
  getCartViaAPI,
  loginAsDemoAdmin,
  loginAsDemoCustomer,
  loginViaUI,
  logoutViaUIOrAPI,
  readGuestCart,
  registerViaUI,
  uniqueE2EEmail,
} from "../helpers/e2e-auth";
import {
  cleanupTestUsers,
  disconnectE2EPrisma,
  getProductBySlug,
  resetE2ECartState,
  setUserCartItem,
} from "../helpers/e2e-db";
import {
  DEMO_ACCOUNTS,
  SEEDED_PRODUCTS,
  formatTHB,
  getAddToCartButton,
  getAdminNavLink,
  getCartDrawer,
  getCartTrigger,
  getIncrementButton,
  getProductLink,
} from "../helpers/e2e-locators";

test.describe("Tier 3 — Cross-Feature Pairwise Combinations (M1 × M2)", () => {
  test.beforeEach(async () => {
    await resetE2ECartState();
  });

  test.afterAll(async () => {
    await cleanupTestUsers();
    await resetE2ECartState();
    await disconnectE2EPrisma();
  });

  test("T3-PAIR-01: Guest browse -> PDP add -> reload persistence -> login -> auto-merge -> badge & /cart sync", async ({
    page,
  }) => {
    await clearGuestCart(page);

    await page.goto("/products?category=keyboards");
    await getProductLink(page, SEEDED_PRODUCTS.keychronK2Pro.slug).click();
    await expect(page).toHaveURL(
      new RegExp(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`)
    );

    await getAddToCartButton(page).click();

    await page.reload();
    await expect
      .poll(async () => (await readGuestCart(page)).length)
      .toBe(1);
    await expect(getCartTrigger(page)).toContainText("1");

    await loginAsDemoCustomer(page);

    await expect
      .poll(async () => (await getCartViaAPI(page)).body.itemCount)
      .toBe(1);
    await expect
      .poll(async () => (await readGuestCart(page)).length)
      .toBe(0);

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.formattedPrice).first()
    ).toBeVisible();
  });

  test("T3-PAIR-02: Existing DB cart + Guest cart overlapping & disjoint items accumulate accurately on login", async ({
    page,
  }) => {
    await setUserCartItem(
      DEMO_ACCOUNTS.suda.email,
      SEEDED_PRODUCTS.ugreenUsbC240w.slug,
      1
    );

    await clearGuestCart(page);
    await page.goto(`/products/${SEEDED_PRODUCTS.ugreenUsbC240w.slug}`);
    await getIncrementButton(page.locator("main").first()).click();
    await getAddToCartButton(page).click();

    await page.goto(`/products/${SEEDED_PRODUCTS.aluminumLaptopStand.slug}`);
    await getAddToCartButton(page).click();

    await expect
      .poll(async () => {
        const items = await readGuestCart(page);
        return items.reduce((sum, item) => sum + item.quantity, 0);
      })
      .toBe(3);

    await loginViaUI(
      page,
      DEMO_ACCOUNTS.suda.email,
      DEMO_ACCOUNTS.suda.password
    );
    await expect(page).toHaveURL(/\/(\?.*)?$/);

    const expectedSubtotal =
      SEEDED_PRODUCTS.ugreenUsbC240w.price * 3 +
      SEEDED_PRODUCTS.aluminumLaptopStand.price;

    await expect
      .poll(async () => (await getCartViaAPI(page)).body.subtotal)
      .toBe(expectedSubtotal);

    const apiCart = await getCartViaAPI(page);
    expect(apiCart.body.itemCount).toBe(4);

    await page.goto("/cart");
    await expect(
      page.getByText(formatTHB(expectedSubtotal)).first()
    ).toBeVisible();
  });

  test("T3-PAIR-03: Role-based Navbar & Route Guard contrast between CUSTOMER and ADMIN", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);
    await page.goto("/");
    await expect(getAdminNavLink(page)).toHaveCount(0);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/\?error=forbidden/);

    await logoutViaUIOrAPI(page);

    await loginAsDemoAdmin(page);
    expect(page.url()).not.toContain("error=forbidden");
    expect(page.url()).not.toContain("/login");

    await page.goto("/");
    await expect(getAdminNavLink(page)).toBeVisible();
  });

  test("T3-PAIR-04: Filter + Sort -> PDP qty 2 -> Cart Drawer & /cart consistency", async ({
    page,
  }) => {
    await clearGuestCart(page);

    await page.goto("/products?category=chargers-cables&sort=price_asc");
    const firstLink = page.locator('main a[href^="/products/"]').first();
    await expect(firstLink).toHaveAttribute(
      "href",
      `/products/${SEEDED_PRODUCTS.ugreenUsbC240w.slug}`
    );
    await firstLink.click();

    await getIncrementButton(page.locator("main").first()).click();
    await getAddToCartButton(page).click();

    const expectedTotal = formatTHB(SEEDED_PRODUCTS.ugreenUsbC240w.price * 2);

    // Cart Drawer may auto-open on Add to Cart; otherwise click Cart trigger
    const drawer = getCartDrawer(page);
    const isDrawerAlreadyOpen = await drawer
      .waitFor({ state: "visible", timeout: 3_000 })
      .then(() => true)
      .catch(() => false);

    if (!isDrawerAlreadyOpen) {
      await getCartTrigger(page).click();
    }

    const openedView = isDrawerAlreadyOpen
      ? ("drawer" as const)
      : await Promise.race([
          drawer
            .waitFor({ state: "visible", timeout: 5_000 })
            .then(() => "drawer" as const),
          page
            .waitForURL(/\/cart/, { timeout: 5_000 })
            .then(() => "page" as const),
        ]);

    if (openedView === "drawer") {
      await expect(
        drawer.getByText(SEEDED_PRODUCTS.ugreenUsbC240w.shortName).first()
      ).toBeVisible();
      await expect(drawer.getByText(expectedTotal).first()).toBeVisible();
    } else {
      await expect(
        page.getByText(SEEDED_PRODUCTS.ugreenUsbC240w.shortName).first()
      ).toBeVisible();
      await expect(page.getByText(expectedTotal).first()).toBeVisible();
    }

    if (!page.url().includes("/cart")) {
      await page.goto("/cart");
    }
    await expect(
      page.getByText(SEEDED_PRODUCTS.ugreenUsbC240w.shortName).first()
    ).toBeVisible();
    await expect(page.getByText(expectedTotal).first()).toBeVisible();
  });

  test("T3-PAIR-05: Guest adds item then registers new account -> auto-merge into new user's DB cart", async ({
    page,
  }) => {
    await clearGuestCart(page);
    await page.goto(`/products/${SEEDED_PRODUCTS.ankerPrime100w.slug}`);
    await getAddToCartButton(page).click();

    const product = await getProductBySlug(SEEDED_PRODUCTS.ankerPrime100w.slug);
    await expect
      .poll(async () => readGuestCart(page))
      .toEqual([{ productId: product.id, quantity: 1 }]);

    const email = uniqueE2EEmail("t3-reg-merge");
    await registerViaUI(page, {
      name: "สมาชิกใหม่ ซิงก์ตะกร้า",
      email,
      password: "Password123!",
    });
    await expect(page).toHaveURL(/\/(\?.*)?$/);

    await expect
      .poll(async () => (await getCartViaAPI(page)).body.itemCount)
      .toBe(1);
    await expect
      .poll(async () => (await readGuestCart(page)).length)
      .toBe(0);
  });

  test("T3-PAIR-06: Guest checkout gate redirects to /login?redirect=%2Fcheckout and preserves cart after login", async ({
    page,
  }) => {
    await clearGuestCart(page);
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);
    await getAddToCartButton(page).click();

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();

    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fcheckout/);

    await page.getByRole("button", { name: "ใช้บัญชีลูกค้า" }).click();
    await page.getByRole("button", { name: /เข้าสู่ระบบ/ }).click();

    await expect
      .poll(async () => (await getCartViaAPI(page)).body.itemCount)
      .toBe(1);
  });

  test("T3-PAIR-07: Combined keyword search + category filter narrows to Sony WH-1000XM5 and clearing restores catalog", async ({
    page,
  }) => {
    await page.goto("/products?q=Sony&category=audio");

    await expect(
      getProductLink(page, SEEDED_PRODUCTS.sonyWh1000xm5.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.marshallMinorIv.slug)
    ).toHaveCount(0);

    await page.goto("/products");
    await expect(page.getByText(/พบ\s*14\s*รายการ/)).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.marshallMinorIv.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.ugreenUsbC240w.slug)
    ).toBeVisible();
  });
});
