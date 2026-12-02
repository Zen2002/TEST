import { expect, test } from "@playwright/test";
import { loginAsDemoAdmin } from "../helpers/e2e-auth";
import { disconnectE2EPrisma, getE2EPrisma } from "../helpers/e2e-db";

const TEST_PRODUCT_SLUG = "e2e-admin-test-gadget";

async function cleanupAdminE2EProduct() {
  const prisma = getE2EPrisma();
  await prisma.product.deleteMany({
    where: { slug: TEST_PRODUCT_SLUG },
  });
}

test.describe("Tier 1 — Admin Portal (F3.1, F3.2, F3.3)", () => {
  test.beforeEach(async () => {
    await cleanupAdminE2EProduct();
  });

  test.afterAll(async () => {
    await cleanupAdminE2EProduct();
    await disconnectE2EPrisma();
  });

  test("T1-ADM-01: Admin Dashboard displays KPIs, Daily/Monthly sales chart toggle, Top Selling, and Low Stock alerts", async ({
    page,
  }) => {
    await loginAsDemoAdmin(page);

    await expect(page.getByTestId("kpi-total-revenue")).toBeVisible();
    await expect(page.getByTestId("kpi-total-orders")).toBeVisible();
    await expect(page.getByTestId("kpi-pending-orders")).toBeVisible();
    await expect(page.getByTestId("kpi-low-stock")).toBeVisible();

    await expect(page.getByTestId("admin-sales-chart")).toBeVisible();
    await page.getByTestId("sales-chart-toggle-monthly").click();
    await expect(
      page.getByTestId("sales-chart-toggle-monthly")
    ).toHaveAttribute("aria-selected", "true");

    await expect(page.getByTestId("admin-top-products")).toBeVisible();
    await expect(page.getByTestId("admin-low-stock-alerts")).toBeVisible();
  });

  test("T1-ADM-02: Admin Product CRUD creates, edits, and deletes a product with live image preview", async ({
    page,
  }) => {
    await loginAsDemoAdmin(page);
    await page.goto("/admin/products");
    await expect(page.getByTestId("admin-products-table")).toBeVisible();

    // Create new product
    await page.getByTestId("admin-add-product-button").click();
    await expect(page.getByTestId("product-form-modal")).toBeVisible();
    await page
      .getByTestId("product-input-name")
      .fill("E2E Test Mechanical Keypad");
    await page.getByTestId("product-input-slug").fill(TEST_PRODUCT_SLUG);
    await page.getByTestId("product-input-price").fill("1490");
    await page.getByTestId("product-input-stock").fill("15");
    await page
      .getByTestId("product-input-description")
      .fill("แป้นพิมพ์เสริมสำหรับทดสอบระบบหลังบ้าน");
    await expect(
      page.getByTestId("product-image-preview").locator("img")
    ).toBeVisible();
    await page.getByTestId("product-form-submit").click();

    await expect(
      page.getByTestId(`admin-product-row-${TEST_PRODUCT_SLUG}`)
    ).toBeVisible();

    // Edit stock from 15 -> 7
    await page.getByTestId(`edit-product-${TEST_PRODUCT_SLUG}`).click();
    await page.getByTestId("product-input-stock").fill("7");
    await page.getByTestId("product-form-submit").click();
    await expect(
      page.getByTestId(`admin-product-row-${TEST_PRODUCT_SLUG}`)
    ).toContainText("7 ชิ้น");

    // Delete unreferenced product
    await page.getByTestId(`delete-product-${TEST_PRODUCT_SLUG}`).click();
    await expect(
      page.getByTestId(`admin-product-row-${TEST_PRODUCT_SLUG}`)
    ).toHaveCount(0);
  });

  test("T1-ADM-03: Admin Orders page lists orders, filters by status, and opens order detail modal", async ({
    page,
  }) => {
    await loginAsDemoAdmin(page);
    await page.goto("/admin/orders");
    await expect(page.getByTestId("admin-orders-table")).toBeVisible();

    await page.getByTestId("admin-orders-filter-Delivered").click();
    await expect(page.getByTestId("admin-orders-table")).toBeVisible();

    await page.getByTestId("admin-orders-filter-ALL").click();
    await page.getByTestId("inspect-order-ORD-SEED-020").click();
    await expect(page.getByTestId("admin-order-modal")).toBeVisible();
    await expect(page.getByTestId("transition-status-Paid")).toBeVisible();
    await expect(page.getByTestId("transition-status-Cancelled")).toBeVisible();
  });
});
