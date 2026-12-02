import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  createTestUser,
  ensureTestDatabaseSchema,
  extractSessionCookie,
  makeJsonRequest,
  resetTestDatabase,
} from "../helpers/db";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { GET as getCart, POST as addToCart } from "@/app/api/cart/route";
import {
  PATCH as updateCartItem,
  DELETE as deleteCartItem,
} from "@/app/api/cart/[productId]/route";
import { POST as mergeCart } from "@/app/api/cart/merge/route";

async function createLoggedInCustomer(email = "cart-user@test.th") {
  const password = "Customer1234!";
  const user = await createTestUser({
    email,
    password,
    name: "ลูกค้าทดสอบ",
    role: "CUSTOMER",
  });
  const loginRes = await loginHandler(
    makeJsonRequest("/api/auth/login", "POST", { email, password })
  );
  const cookie = extractSessionCookie(loginRes);
  if (!cookie) throw new Error("Failed to obtain test session cookie");
  return { user, cookie };
}

async function seedCartProducts() {
  const category = await prisma.category.create({
    data: {
      name: "คีย์บอร์ด",
      slug: "keyboards",
    },
  });

  const inStock = await prisma.product.create({
    data: {
      name: "Keychron K2 Pro",
      slug: "keychron-k2-pro",
      description: "คีย์บอร์ดไร้สาย",
      specs: "{}",
      price: 3890,
      stock: 5,
      lowStockThreshold: 5,
      imageUrl: "/images/products/keychron-k2-pro.svg",
      isActive: true,
      categoryId: category.id,
    },
  });

  const secondProduct = await prisma.product.create({
    data: {
      name: "Anker 100W GaN",
      slug: "anker-100w-gan",
      description: "หัวชาร์จเร็ว",
      specs: "{}",
      price: 2290,
      stock: 10,
      lowStockThreshold: 5,
      imageUrl: "/images/products/anker-prime-100w-gan.svg",
      isActive: true,
      categoryId: category.id,
    },
  });

  const outOfStock = await prisma.product.create({
    data: {
      name: "Keychron M3 Mini",
      slug: "keychron-m3-mini",
      description: "เมาส์ไร้สาย",
      specs: "{}",
      price: 1990,
      stock: 0,
      lowStockThreshold: 5,
      imageUrl: "/images/products/keychron-m3-mini.svg",
      isActive: true,
      categoryId: category.id,
    },
  });

  const inactive = await prisma.product.create({
    data: {
      name: "Discontinued Gadget",
      slug: "discontinued-gadget",
      description: "เลิกจำหน่าย",
      specs: "{}",
      price: 990,
      stock: 10,
      lowStockThreshold: 5,
      imageUrl: "/images/products/keychron-k2-pro.svg",
      isActive: false,
      categoryId: category.id,
    },
  });

  return { inStock, secondProduct, outOfStock, inactive };
}

describe("Cart APIs (/api/cart, /api/cart/[productId], /api/cart/merge)", () => {
  beforeAll(() => {
    ensureTestDatabaseSchema();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("returns 401 UNAUTHORIZED on all 5 cart endpoints when unauthenticated", async () => {
    const getRes = await getCart(makeJsonRequest("/api/cart", "GET"));
    expect(getRes.status).toBe(401);
    expect((await getRes.json()).error.code).toBe("UNAUTHORIZED");

    const postRes = await addToCart(
      makeJsonRequest("/api/cart", "POST", { productId: "p1", quantity: 1 })
    );
    expect(postRes.status).toBe(401);

    const patchRes = await updateCartItem(
      makeJsonRequest("/api/cart/p1", "PATCH", { quantity: 2 }),
      { params: Promise.resolve({ productId: "p1" }) }
    );
    expect(patchRes.status).toBe(401);

    const delRes = await deleteCartItem(
      makeJsonRequest("/api/cart/p1", "DELETE"),
      { params: Promise.resolve({ productId: "p1" }) }
    );
    expect(delRes.status).toBe(401);

    const mergeRes = await mergeCart(
      makeJsonRequest("/api/cart/merge", "POST", { items: [] })
    );
    expect(mergeRes.status).toBe(401);
  });

  it("supports full cart CRUD (POST, GET, PATCH, DELETE) with accurate totals and user isolation", async () => {
    const { cookie: cookieA } = await createLoggedInCustomer("a@test.th");
    const { cookie: cookieB } = await createLoggedInCustomer("b@test.th");
    const { inStock, secondProduct } = await seedCartProducts();

    // Add item 1 (qty 2)
    const add1 = await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: inStock.id, quantity: 2 },
        cookieA
      )
    );
    expect(add1.status).toBe(200);
    const body1 = await add1.json();
    expect(body1.itemCount).toBe(2);
    expect(body1.subtotal).toBe(3890 * 2);

    // Add same item again (qty 1 -> total 3)
    const addAgain = await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: inStock.id, quantity: 1 },
        cookieA
      )
    );
    expect(addAgain.status).toBe(200);
    const bodyAgain = await addAgain.json();
    expect(bodyAgain.itemCount).toBe(3);
    expect(bodyAgain.subtotal).toBe(3890 * 3);

    // Add second product (qty 1)
    const add2 = await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: secondProduct.id, quantity: 1 },
        cookieA
      )
    );
    expect(add2.status).toBe(200);
    const body2 = await add2.json();
    expect(body2.items).toHaveLength(2);
    expect(body2.itemCount).toBe(4);
    expect(body2.subtotal).toBe(3890 * 3 + 2290);

    // User B cannot see User A's cart
    const cartB = await getCart(makeJsonRequest("/api/cart", "GET", undefined, cookieB));
    expect((await cartB.json()).items).toHaveLength(0);

    // PATCH quantity to 4
    const patchRes = await updateCartItem(
      makeJsonRequest(`/api/cart/${inStock.id}`, "PATCH", { quantity: 4 }, cookieA),
      { params: Promise.resolve({ productId: inStock.id }) }
    );
    expect(patchRes.status).toBe(200);
    const patchBody = await patchRes.json();
    expect(patchBody.itemCount).toBe(5);
    expect(patchBody.subtotal).toBe(3890 * 4 + 2290);

    // PATCH quantity to 0 removes item
    const zeroRes = await updateCartItem(
      makeJsonRequest(`/api/cart/${secondProduct.id}`, "PATCH", { quantity: 0 }, cookieA),
      { params: Promise.resolve({ productId: secondProduct.id }) }
    );
    expect(zeroRes.status).toBe(200);
    const zeroBody = await zeroRes.json();
    expect(zeroBody.items).toHaveLength(1);
    expect(zeroBody.subtotal).toBe(3890 * 4);

    // DELETE item
    const delRes = await deleteCartItem(
      makeJsonRequest(`/api/cart/${inStock.id}`, "DELETE", undefined, cookieA),
      { params: Promise.resolve({ productId: inStock.id }) }
    );
    expect(delRes.status).toBe(200);
    const delBody = await delRes.json();
    expect(delBody.items).toHaveLength(0);
    expect(delBody.subtotal).toBe(0);
    expect(delBody.itemCount).toBe(0);

    // Idempotent DELETE on missing item
    const delAgain = await deleteCartItem(
      makeJsonRequest(`/api/cart/${inStock.id}`, "DELETE", undefined, cookieA),
      { params: Promise.resolve({ productId: inStock.id }) }
    );
    expect(delAgain.status).toBe(200);
  });

  it("enforces stock limits, out-of-stock, inactive, and validation errors on POST/PATCH", async () => {
    const { cookie } = await createLoggedInCustomer();
    const { inStock, outOfStock, inactive } = await seedCartProducts();

    // Out-of-stock -> 409 OUT_OF_STOCK
    const oosRes = await addToCart(
      makeJsonRequest("/api/cart", "POST", { productId: outOfStock.id, quantity: 1 }, cookie)
    );
    expect(oosRes.status).toBe(409);
    expect((await oosRes.json()).error.code).toBe("OUT_OF_STOCK");

    // Inactive -> 404 NOT_FOUND
    const inactiveRes = await addToCart(
      makeJsonRequest("/api/cart", "POST", { productId: inactive.id, quantity: 1 }, cookie)
    );
    expect(inactiveRes.status).toBe(404);
    expect((await inactiveRes.json()).error.code).toBe("NOT_FOUND");

    // Exceeds stock (stock = 5, request = 6) -> 409 INSUFFICIENT_STOCK
    const overStockRes = await addToCart(
      makeJsonRequest("/api/cart", "POST", { productId: inStock.id, quantity: 6 }, cookie)
    );
    expect(overStockRes.status).toBe(409);
    expect((await overStockRes.json()).error.code).toBe("INSUFFICIENT_STOCK");

    // Add 4, then add 2 more -> cumulative 6 > 5 -> 409 INSUFFICIENT_STOCK
    await addToCart(
      makeJsonRequest("/api/cart", "POST", { productId: inStock.id, quantity: 4 }, cookie)
    );
    const cumulativeOver = await addToCart(
      makeJsonRequest("/api/cart", "POST", { productId: inStock.id, quantity: 2 }, cookie)
    );
    expect(cumulativeOver.status).toBe(409);
    expect((await cumulativeOver.json()).error.code).toBe("INSUFFICIENT_STOCK");

    // PATCH exceeding stock -> 409 INSUFFICIENT_STOCK
    const patchOver = await updateCartItem(
      makeJsonRequest(`/api/cart/${inStock.id}`, "PATCH", { quantity: 6 }, cookie),
      { params: Promise.resolve({ productId: inStock.id }) }
    );
    expect(patchOver.status).toBe(409);
    expect((await patchOver.json()).error.code).toBe("INSUFFICIENT_STOCK");

    // Validation error on negative qty
    const badQty = await updateCartItem(
      makeJsonRequest(`/api/cart/${inStock.id}`, "PATCH", { quantity: -1 }, cookie),
      { params: Promise.resolve({ productId: inStock.id }) }
    );
    expect(badQty.status).toBe(400);
    expect((await badQty.json()).error.code).toBe("VALIDATION_ERROR");

    // GET filters out products deactivated after being added
    await prisma.product.update({
      where: { id: inStock.id },
      data: { isActive: false },
    });
    const afterDeactivate = await getCart(
      makeJsonRequest("/api/cart", "GET", undefined, cookie)
    );
    const afterBody = await afterDeactivate.json();
    expect(afterBody.items).toHaveLength(0);
    expect(afterBody.subtotal).toBe(0);
  });

  it("POST /api/cart/merge combines with DB cart, caps at stock, and emits Thai warnings", async () => {
    const { cookie } = await createLoggedInCustomer();
    const { inStock, secondProduct, outOfStock, inactive } =
      await seedCartProducts();

    // Seed existing DB cart: 3 of inStock (stock = 5)
    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: inStock.id, quantity: 3 },
        cookie
      )
    );

    // Guest cart has:
    // - inStock: qty 2 + duplicate entry qty 2 (= 4 guest + 3 DB = 7 -> capped to 5 with warning)
    // - secondProduct: qty 2 (within stock 10 -> no warning)
    // - outOfStock: qty 1 (skipped with warning)
    // - inactive: qty 1 (skipped with warning)
    // - unknown-id: qty 1 (skipped with warning)
    const mergeRes = await mergeCart(
      makeJsonRequest(
        "/api/cart/merge",
        "POST",
        {
          items: [
            { productId: inStock.id, quantity: 2 },
            { productId: inStock.id, quantity: 2 },
            { productId: secondProduct.id, quantity: 2 },
            { productId: outOfStock.id, quantity: 1 },
            { productId: inactive.id, quantity: 1 },
            { productId: "non-existent-id", quantity: 1 },
          ],
        },
        cookie
      )
    );

    expect(mergeRes.status).toBe(200);
    const body = await mergeRes.json();

    expect(body.items).toHaveLength(2);
    const mergedInStock = body.items.find(
      (i: { productId: string }) => i.productId === inStock.id
    );
    const mergedSecond = body.items.find(
      (i: { productId: string }) => i.productId === secondProduct.id
    );

    expect(mergedInStock.quantity).toBe(5);
    expect(mergedSecond.quantity).toBe(2);
    expect(body.itemCount).toBe(7);
    expect(body.subtotal).toBe(3890 * 5 + 2290 * 2);

    // 4 warnings: capped inStock, skipped outOfStock, skipped inactive, skipped unknown
    expect(body.warnings).toHaveLength(4);
    expect(
      body.warnings.some(
        (w: string) => w.includes("Keychron K2 Pro") && w.includes("5")
      )
    ).toBe(true);
    expect(
      body.warnings.some(
        (w: string) => w.includes("Keychron M3 Mini") && w.includes("หมดสต็อก")
      )
    ).toBe(true);
    expect(
      body.warnings.some((w: string) => w.includes("ไม่พร้อมจำหน่าย"))
    ).toBe(true);
  });

  it("POST /api/cart/merge with empty items returns existing DB cart with empty warnings", async () => {
    const { cookie } = await createLoggedInCustomer();
    const { secondProduct } = await seedCartProducts();

    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: secondProduct.id, quantity: 2 },
        cookie
      )
    );

    const mergeRes = await mergeCart(
      makeJsonRequest("/api/cart/merge", "POST", { items: [] }, cookie)
    );
    expect(mergeRes.status).toBe(200);
    const body = await mergeRes.json();
    expect(body.items).toHaveLength(1);
    expect(body.itemCount).toBe(2);
    expect(body.warnings).toEqual([]);
  });
});
