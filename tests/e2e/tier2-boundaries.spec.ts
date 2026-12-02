import { expect, test } from "@playwright/test";
import {
  clearGuestCart,
  getSessionCookie,
  loginAsDemoCustomer,
  loginViaUI,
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
  getAddToCartButton,
  getIncrementButton,
} from "../helpers/e2e-locators";

interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
  };
}

test.describe("Tier 2 — Boundary, Corner Cases, Security & Out-of-Scope Guardrails", () => {
  test.beforeEach(async () => {
    await resetE2ECartState();
  });

  test.afterAll(async () => {
    await cleanupTestUsers();
    await resetE2ECartState();
    await disconnectE2EPrisma();
  });

  test("T2-AUTH-01: Invalid login credentials stay on /login, show Thai alert, and set no session cookie", async ({
    page,
  }) => {
    await loginViaUI(page, DEMO_ACCOUNTS.customer.email, "WrongPass123!");

    await expect(page).toHaveURL(/\/login/);
    const alert = page.locator("main").getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/ไม่ถูกต้อง|ผิดพลาด/);

    const cookie = await getSessionCookie(page);
    expect(cookie).toBeUndefined();
  });

  test("T2-AUTH-02: Duplicate email registration returns 409 EMAIL_EXISTS and displays Thai alert on /register", async ({
    page,
  }) => {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/api/auth/register") &&
          r.request().method() === "POST"
      ),
      registerViaUI(page, {
        name: "ผู้ใช้ซ้ำ ทดสอบ",
        email: DEMO_ACCOUNTS.customer.email,
        password: "Password123!",
      }),
    ]);

    expect(res.status()).toBe(409);
    const body = (await res.json()) as ApiErrorEnvelope;
    expect(body.error.code).toBe("EMAIL_EXISTS");

    await expect(page).toHaveURL(/\/register/);
    const alert = page.locator("main").getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText(/อีเมลนี้ถูกใช้งานแล้ว/);
  });

  test("T2-AUTH-03: Register form password mismatch shows client-side Thai alert without creating user", async ({
    page,
  }) => {
    const email = uniqueE2EEmail("t2-mismatch");

    await registerViaUI(page, {
      name: "รหัสไม่ตรง ทดสอบ",
      email,
      password: "Password123!",
      confirmPassword: "DifferentPassword123!",
    });

    await expect(page).toHaveURL(/\/register/);
    const alert = page.locator("main").getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");

    const cookie = await getSessionCookie(page);
    expect(cookie).toBeUndefined();
  });

  test("T2-AUTH-04: Role escalation via POST /api/auth/register ignores role=ADMIN and enforces CUSTOMER", async ({
    page,
  }) => {
    const email = uniqueE2EEmail("t2-escalate");
    const res = await page.request.post("/api/auth/register", {
      data: {
        name: "ทดสอบ ยกระดับสิทธิ์",
        email,
        password: "Password123!",
        role: "ADMIN",
      },
    });

    expect(res.status()).toBe(201);
    const body = (await res.json()) as {
      user: { email: string; role: string };
    };
    expect(body.user.email).toBe(email);
    expect(body.user.role).toBe("CUSTOMER");

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/\?error=forbidden/);
  });

  test("T2-AUTH-05: Open-redirect prevention ignores external redirect URLs on /login", async ({
    page,
  }) => {
    await loginViaUI(
      page,
      DEMO_ACCOUNTS.customer.email,
      DEMO_ACCOUNTS.customer.password,
      "https://evil.example.com/phish"
    );

    await expect(page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/(\?.*)?$/);
    expect(page.url()).not.toContain("evil.example.com");
  });

  test("T2-STOCK-01: Out-of-stock product disables Add-to-Cart on PDP and rejects POST /api/cart", async ({
    page,
  }) => {
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronM3Mini.slug}`);

    await expect(page.getByText("สินค้าหมด").first()).toBeVisible();
    await expect(getAddToCartButton(page)).toBeDisabled();

    await loginAsDemoCustomer(page);
    const oosProduct = await getProductBySlug(
      SEEDED_PRODUCTS.keychronM3Mini.slug
    );
    const res = await page.request.post("/api/cart", {
      data: { productId: oosProduct.id, quantity: 1 },
    });

    expect([400, 409]).toContain(res.status());
    const body = (await res.json()) as ApiErrorEnvelope;
    expect(body.error.code).toBeTruthy();
    expect(body.error.message).toBeTruthy();
  });

  test("T2-STOCK-02: Low-stock product (stock=2) caps quantity selector and rejects excess POST /api/cart", async ({
    page,
  }) => {
    await clearGuestCart(page);
    await page.goto(`/products/${SEEDED_PRODUCTS.edifierMr4.slug}`);

    await expect(page.getByText("ใกล้หมด").first()).toBeVisible();

    const lowStockProduct = await getProductBySlug(
      SEEDED_PRODUCTS.edifierMr4.slug
    );
    const incBtn = getIncrementButton(page.locator("main").first());
    await expect(incBtn).toBeVisible();

    // Bring quantity from 1 -> 2 (the seeded stock limit: 2)
    await incBtn.click();

    // If the increment button is still enabled at stock=2, attempt to exceed stock
    if (await incBtn.isEnabled()) {
      await incBtn.click();
    }

    // Add to cart and assert the UI strictly caps quantity at available stock (2)
    await getAddToCartButton(page).click();
    await expect
      .poll(async () => {
        const items = await readGuestCart(page);
        return (
          items.find((item) => item.productId === lowStockProduct.id)
            ?.quantity ?? 0
        );
      })
      .toBe(lowStockProduct.stock);

    // Clear guest cart before logging in so excess POST /api/cart is tested cleanly
    await clearGuestCart(page);
    await loginAsDemoCustomer(page);
    const excessRes = await page.request.post("/api/cart", {
      data: { productId: lowStockProduct.id, quantity: 5 },
    });

    expect([400, 409]).toContain(excessRes.status());
    const body = (await excessRes.json()) as ApiErrorEnvelope;
    expect(body.error.code).toBeTruthy();
    expect(body.error.message).toBeTruthy();
  });

  test("T2-CART-01: Guest cart merge exceeding stock caps quantity to available stock and returns Thai warnings", async ({
    page,
  }) => {
    await setUserCartItem(
      DEMO_ACCOUNTS.suda.email,
      SEEDED_PRODUCTS.edifierMr4.slug,
      1
    );

    await loginViaUI(
      page,
      DEMO_ACCOUNTS.suda.email,
      DEMO_ACCOUNTS.suda.password
    );
    await expect(page).toHaveURL(/\/(\?.*)?$/);

    const lowStockProduct = await getProductBySlug(
      SEEDED_PRODUCTS.edifierMr4.slug
    );

    const mergeRes = await page.request.post("/api/cart/merge", {
      data: {
        items: [{ productId: lowStockProduct.id, quantity: 3 }],
      },
    });
    expect(mergeRes.status()).toBe(200);

    const merged = (await mergeRes.json()) as {
      items: Array<{ productId: string; quantity: number }>;
      warnings: string[];
    };
    const mergedItem = merged.items.find(
      (item) => item.productId === lowStockProduct.id
    );
    expect(mergedItem).toBeDefined();
    expect(mergedItem?.quantity).toBe(lowStockProduct.stock);
    expect(Array.isArray(merged.warnings)).toBe(true);
    expect(merged.warnings.length).toBeGreaterThan(0);
  });

  test("T2-CART-02: Unauthenticated /api/cart endpoints return 401 with standard error envelope", async ({
    page,
  }) => {
    const product = await getProductBySlug(SEEDED_PRODUCTS.keychronK2Pro.slug);

    const getRes = await page.request.get("/api/cart");
    expect(getRes.status()).toBe(401);
    const getErr = (await getRes.json()) as ApiErrorEnvelope;
    expect(getErr.error.code).toBe("UNAUTHORIZED");

    const postRes = await page.request.post("/api/cart", {
      data: { productId: product.id, quantity: 1 },
    });
    expect(postRes.status()).toBe(401);
    const postErr = (await postRes.json()) as ApiErrorEnvelope;
    expect(postErr.error.code).toBe("UNAUTHORIZED");

    const mergeRes = await page.request.post("/api/cart/merge", {
      data: { items: [{ productId: product.id, quantity: 1 }] },
    });
    expect(mergeRes.status()).toBe(401);
    const mergeErr = (await mergeRes.json()) as ApiErrorEnvelope;
    expect(mergeErr.error.code).toBe("UNAUTHORIZED");
  });

  test("T2-CAT-01: Empty search results render clean Thai empty state with zero product cards", async ({
    page,
  }) => {
    await page.goto("/products?q=ไม่มีสินค้านี้แน่นอนXYZ999");

    await expect(page.locator('main a[href^="/products/"]')).toHaveCount(0);
    await expect(
      page.getByText(/ไม่พบสินค้า|ไม่มีสินค้า/i).first()
    ).toBeVisible();
  });

  test("T2-CAT-02: Price filter extremes return 0 results cleanly without server errors", async ({
    page,
  }) => {
    const highRes = await page.request.get("/api/products?minPrice=999999");
    expect(highRes.status()).toBe(200);
    const highBody = (await highRes.json()) as { products: unknown[] };
    expect(highBody.products).toHaveLength(0);

    const invertedRes = await page.request.get(
      "/api/products?minPrice=10000&maxPrice=100"
    );
    expect([200, 400]).toContain(invertedRes.status());

    await page.goto("/products?minPrice=999999");
    await expect(page.locator('main a[href^="/products/"]')).toHaveCount(0);
  });

  test("T2-PDP-01: Nonexistent product slug returns 404 from API and not-found view on PDP route", async ({
    page,
  }) => {
    const apiRes = await page.request.get(
      "/api/products/nonexistent-gadget-slug-404"
    );
    expect(apiRes.status()).toBe(404);
    const errBody = (await apiRes.json()) as ApiErrorEnvelope;
    expect(errBody.error.code).toBeTruthy();

    const pageRes = await page.goto(
      "/products/nonexistent-gadget-slug-404"
    );
    expect(pageRes?.status()).toBe(404);
  });

  test("T2-GUARD-01: Out-of-scope guardrail (F2.7) confirms zero coupon inputs, review forms, or wishlist buttons", async ({
    page,
  }) => {
    const routesToCheck = [
      "/",
      "/products",
      `/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`,
      "/cart",
    ];

    for (const route of routesToCheck) {
      await page.goto(route);

      await expect(
        page.getByPlaceholder(/คูปอง|โค้ดส่วนลด|coupon|promo/i)
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: /ใช้คูปอง|apply coupon/i })
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: /เขียนรีวิว|ส่งรีวิว|write a review/i })
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: /รายการโปรด|เพิ่มในรายการโปรด|wishlist/i })
      ).toHaveCount(0);
    }
  });

  test("T2-GUARD-02: Out-of-scope guardrail (F2.7) confirms no clothing-style size/variant selectors on PDP", async ({
    page,
  }) => {
    await page.goto(`/products/${SEEDED_PRODUCTS.keychronK2Pro.slug}`);

    await expect(
      page.getByText(/เลือกไซส์|ขนาดเสื้อ|Size S|Size M|Size XL/i)
    ).toHaveCount(0);
  });
});
