import { expect, test } from "@playwright/test";
import { loginAsDemoCustomer } from "../helpers/e2e-auth";
import {
  disconnectE2EPrisma,
  getE2EPrisma,
  getProductBySlug,
  resetE2ECartState,
} from "../helpers/e2e-db";
import {
  SEEDED_PRODUCTS,
  getAddToCartButton,
} from "../helpers/e2e-locators";

const SHIPPING = {
  name: "สมชาย ทดสอบ",
  phone: "089-123-4567",
  address: "88/9 ถนนรัชดาภิเษก แขวงห้วยขวาง เขตห้วยขวาง กรุงเทพมหานคร 10310",
};

async function cleanupM3TestOrders(initialStock: number) {
  const prisma = getE2EPrisma();
  await prisma.order.deleteMany({
    where: {
      NOT: {
        orderNumber: { startsWith: "ORD-SEED-" },
      },
    },
  });
  await prisma.product.updateMany({
    where: { slug: SEEDED_PRODUCTS.keychronK2Pro.slug },
    data: { stock: initialStock },
  });
  await resetE2ECartState();
}

test.describe("Tier 1 — Checkout, Mock Payment & Customer Orders (F2.5, F2.6)", () => {
  let initialKeychronStock = 0;

  test.beforeAll(async () => {
    const product = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    if (!product) throw new Error("Seeded keychron-k2-pro product not found");
    initialKeychronStock = product.stock;
  });

  test.beforeEach(async () => {
    await cleanupM3TestOrders(initialKeychronStock);
  });

  test.afterAll(async () => {
    await cleanupM3TestOrders(initialKeychronStock);
    await disconnectE2EPrisma();
  });

  test("T1-CHK-01: PromptPay checkout -> simulate FAILURE (no stock deduction) -> retry SUCCESS (deducts stock & redirects to /orders/[id])", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);

    // Add Keychron K2 Pro to cart
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);
    await getAddToCartButton(page).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");

    // Go to /checkout
    await page.goto("/checkout");
    await expect(page.getByTestId("checkout-shipping-name")).toBeVisible();

    await page.getByTestId("checkout-shipping-name").fill(SHIPPING.name);
    await page.getByTestId("checkout-shipping-phone").fill(SHIPPING.phone);
    await page.getByTestId("checkout-shipping-address").fill(SHIPPING.address);
    await page.getByTestId("payment-option-PROMPTPAY").click();
    await page.getByTestId("checkout-submit-button").click();

    // Mock payment panel appears
    await expect(page.getByTestId("mock-payment-panel")).toBeVisible();
    await expect(page.getByTestId("cart-badge")).toHaveText("0");

    // Simulate FAILURE first
    await page.getByTestId("simulate-payment-failure").click();
    await expect(page.getByTestId("payment-failed-alert")).toBeVisible();

    // Stock must remain unchanged after failure
    const afterFail = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    expect(afterFail?.stock).toBe(initialKeychronStock);

    // Retry with SUCCESS
    await page.getByTestId("simulate-payment-success").click();
    await expect(page).toHaveURL(/\/orders\/[a-z0-9]+\?paid=1$/i);
    await expect(page.getByTestId("order-success-banner")).toBeVisible();
    await expect(page.getByTestId("order-detail-status-badge")).toHaveText(
      "ชำระเงินแล้ว"
    );
    await expect(page.getByTestId("order-status-stepper")).toBeVisible();

    // Stock deducted by 1
    const afterSuccess = await getProductBySlug(
      SEEDED_PRODUCTS.keychronK2Pro.slug
    );
    expect(afterSuccess?.stock).toBe(initialKeychronStock - 1);
  });

  test("T1-CHK-02: COD checkout deducts stock immediately, redirects to /orders/[id], and customer cancel restores stock", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);

    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);
    await getAddToCartButton(page).click();
    await expect(page.getByTestId("cart-badge")).toHaveText("1");

    await page.goto("/checkout");
    await page.getByTestId("checkout-shipping-name").fill(SHIPPING.name);
    await page.getByTestId("checkout-shipping-phone").fill(SHIPPING.phone);
    await page.getByTestId("checkout-shipping-address").fill(SHIPPING.address);
    await page.getByTestId("payment-option-COD").click();
    await page.getByTestId("checkout-submit-button").click();

    await expect(page).toHaveURL(/\/orders\/[a-z0-9]+\?created=1$/i);
    await expect(page.getByTestId("order-success-banner")).toBeVisible();
    await expect(page.getByTestId("order-detail-status-badge")).toHaveText(
      "รอดำเนินการ"
    );

    const afterCod = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);
    expect(afterCod?.stock).toBe(initialKeychronStock - 1);

    // Cancel Pending COD order and verify stock is restored
    await page.getByTestId("cancel-order-button").click();
    await expect(page.getByTestId("order-detail-status-badge")).toHaveText(
      "ยกเลิก"
    );
    await expect(page.getByTestId("order-status-cancelled")).toBeVisible();

    const afterCancel = await getProductBySlug(
      SEEDED_PRODUCTS.keychronK2Pro.slug
    );
    expect(afterCancel?.stock).toBe(initialKeychronStock);
  });

  test("T1-ORD-01: Customer /orders page lists seeded orders and filters by status", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);
    await page.goto("/orders");

    await expect(page.getByTestId("orders-list")).toBeVisible();
    // Filter by Delivered
    await page.getByTestId("orders-filter-Delivered").click();
    await expect(page.getByTestId("orders-list")).toBeVisible();
  });
});
