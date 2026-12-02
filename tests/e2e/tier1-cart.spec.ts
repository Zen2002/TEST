import { expect, test } from "@playwright/test";
import {
  clearGuestCart,
  getCartViaAPI,
  loginAsDemoCustomer,
  readGuestCart,
  seedGuestCart,
} from "../helpers/e2e-auth";
import {
  disconnectE2EPrisma,
  getProductBySlug,
  resetE2ECartState,
} from "../helpers/e2e-db";
import {
  SEEDED_PRODUCTS,
  formatTHB,
  getAddToCartButton,
  getCartTrigger,
  getIncrementButton,
  getRemoveItemButton,
} from "../helpers/e2e-locators";

test.describe("Tier 1 — Cart Drawer, /cart & Guest Cart Sync (F2.4)", () => {
  test.beforeEach(async () => {
    await resetE2ECartState();
  });

  test.afterAll(async () => {
    await resetE2ECartState();
    await disconnectE2EPrisma();
  });

  test("T1-CART-01: Guest adds product from PDP and localStorage techstore_guest_cart + Navbar cart badge update", async ({
    page,
  }) => {
    await clearGuestCart(page);
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);

    const addBtn = getAddToCartButton(page);
    await expect(addBtn).toBeEnabled();
    await addBtn.click();

    const product = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    await expect
      .poll(async () => readGuestCart(page))
      .toEqual([{ productId: product.id, quantity: 1 }]);

    const cartTrigger = getCartTrigger(page);
    await expect(cartTrigger).toBeVisible();
    await expect(cartTrigger).toContainText("1");
  });

  test("T1-CART-02: Guest views item and accurate THB subtotal in Cart page", async ({
    page,
  }) => {
    const product = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    await seedGuestCart(page, [{ productId: product.id, quantity: 1 }]);

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.formattedPrice).first()
    ).toBeVisible();
  });

  test("T1-CART-03: Guest increments item quantity on /cart and subtotal + localStorage update accurately", async ({
    page,
  }) => {
    const product = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    await seedGuestCart(page, [{ productId: product.id, quantity: 1 }]);

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();

    const incBtn = getIncrementButton(page.locator("main").first());
    await expect(incBtn).toBeVisible();
    await incBtn.click();

    const expectedSubtotal = formatTHB(product.price * 2);
    await expect(page.getByText(expectedSubtotal).first()).toBeVisible();

    await expect
      .poll(async () => readGuestCart(page))
      .toEqual([{ productId: product.id, quantity: 2 }]);
  });

  test("T1-CART-04: Guest removes item on /cart, empty Thai state appears, and techstore_guest_cart is cleared", async ({
    page,
  }) => {
    const product = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    await seedGuestCart(page, [{ productId: product.id, quantity: 1 }]);

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();

    const removeBtn = getRemoveItemButton(page.locator("main").first());
    await expect(removeBtn).toBeVisible();
    await removeBtn.click();

    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName)
    ).toHaveCount(0);
    await expect(
      page.getByText(/ตะกร้าว่าง|ยังไม่มีสินค้าในตะกร้า|ไม่มีสินค้า/i).first()
    ).toBeVisible();

    await expect
      .poll(async () => (await readGuestCart(page)).length)
      .toBe(0);
  });

  test("T1-CART-05: Authenticated customer cart persists in SQLite across reload and matches GET /api/cart", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);

    await page.goto(`/products/${SEEDED_PRODUCTS.ankerPrime100w.slug}`);
    const [addRes] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes("/api/cart") && r.request().method() === "POST"
      ),
      getAddToCartButton(page).click(),
    ]);
    expect(addRes.ok()).toBe(true);

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.ankerPrime100w.shortName).first()
    ).toBeVisible();

    const [patchRes] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/api/cart/") && r.request().method() === "PATCH"
      ),
      getIncrementButton(page.locator("main").first()).click(),
    ]);
    expect(patchRes.ok()).toBe(true);

    await page.reload();
    await expect(
      page.getByText(formatTHB(SEEDED_PRODUCTS.ankerPrime100w.price * 2)).first()
    ).toBeVisible();

    const apiCart = await getCartViaAPI(page);
    expect(apiCart.status).toBe(200);
    expect(apiCart.body.itemCount).toBe(2);
    expect(apiCart.body.subtotal).toBe(SEEDED_PRODUCTS.ankerPrime100w.price * 2);
  });

  test("T1-CART-06: Guest cart auto-merges into DB on customer login and clears techstore_guest_cart", async ({
    page,
  }) => {
    const product = await getProductBySlug(SEEDED_PRODUCTS.logitechMxMaster3s.slug);
    await seedGuestCart(page, [{ productId: product.id, quantity: 2 }]);

    await loginAsDemoCustomer(page);

    await expect
      .poll(async () => (await getCartViaAPI(page)).body.itemCount)
      .toBe(2);

    await expect
      .poll(async () => (await readGuestCart(page)).length)
      .toBe(0);

    await page.goto("/cart");
    await expect(
      page.getByText(SEEDED_PRODUCTS.logitechMxMaster3s.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(formatTHB(product.price * 2)).first()
    ).toBeVisible();
  });
});
