import { expect, test } from "@playwright/test";
import {
  SEEDED_CATEGORIES,
  SEEDED_PRODUCTS,
  getCatalogSearchInput,
  getProductLink,
} from "../helpers/e2e-locators";

interface ProductsApiResponse {
  products: Array<{
    id: string;
    slug: string;
    name: string;
    price: number;
    stock: number;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface CategoriesApiResponse {
  categories: Array<{
    id: string;
    slug: string;
    name: string;
  }>;
}

test.describe("Tier 1 — Product Listing, Search, Filter & Sort (F2.2)", () => {
  test("T1-CAT-01: /products renders seeded catalog grid with THB prices and stock badges, and GET /api/products returns total 14", async ({
    page,
  }) => {
    const apiRes = await page.request.get("/api/products");
    expect(apiRes.status()).toBe(200);
    const data = (await apiRes.json()) as ProductsApiResponse;
    expect(data.pagination.total).toBe(14);
    expect(data.products.length).toBeGreaterThanOrEqual(1);

    await page.goto("/products");
    await expect(
      page.locator('a[href^="/products/"]').first()
    ).toBeVisible();
    await expect(page.getByText(/฿[0-9,]+/).first()).toBeVisible();
    await expect(
      page.getByText(/มีสินค้า|ใกล้หมด|สินค้าหมด/).first()
    ).toBeVisible();
  });

  test("T1-CAT-02: Keyword search q=Keychron narrows results to Keychron products and syncs URL", async ({
    page,
  }) => {
    await page.goto("/products");

    const searchInput = getCatalogSearchInput(page);
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Keychron");
    await searchInput.press("Enter");

    await expect(page).toHaveURL(/q=Keychron/i);
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.keychronK2Pro.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.keychronM3Mini.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.sonyWh1000xm5.slug)
    ).toHaveCount(0);
  });

  test("T1-CAT-03: Category filter category=audio displays only the 3 audio products", async ({
    page,
  }) => {
    await page.goto("/products?category=audio");

    await expect(
      getProductLink(page, SEEDED_PRODUCTS.sonyWh1000xm5.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.marshallMinorIv.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.edifierMr4.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.keychronK2Pro.slug)
    ).toHaveCount(0);
  });

  test("T1-CAT-04: Price range filter minPrice=2000&maxPrice=4000 excludes cheaper and more expensive products", async ({
    page,
  }) => {
    await page.goto("/products?minPrice=2000&maxPrice=4000");

    await expect(
      getProductLink(page, SEEDED_PRODUCTS.keychronK2Pro.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.ankerPrime100w.slug)
    ).toBeVisible();
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.ugreenUsbC240w.slug)
    ).toHaveCount(0);
    await expect(
      getProductLink(page, SEEDED_PRODUCTS.sonyWh1000xm5.slug)
    ).toHaveCount(0);
  });

  test("T1-CAT-05: Price sorting orders cheapest first for price_asc and most expensive first for price_desc", async ({
    page,
  }) => {
    await page.goto("/products?sort=price_asc");
    const firstAscHref = await page
      .locator('main a[href^="/products/"]')
      .first()
      .getAttribute("href");
    expect(firstAscHref).toBe(`/products/${SEEDED_PRODUCTS.ugreenUsbC240w.slug}`);

    await page.goto("/products?sort=price_desc");
    const firstDescHref = await page
      .locator('main a[href^="/products/"]')
      .first()
      .getAttribute("href");
    expect(firstDescHref).toBe(`/products/${SEEDED_PRODUCTS.sonyWh1000xm5.slug}`);
  });

  test("T1-CAT-06: GET /api/categories returns 5 seeded categories and /products?page=2 paginates without overlap", async ({
    page,
  }) => {
    const catRes = await page.request.get("/api/categories");
    expect(catRes.status()).toBe(200);
    const catData = (await catRes.json()) as CategoriesApiResponse;
    expect(catData.categories.length).toBe(SEEDED_CATEGORIES.length);
    for (const seeded of SEEDED_CATEGORIES) {
      expect(catData.categories.some((c) => c.slug === seeded.slug)).toBe(true);
    }

    const [p1Res, p2Res] = await Promise.all([
      page.request.get("/api/products?page=1&limit=12"),
      page.request.get("/api/products?page=2&limit=12"),
    ]);
    expect(p1Res.status()).toBe(200);
    expect(p2Res.status()).toBe(200);

    const p1 = (await p1Res.json()) as ProductsApiResponse;
    const p2 = (await p2Res.json()) as ProductsApiResponse;
    expect(p1.products.length).toBe(12);
    expect(p2.products.length).toBe(2);

    const p1Ids = new Set(p1.products.map((p) => p.id));
    for (const item of p2.products) {
      expect(p1Ids.has(item.id)).toBe(false);
    }

    await page.goto("/products?page=2");
    for (const item of p2.products) {
      await expect(getProductLink(page, item.slug)).toBeVisible();
    }
  });
});
