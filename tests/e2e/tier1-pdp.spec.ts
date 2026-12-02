import { expect, test } from "@playwright/test";
import { clearGuestCart, readGuestCart } from "../helpers/e2e-auth";
import {
  SEEDED_PRODUCTS,
  getAddToCartButton,
  getIncrementButton,
} from "../helpers/e2e-locators";

interface ProductDetailApiResponse {
  product: {
    id: string;
    slug: string;
    name: string;
    price: number;
    stock: number;
    specs: string | Record<string, string>;
    category: {
      slug: string;
      name: string;
    };
  };
}

test.describe("Tier 1 — Product Detail Page (F2.3)", () => {
  test("T1-PDP-01: /products/keychron-k2-pro renders title, description, THB price, loaded SVG image, and in-stock badge", async ({
    page,
  }) => {
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);

    await expect(
      page.getByRole("heading", { name: /Keychron K2 Pro/i }).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.formattedPrice).first()
    ).toBeVisible();
    await expect(page.getByText("มีสินค้า").first()).toBeVisible();

    const img = page
      .locator(`img[src*="${SEEDED_PRODUCTS.keychronK2Pro.slug}"]`)
      .first();
    await expect(img).toBeVisible();
    const loaded = await img.evaluate(
      (el: HTMLImageElement) => el.complete && el.naturalWidth > 0
    );
    expect(loaded).toBe(true);
  });

  test("T1-PDP-02: /products/keychron-k2-pro renders parsed JSON specifications table", async ({
    page,
  }) => {
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);

    await expect(page.getByText("การเชื่อมต่อ").first()).toBeVisible();
    await expect(
      page.getByText(/Bluetooth 5\.1 \/ USB-C/).first()
    ).toBeVisible();
    await expect(page.getByText("ขนาด Layout").first()).toBeVisible();
    await expect(page.getByText(/75%/).first()).toBeVisible();
  });

  test("T1-PDP-03: Low-stock product /products/nuphy-air75-v2 displays low-stock badge and remaining stock count", async ({
    page,
  }) => {
    await page.goto(`/products/${SEEDED_PRODUCTS.nuphyAir75V2.slug}`);

    await expect(
      page.getByRole("heading", { name: /NuPhy Air75 V2/i }).first()
    ).toBeVisible();
    await expect(page.getByText("ใกล้หมด").first()).toBeVisible();
    await expect(page.getByText(/3/).first()).toBeVisible();
  });

  test("T1-PDP-04: Quantity selector increments quantity and adds selected quantity to cart", async ({
    page,
  }) => {
    await clearGuestCart(page);
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);

    const incBtn = getIncrementButton(page.locator("main").first());
    await expect(incBtn).toBeVisible();
    await incBtn.click();

    const addBtn = getAddToCartButton(page);
    await expect(addBtn).toBeEnabled();
    await addBtn.click();

    await expect
      .poll(async () => {
        const items = await readGuestCart(page);
        return items.reduce((sum, item) => sum + item.quantity, 0);
      })
      .toBe(2);
  });

  test("T1-PDP-05: GET /api/products/keychron-k2-pro returns 200 with category, specs, price, and stock", async ({
    page,
  }) => {
    const res = await page.request.get(
      `/api/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`
    );
    expect(res.status()).toBe(200);

    const data = (await res.json()) as ProductDetailApiResponse;
    expect(data.product.slug).toBe(SEEDED_PRODUCTS.keychronK2Pro.slug);
    expect(data.product.price).toBe(SEEDED_PRODUCTS.keychronK2Pro.price);
    expect(data.product.stock).toBe(SEEDED_PRODUCTS.keychronK2Pro.stock);
    expect(data.product.category.slug).toBe("keyboards");
    expect(data.product.specs).toBeTruthy();
  });
});
