import { expect, test } from "@playwright/test";
import {
  SEEDED_CATEGORIES,
  SEEDED_PRODUCTS,
  getBrandLink,
  getCategoryLink,
  getFooter,
  getHeader,
} from "../helpers/e2e-locators";

test.describe("Tier 1 — Storefront Shell & Home Page (F2.1)", () => {
  test("T1-HOME-01: Home page renders Thai HTML lang, Navbar with brand, Hero section, and Footer", async ({
    page,
  }) => {
    await page.goto("/");

    const htmlLang = await page.locator("html").getAttribute("lang");
    expect(htmlLang).toBe("th");

    await expect(getHeader(page)).toBeVisible();
    await expect(getBrandLink(page)).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(getFooter(page)).toBeVisible();
  });

  test("T1-HOME-02: Home page displays all 5 seeded Thai product categories", async ({
    page,
  }) => {
    await page.goto("/");

    for (const category of SEEDED_CATEGORIES) {
      await expect(page.getByText(category.name).first()).toBeVisible();
    }
  });

  test("T1-HOME-03: Home page displays Featured Products section with THB-formatted prices", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.getByText(/สินค้าแนะนำ/).first()).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.formattedPrice).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.sonyWh1000xm5.shortName).first()
    ).toBeVisible();
    await expect(
      page.getByText(SEEDED_PRODUCTS.sonyWh1000xm5.formattedPrice).first()
    ).toBeVisible();
  });

  test("T1-HOME-04: Clicking a category link on Home navigates to /products filtered by that category", async ({
    page,
  }) => {
    await page.goto("/");

    const keyboardCatLink = getCategoryLink(page, "keyboards");
    await expect(keyboardCatLink).toBeVisible();
    await keyboardCatLink.click();

    await expect(page).toHaveURL(/\/products\?.*category=keyboards/);
    await expect(
      page.getByText(SEEDED_PRODUCTS.keychronK2Pro.shortName).first()
    ).toBeVisible();
  });

  test("T1-HOME-05: All visible product images on Home load cleanly with naturalWidth > 0", async ({
    page,
  }) => {
    await page.goto("/");

    const productImages = page.locator('img[src*="/images/products/"]');
    const count = await productImages.count();
    expect(count).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < count; i++) {
      const img = productImages.nth(i);
      await expect(img).toBeVisible();
      const loaded = await img.evaluate(
        (el: HTMLImageElement) => el.complete && el.naturalWidth > 0
      );
      expect(loaded).toBe(true);
    }
  });
});
