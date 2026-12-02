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
import { GET as getDashboard } from "@/app/api/admin/dashboard/route";
import {
  GET as listAdminProducts,
  POST as createAdminProduct,
} from "@/app/api/admin/products/route";
import {
  PATCH as updateAdminProduct,
  DELETE as deleteAdminProduct,
} from "@/app/api/admin/products/[id]/route";
import { GET as listAdminOrders } from "@/app/api/admin/orders/route";
import {
  GET as getAdminOrder,
  PATCH as updateAdminOrderStatus,
} from "@/app/api/admin/orders/[id]/route";

async function loginAs(role: "ADMIN" | "CUSTOMER", email: string) {
  const password = "Password1234!";
  const user = await createTestUser({
    email,
    password,
    name: role === "ADMIN" ? "แอดมินทดสอบ" : "ลูกค้าทดสอบ",
    role,
  });
  const res = await loginHandler(
    makeJsonRequest("/api/auth/login", "POST", { email, password })
  );
  const cookie = extractSessionCookie(res);
  if (!cookie) throw new Error("Failed to get session cookie");
  return { user, cookie };
}

describe("Admin APIs — Dashboard, Product CRUD & Order Management (M4)", () => {
  beforeAll(() => {
    ensureTestDatabaseSchema();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("enforces RBAC: rejects guests (401) and customers (403) across /api/admin/*", async () => {
    const { cookie: customerCookie } = await loginAs(
      "CUSTOMER",
      "cust@test.th"
    );

    expect(
      (await getDashboard(makeJsonRequest("/api/admin/dashboard", "GET"))).status
    ).toBe(401);
    expect(
      (
        await getDashboard(
          makeJsonRequest("/api/admin/dashboard", "GET", undefined, customerCookie)
        )
      ).status
    ).toBe(403);
    expect(
      (
        await listAdminProducts(
          makeJsonRequest("/api/admin/products", "GET", undefined, customerCookie)
        )
      ).status
    ).toBe(403);
    expect(
      (
        await listAdminOrders(
          makeJsonRequest("/api/admin/orders", "GET", undefined, customerCookie)
        )
      ).status
    ).toBe(403);
  });

  it("computes dashboard KPIs, daily/monthly sales (excluding Cancelled), top products, and low stock alerts", async () => {
    const { cookie: adminCookie } = await loginAs("ADMIN", "admin@test.th");
    const { user: customer } = await loginAs("CUSTOMER", "buyer@test.th");

    const cat = await prisma.category.create({
      data: { name: "คีย์บอร์ด", slug: "keyboards" },
    });

    const pHigh = await prisma.product.create({
      data: {
        name: "Keychron K2 Pro",
        slug: "keychron-k2-pro",
        description: "คีย์บอร์ด",
        price: 4000,
        stock: 20,
        lowStockThreshold: 5,
        imageUrl: "/images/products/keychron-k2-pro.svg",
        categoryId: cat.id,
      },
    });

    const pLow = await prisma.product.create({
      data: {
        name: "NuPhy Air75 V2",
        slug: "nuphy-air75-v2",
        description: "คีย์บอร์ดบางเบา",
        price: 5000,
        stock: 2,
        lowStockThreshold: 5,
        imageUrl: "/images/products/nuphy-air75-v2.svg",
        categoryId: cat.id,
      },
    });

    // Delivered order (included in revenue & top selling)
    await prisma.order.create({
      data: {
        orderNumber: "ORD-TEST-001",
        userId: customer.id,
        status: "Delivered",
        paymentMethod: "PROMPTPAY",
        paymentStatus: "PAID",
        stockDeducted: true,
        shippingName: "สมชาย",
        shippingPhone: "0812345678",
        shippingAddress: "กรุงเทพมหานคร 10110",
        subtotal: 8000,
        total: 8000,
        items: {
          create: [
            {
              productId: pHigh.id,
              productName: pHigh.name,
              productImage: pHigh.imageUrl,
              unitPrice: 4000,
              quantity: 2,
            },
          ],
        },
      },
    });

    // Cancelled order (MUST be excluded from revenue & top selling)
    await prisma.order.create({
      data: {
        orderNumber: "ORD-TEST-002",
        userId: customer.id,
        status: "Cancelled",
        paymentMethod: "PROMPTPAY",
        paymentStatus: "REFUNDED",
        stockDeducted: false,
        shippingName: "สมชาย",
        shippingPhone: "0812345678",
        shippingAddress: "กรุงเทพมหานคร 10110",
        subtotal: 15000,
        total: 15000,
        items: {
          create: [
            {
              productId: pLow.id,
              productName: pLow.name,
              productImage: pLow.imageUrl,
              unitPrice: 5000,
              quantity: 3,
            },
          ],
        },
      },
    });

    const res = await getDashboard(
      makeJsonRequest(
        "/api/admin/dashboard?days=14&months=6",
        "GET",
        undefined,
        adminCookie
      )
    );
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.kpis.totalRevenue).toBe(8000);
    expect(data.kpis.totalOrders).toBe(1);
    expect(data.kpis.allOrdersCount).toBe(2);
    expect(data.kpis.lowStockCount).toBe(1);
    expect(data.dailySales).toHaveLength(14);
    expect(data.monthlySales).toHaveLength(6);
    expect(data.topProducts).toHaveLength(1);
    expect(data.topProducts[0].productName).toBe("Keychron K2 Pro");
    expect(data.topProducts[0].unitsSold).toBe(2);
    expect(data.lowStockProducts[0].slug).toBe("nuphy-air75-v2");
  });

  it("supports Product CRUD with hard-delete for unreferenced products and soft-delete for ordered products", async () => {
    const { cookie: adminCookie } = await loginAs("ADMIN", "admin2@test.th");
    const { user: customer } = await loginAs("CUSTOMER", "buyer2@test.th");
    const cat = await prisma.category.create({
      data: { name: "อุปกรณ์ตั้งโต๊ะ", slug: "desk-accessories" },
    });

    // Create product
    const createRes = await createAdminProduct(
      makeJsonRequest(
        "/api/admin/products",
        "POST",
        {
          name: "Desk Lamp Pro",
          description: "โคมไฟตั้งโต๊ะมินิมอล",
          specs: { กำลังไฟ: "15W" },
          price: 1590,
          stock: 12,
          lowStockThreshold: 5,
          imageUrl: "/images/products/benq-screenbar-halo.svg",
          featured: true,
          categoryId: cat.id,
        },
        adminCookie
      )
    );
    expect(createRes.status).toBe(201);
    const { product } = await createRes.json();
    expect(product.slug).toBe("desk-lamp-pro");

    // Update product stock & price
    const patchRes = await updateAdminProduct(
      makeJsonRequest(
        `/api/admin/products/${product.id}`,
        "PATCH",
        { price: 1790, stock: 8 },
        adminCookie
      ),
      { params: Promise.resolve({ id: product.id }) }
    );
    expect(patchRes.status).toBe(200);
    const updated = await patchRes.json();
    expect(updated.product.price).toBe(1790);
    expect(updated.product.stock).toBe(8);

    // Hard delete unreferenced product
    const hardDelRes = await deleteAdminProduct(
      makeJsonRequest(
        `/api/admin/products/${product.id}`,
        "DELETE",
        undefined,
        adminCookie
      ),
      { params: Promise.resolve({ id: product.id }) }
    );
    expect(hardDelRes.status).toBe(200);
    expect((await hardDelRes.json()).mode).toBe("hard");
    expect(
      await prisma.product.findUnique({ where: { id: product.id } })
    ).toBeNull();

    // Create product referenced by an OrderItem -> must soft-delete
    const orderedProd = await prisma.product.create({
      data: {
        name: "Ordered Gadget",
        slug: "ordered-gadget",
        description: "สินค้าที่มีประวัติออเดอร์",
        price: 990,
        stock: 5,
        imageUrl: "/images/products/orbitkey-desk-mat.svg",
        categoryId: cat.id,
      },
    });
    await prisma.order.create({
      data: {
        orderNumber: "ORD-REF-001",
        userId: customer.id,
        status: "Paid",
        paymentMethod: "PROMPTPAY",
        paymentStatus: "PAID",
        stockDeducted: true,
        shippingName: "ลูกค้า",
        shippingPhone: "0812345678",
        shippingAddress: "กรุงเทพมหานคร 10110",
        subtotal: 990,
        total: 990,
        items: {
          create: [
            {
              productId: orderedProd.id,
              productName: orderedProd.name,
              productImage: orderedProd.imageUrl,
              unitPrice: 990,
              quantity: 1,
            },
          ],
        },
      },
    });

    const softDelRes = await deleteAdminProduct(
      makeJsonRequest(
        `/api/admin/products/${orderedProd.id}`,
        "DELETE",
        undefined,
        adminCookie
      ),
      { params: Promise.resolve({ id: orderedProd.id }) }
    );
    expect(softDelRes.status).toBe(200);
    expect((await softDelRes.json()).mode).toBe("soft");

    const softDeleted = await prisma.product.findUniqueOrThrow({
      where: { id: orderedProd.id },
    });
    expect(softDeleted.isActive).toBe(false);
  });

  it("enforces order state machine and atomic cancel restock + REFUNDED status", async () => {
    const { cookie: adminCookie } = await loginAs("ADMIN", "admin3@test.th");
    const { user: customer } = await loginAs("CUSTOMER", "buyer3@test.th");
    const cat = await prisma.category.create({
      data: { name: "หูฟัง", slug: "audio" },
    });
    const prod = await prisma.product.create({
      data: {
        name: "Sony WH-1000XM5",
        slug: "sony-wh1000xm5",
        description: "หูฟัง ANC",
        price: 11990,
        stock: 3,
        imageUrl: "/images/products/sony-wh1000xm5.svg",
        categoryId: cat.id,
      },
    });

    const order = await prisma.order.create({
      data: {
        orderNumber: "ORD-ADM-001",
        userId: customer.id,
        status: "Paid",
        paymentMethod: "PROMPTPAY",
        paymentStatus: "PAID",
        stockDeducted: true,
        shippingName: "สมชาย",
        shippingPhone: "0812345678",
        shippingAddress: "กรุงเทพมหานคร 10110",
        subtotal: 23980,
        total: 23980,
        items: {
          create: [
            {
              productId: prod.id,
              productName: prod.name,
              productImage: prod.imageUrl,
              unitPrice: 11990,
              quantity: 2,
            },
          ],
        },
      },
    });

    // Invalid jump Paid -> Delivered rejected
    const invalidRes = await updateAdminOrderStatus(
      makeJsonRequest(
        `/api/admin/orders/${order.id}`,
        "PATCH",
        { status: "Delivered" },
        adminCookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(invalidRes.status).toBe(409);

    // Valid Paid -> Processing
    const procRes = await updateAdminOrderStatus(
      makeJsonRequest(
        `/api/admin/orders/${order.id}`,
        "PATCH",
        { status: "Processing" },
        adminCookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(procRes.status).toBe(200);
    expect((await procRes.json()).order.status).toBe("Processing");

    // Admin cancels Processing order -> status=Cancelled, paymentStatus=REFUNDED, stock 3 -> 5
    const cancelRes = await updateAdminOrderStatus(
      makeJsonRequest(
        `/api/admin/orders/${order.id}`,
        "PATCH",
        { status: "Cancelled" },
        adminCookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(cancelRes.status).toBe(200);
    const cancelled = await cancelRes.json();
    expect(cancelled.order.status).toBe("Cancelled");
    expect(cancelled.order.paymentStatus).toBe("REFUNDED");
    expect(cancelled.order.stockDeducted).toBe(false);

    const restocked = await prisma.product.findUniqueOrThrow({
      where: { id: prod.id },
    });
    expect(restocked.stock).toBe(5);

    // GET /api/admin/orders/[id] returns updated order
    const getRes = await getAdminOrder(
      makeJsonRequest(
        `/api/admin/orders/${order.id}`,
        "GET",
        undefined,
        adminCookie
      ),
      { params: Promise.resolve({ id: order.id }) }
    );
    expect(getRes.status).toBe(200);
  });
});
