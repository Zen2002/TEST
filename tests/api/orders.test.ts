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
import { POST as addToCart } from "@/app/api/cart/route";
import { GET as listOrders, POST as createOrder } from "@/app/api/orders/route";
import { GET as getOrder } from "@/app/api/orders/[id]/route";
import { POST as payOrder } from "@/app/api/orders/[id]/pay/route";
import { POST as cancelOrder } from "@/app/api/orders/[id]/cancel/route";

async function createLoggedInUser(
  email: string,
  role: "CUSTOMER" | "ADMIN" = "CUSTOMER",
  name = "ลูกค้าทดสอบ"
) {
  const password = "Customer1234!";
  const user = await createTestUser({ email, password, name, role });
  const loginRes = await loginHandler(
    makeJsonRequest("/api/auth/login", "POST", { email, password })
  );
  const cookie = extractSessionCookie(loginRes);
  if (!cookie) throw new Error("Failed to obtain session cookie");
  return { user, cookie };
}

async function seedProducts(stockA = 5, stockB = 3) {
  const category = await prisma.category.create({
    data: { name: "คีย์บอร์ด", slug: "keyboards" },
  });

  const productA = await prisma.product.create({
    data: {
      name: "Keychron K2 Pro",
      slug: "keychron-k2-pro",
      description: "คีย์บอร์ดไร้สาย",
      specs: "{}",
      price: 3890,
      stock: stockA,
      lowStockThreshold: 5,
      imageUrl: "/images/products/keychron-k2-pro.svg",
      isActive: true,
      categoryId: category.id,
    },
  });

  const productB = await prisma.product.create({
    data: {
      name: "Anker 100W GaN",
      slug: "anker-100w-gan",
      description: "หัวชาร์จเร็ว",
      specs: "{}",
      price: 2290,
      stock: stockB,
      lowStockThreshold: 5,
      imageUrl: "/images/products/anker-prime-100w-gan.svg",
      isActive: true,
      categoryId: category.id,
    },
  });

  return { productA, productB };
}

const VALID_SHIPPING = {
  shippingName: "สมชาย ใจดี",
  shippingPhone: "081-234-5678",
  shippingAddress: "123/45 ถนนสุขุมวิท แขวงคลองตัน เขตคลองเตย กรุงเทพมหานคร 10110",
};

describe("Order, Checkout & Mock Payment APIs (M3)", () => {
  beforeAll(() => {
    ensureTestDatabaseSchema();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("rejects unauthenticated requests and empty-cart checkout", async () => {
    const unauthRes = await createOrder(
      makeJsonRequest("/api/orders", "POST", {
        ...VALID_SHIPPING,
        paymentMethod: "PROMPTPAY",
      })
    );
    expect(unauthRes.status).toBe(401);

    const { cookie } = await createLoggedInUser("empty-cart@test.th");
    const emptyRes = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "PROMPTPAY" },
        cookie
      )
    );
    expect(emptyRes.status).toBe(400);
    const body = await emptyRes.json();
    expect(body.error.code).toBe("EMPTY_CART");
  });

  it("handles COD checkout with immediate atomic stock deduction, cart clear, and cancel restock", async () => {
    const { cookie } = await createLoggedInUser("cod-user@test.th");
    const { productA } = await seedProducts(5, 3);

    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: productA.id, quantity: 2 },
        cookie
      )
    );

    const createRes = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "COD" },
        cookie
      )
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    expect(created.requiresPaymentSimulation).toBe(false);
    expect(created.order.status).toBe("Pending");
    expect(created.order.paymentMethod).toBe("COD");
    expect(created.order.paymentStatus).toBe("UNPAID");
    expect(created.order.stockDeducted).toBe(true);
    expect(created.order.total).toBe(3890 * 2);

    // Stock immediately deducted from 5 -> 3
    const afterCheckout = await prisma.product.findUniqueOrThrow({
      where: { id: productA.id },
    });
    expect(afterCheckout.stock).toBe(3);

    // Cart cleared
    const cartCount = await prisma.cartItem.count();
    expect(cartCount).toBe(0);

    // Online payment simulation rejected for COD
    const payRes = await payOrder(
      makeJsonRequest(
        `/api/orders/${created.order.id}/pay`,
        "POST",
        { outcome: "SUCCESS" },
        cookie
      ),
      { params: Promise.resolve({ id: created.order.id }) }
    );
    expect(payRes.status).toBe(400);

    // Cancelling COD order restores stock 3 -> 5
    const cancelRes = await cancelOrder(
      makeJsonRequest(
        `/api/orders/${created.order.id}/cancel`,
        "POST",
        undefined,
        cookie
      ),
      { params: Promise.resolve({ id: created.order.id }) }
    );
    expect(cancelRes.status).toBe(200);
    const cancelled = await cancelRes.json();
    expect(cancelled.order.status).toBe("Cancelled");
    expect(cancelled.order.stockDeducted).toBe(false);

    const afterCancel = await prisma.product.findUniqueOrThrow({
      where: { id: productA.id },
    });
    expect(afterCancel.stock).toBe(5);

    // Double cancel returns 409 and does NOT double-restock
    const doubleCancelRes = await cancelOrder(
      makeJsonRequest(
        `/api/orders/${created.order.id}/cancel`,
        "POST",
        undefined,
        cookie
      ),
      { params: Promise.resolve({ id: created.order.id }) }
    );
    expect(doubleCancelRes.status).toBe(409);
    const afterDoubleCancel = await prisma.product.findUniqueOrThrow({
      where: { id: productA.id },
    });
    expect(afterDoubleCancel.stock).toBe(5);
  });

  it("handles PromptPay checkout -> FAILURE (no stock deduction) -> retry SUCCESS (deducts stock) -> blocks double-pay & customer cancel", async () => {
    const { cookie } = await createLoggedInUser("pp-user@test.th");
    const { productA } = await seedProducts(4, 3);

    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: productA.id, quantity: 2 },
        cookie
      )
    );

    const createRes = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "PROMPTPAY" },
        cookie
      )
    );
    expect(createRes.status).toBe(201);
    const { order, requiresPaymentSimulation } = await createRes.json();
    expect(requiresPaymentSimulation).toBe(true);
    expect(order.stockDeducted).toBe(false);

    // Stock untouched before payment
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: productA.id } }))
        .stock
    ).toBe(4);

    // Simulate FAILURE
    const failRes = await payOrder(
      makeJsonRequest(
        `/api/orders/${order.id}/pay`,
        "POST",
        { outcome: "FAILURE" },
        cookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(failRes.status).toBe(200);
    const failed = await failRes.json();
    expect(failed.order.status).toBe("Pending");
    expect(failed.order.paymentStatus).toBe("FAILED");
    expect(failed.order.stockDeducted).toBe(false);
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: productA.id } }))
        .stock
    ).toBe(4);

    // Retry with SUCCESS
    const successRes = await payOrder(
      makeJsonRequest(
        `/api/orders/${order.id}/pay`,
        "POST",
        { outcome: "SUCCESS" },
        cookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(successRes.status).toBe(200);
    const paid = await successRes.json();
    expect(paid.order.status).toBe("Paid");
    expect(paid.order.paymentStatus).toBe("PAID");
    expect(paid.order.stockDeducted).toBe(true);
    expect(paid.order.paidAt).toBeTruthy();

    // Stock deducted 4 -> 2
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: productA.id } }))
        .stock
    ).toBe(2);

    // Double pay blocked
    const secondPayRes = await payOrder(
      makeJsonRequest(
        `/api/orders/${order.id}/pay`,
        "POST",
        { outcome: "SUCCESS" },
        cookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(secondPayRes.status).toBe(409);
    expect(
      (await prisma.product.findUniqueOrThrow({ where: { id: productA.id } }))
        .stock
    ).toBe(2);

    // Customer cannot cancel Paid order
    const cancelPaidRes = await cancelOrder(
      makeJsonRequest(`/api/orders/${order.id}/cancel`, "POST", undefined, cookie),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(cancelPaidRes.status).toBe(409);
  });

  it("cancelling an unpaid PromptPay order does NOT phantom-restock", async () => {
    const { cookie } = await createLoggedInUser("no-phantom@test.th");
    const { productA } = await seedProducts(5, 3);

    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: productA.id, quantity: 2 },
        cookie
      )
    );

    const createRes = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "PROMPTPAY" },
        cookie
      )
    );
    const { order } = await createRes.json();

    const cancelRes = await cancelOrder(
      makeJsonRequest(`/api/orders/${order.id}/cancel`, "POST", undefined, cookie),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(cancelRes.status).toBe(200);

    // Stock must remain 5 (not 7!)
    const productAfter = await prisma.product.findUniqueOrThrow({
      where: { id: productA.id },
    });
    expect(productAfter.stock).toBe(5);
  });

  it("prevents negative stock under concurrent payment attempts for the last item", async () => {
    const user1 = await createLoggedInUser("race1@test.th");
    const user2 = await createLoggedInUser("race2@test.th");
    const { productA } = await seedProducts(1, 3);

    // Both users add the last 1 unit to their carts and create Pending PromptPay orders
    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: productA.id, quantity: 1 },
        user1.cookie
      )
    );
    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: productA.id, quantity: 1 },
        user2.cookie
      )
    );

    const order1Res = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "PROMPTPAY" },
        user1.cookie
      )
    );
    const order2Res = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "PROMPTPAY" },
        user2.cookie
      )
    );
    const { order: order1 } = await order1Res.json();
    const { order: order2 } = await order2Res.json();

    // Concurrent payment simulation
    const [res1, res2] = await Promise.all([
      payOrder(
        makeJsonRequest(
          `/api/orders/${order1.id}/pay`,
          "POST",
          { outcome: "SUCCESS" },
          user1.cookie
        ),
        { params: Promise.resolve({ id: order1.id }) }
      ),
      payOrder(
        makeJsonRequest(
          `/api/orders/${order2.id}/pay`,
          "POST",
          { outcome: "SUCCESS" },
          user2.cookie
        ),
        { params: Promise.resolve({ id: order2.id }) }
      ),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const finalProduct = await prisma.product.findUniqueOrThrow({
      where: { id: productA.id },
    });
    expect(finalProduct.stock).toBe(0);
  });

  it("enforces IDOR protection on GET, pay, and cancel while allowing Admin GET and user order listing", async () => {
    const owner = await createLoggedInUser("owner@test.th", "CUSTOMER");
    const other = await createLoggedInUser("other@test.th", "CUSTOMER");
    const admin = await createLoggedInUser("admin@test.th", "ADMIN");
    const { productA } = await seedProducts(5, 3);

    await addToCart(
      makeJsonRequest(
        "/api/cart",
        "POST",
        { productId: productA.id, quantity: 1 },
        owner.cookie
      )
    );

    const createRes = await createOrder(
      makeJsonRequest(
        "/api/orders",
        "POST",
        { ...VALID_SHIPPING, paymentMethod: "CREDIT_CARD" },
        owner.cookie
      )
    );
    const { order } = await createRes.json();

    // Other customer gets 403 on GET, pay, cancel
    const otherGet = await getOrder(
      makeJsonRequest(`/api/orders/${order.id}`, "GET", undefined, other.cookie),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(otherGet.status).toBe(403);

    const otherPay = await payOrder(
      makeJsonRequest(
        `/api/orders/${order.id}/pay`,
        "POST",
        { outcome: "SUCCESS" },
        other.cookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(otherPay.status).toBe(403);

    const otherCancel = await cancelOrder(
      makeJsonRequest(
        `/api/orders/${order.id}/cancel`,
        "POST",
        undefined,
        other.cookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(otherCancel.status).toBe(403);

    // Owner sees their order in GET /api/orders, other sees empty list
    const ownerListRes = await listOrders(
      makeJsonRequest("/api/orders", "GET", undefined, owner.cookie)
    );
    const ownerList = await ownerListRes.json();
    expect(ownerList.orders).toHaveLength(1);

    const otherListRes = await listOrders(
      makeJsonRequest("/api/orders", "GET", undefined, other.cookie)
    );
    const otherList = await otherListRes.json();
    expect(otherList.orders).toHaveLength(0);

    // Admin can GET owner's order
    const adminGet = await getOrder(
      makeJsonRequest(`/api/orders/${order.id}`, "GET", undefined, admin.cookie),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(adminGet.status).toBe(200);
  });
});
