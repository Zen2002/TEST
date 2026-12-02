import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  ensureTestDatabaseSchema,
  makeJsonRequest,
  resetTestDatabase,
} from "../helpers/db";
import { GET as getCategories } from "@/app/api/categories/route";
import { GET as getProducts } from "@/app/api/products/route";
import { GET as getProductBySlug } from "@/app/api/products/[slug]/route";

async function seedCatalogFixtures() {
  const catKeyboards = await prisma.category.create({
    data: {
      name: "คีย์บอร์ด",
      slug: "keyboards",
      description: "คีย์บอร์ดเมคานิคอล",
      imageUrl: "/images/products/keychron-k2-pro.svg",
    },
  });

  const catAudio = await prisma.category.create({
    data: {
      name: "หูฟังและลำโพง",
      slug: "audio",
      description: "อุปกรณ์เสียง",
      imageUrl: "/images/products/sony-wh1000xm5.svg",
    },
  });

  const p1 = await prisma.product.create({
    data: {
      name: "Keychron K2 Pro Mechanical",
      slug: "keychron-k2-pro",
      description: "คีย์บอร์ดไร้สาย QMK/VIA สำหรับโต๊ะทำงาน",
      specs: JSON.stringify({ การเชื่อมต่อ: "Bluetooth / USB-C" }),
      price: 3890,
      stock: 15,
      lowStockThreshold: 5,
      imageUrl: "/images/products/keychron-k2-pro.svg",
      featured: true,
      isActive: true,
      categoryId: catKeyboards.id,
      createdAt: new Date("2025-01-01T00:00:00Z"),
    },
  });

  const p2 = await prisma.product.create({
    data: {
      name: "NuPhy Air75 V2",
      slug: "nuphy-air75-v2",
      description: "คีย์บอร์ดโปรไฟล์บางพกพาสะดวก",
      specs: JSON.stringify({ น้ำหนัก: "598g" }),
      price: 4490,
      stock: 3,
      lowStockThreshold: 5,
      imageUrl: "/images/products/nuphy-air75-v2.svg",
      featured: true,
      isActive: true,
      categoryId: catKeyboards.id,
      createdAt: new Date("2025-01-02T00:00:00Z"),
    },
  });

  const p3 = await prisma.product.create({
    data: {
      name: "Sony WH-1000XM5",
      slug: "sony-wh1000xm5",
      description: "หูฟังไร้สายตัดเสียงรบกวนระดับเรือธง",
      specs: JSON.stringify({ แบตเตอรี่: "30 ชั่วโมง" }),
      price: 11990,
      stock: 10,
      lowStockThreshold: 5,
      imageUrl: "/images/products/sony-wh1000xm5.svg",
      featured: false,
      isActive: true,
      categoryId: catAudio.id,
      createdAt: new Date("2025-01-03T00:00:00Z"),
    },
  });

  const pInactive = await prisma.product.create({
    data: {
      name: "Hidden Inactive Keyboard",
      slug: "hidden-inactive-keyboard",
      description: "สินค้าที่ปิดการขายแล้ว",
      specs: "{}",
      price: 1990,
      stock: 5,
      lowStockThreshold: 5,
      imageUrl: "/images/products/keychron-k2-pro.svg",
      featured: true,
      isActive: false,
      categoryId: catKeyboards.id,
      createdAt: new Date("2025-01-04T00:00:00Z"),
    },
  });

  return { catKeyboards, catAudio, p1, p2, p3, pInactive };
}

describe("Catalog APIs (/api/categories, /api/products, /api/products/[slug])", () => {
  beforeAll(() => {
    ensureTestDatabaseSchema();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("GET /api/categories returns categories with active-only product counts", async () => {
    await seedCatalogFixtures();

    const res = await getCategories();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.categories).toHaveLength(2);

    const kb = body.categories.find(
      (c: { slug: string }) => c.slug === "keyboards"
    );
    const audio = body.categories.find(
      (c: { slug: string }) => c.slug === "audio"
    );

    // Excludes pInactive from keyboards count (2 active, 1 inactive)
    expect(kb.productCount).toBe(2);
    expect(kb._count.products).toBe(2);
    expect(audio.productCount).toBe(1);
    expect(audio._count.products).toBe(1);
  });

  it("GET /api/products excludes inactive products and returns valid pagination", async () => {
    await seedCatalogFixtures();

    const res = await getProducts(makeJsonRequest("/api/products", "GET"));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.products).toHaveLength(3);
    expect(
      body.products.every((p: { isActive: boolean }) => p.isActive)
    ).toBe(true);
    expect(body.pagination).toEqual({
      page: 1,
      limit: 12,
      total: 3,
      totalPages: 1,
    });
  });

  it("GET /api/products handles empty/whitespace query parameters cleanly", async () => {
    await seedCatalogFixtures();

    const res = await getProducts(
      makeJsonRequest(
        "/api/products?q=&category=&minPrice=&maxPrice=&featured=&sort=&page=&limit=",
        "GET"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.products).toHaveLength(3);
    expect(body.pagination.total).toBe(3);
  });

  it("GET /api/products supports ASCII case-insensitive and Thai search across name & description", async () => {
    await seedCatalogFixtures();

    // ASCII lowercase
    const resLower = await getProducts(
      makeJsonRequest("/api/products?q=keychron", "GET")
    );
    expect(resLower.status).toBe(200);
    const bodyLower = await resLower.json();
    expect(bodyLower.products).toHaveLength(1);
    expect(bodyLower.products[0].slug).toBe("keychron-k2-pro");

    // ASCII uppercase
    const resUpper = await getProducts(
      makeJsonRequest("/api/products?q=KEYCHRON", "GET")
    );
    expect(resUpper.status).toBe(200);
    const bodyUpper = await resUpper.json();
    expect(bodyUpper.products).toHaveLength(1);
    expect(bodyUpper.products[0].slug).toBe("keychron-k2-pro");

    // Thai substring in description
    const resThai = await getProducts(
      makeJsonRequest(
        `/api/products?q=${encodeURIComponent("คีย์บอร์ด")}`,
        "GET"
      )
    );
    expect(resThai.status).toBe(200);
    const bodyThai = await resThai.json();
    expect(bodyThai.products).toHaveLength(2);
  });

  it("GET /api/products filters by category (slug and id), price range, and featured flag", async () => {
    const { catAudio } = await seedCatalogFixtures();

    // Category by slug
    const bySlug = await getProducts(
      makeJsonRequest("/api/products?category=keyboards", "GET")
    );
    expect((await bySlug.json()).products).toHaveLength(2);

    // Category by id
    const byId = await getProducts(
      makeJsonRequest(`/api/products?category=${catAudio.id}`, "GET")
    );
    const byIdBody = await byId.json();
    expect(byIdBody.products).toHaveLength(1);
    expect(byIdBody.products[0].slug).toBe("sony-wh1000xm5");

    // Price range
    const byPrice = await getProducts(
      makeJsonRequest("/api/products?minPrice=4000&maxPrice=5000", "GET")
    );
    const byPriceBody = await byPrice.json();
    expect(byPriceBody.products).toHaveLength(1);
    expect(byPriceBody.products[0].slug).toBe("nuphy-air75-v2");

    // Featured=true
    const byFeatured = await getProducts(
      makeJsonRequest("/api/products?featured=true", "GET")
    );
    const byFeaturedBody = await byFeatured.json();
    expect(byFeaturedBody.products).toHaveLength(2);
  });

  it("GET /api/products supports sorting and pagination", async () => {
    await seedCatalogFixtures();

    const ascRes = await getProducts(
      makeJsonRequest("/api/products?sort=price_asc", "GET")
    );
    const ascPrices = (await ascRes.json()).products.map(
      (p: { price: number }) => p.price
    );
    expect(ascPrices).toEqual([3890, 4490, 11990]);

    const descRes = await getProducts(
      makeJsonRequest("/api/products?sort=price_desc", "GET")
    );
    const descPrices = (await descRes.json()).products.map(
      (p: { price: number }) => p.price
    );
    expect(descPrices).toEqual([11990, 4490, 3890]);

    const nameRes = await getProducts(
      makeJsonRequest("/api/products?sort=name_asc", "GET")
    );
    const names = (await nameRes.json()).products.map(
      (p: { slug: string }) => p.slug
    );
    expect(names).toEqual([
      "keychron-k2-pro",
      "nuphy-air75-v2",
      "sony-wh1000xm5",
    ]);

    // Pagination
    const page2Res = await getProducts(
      makeJsonRequest("/api/products?sort=price_asc&limit=2&page=2", "GET")
    );
    const page2Body = await page2Res.json();
    expect(page2Body.products).toHaveLength(1);
    expect(page2Body.products[0].slug).toBe("sony-wh1000xm5");
    expect(page2Body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it("GET /api/products returns 400 VALIDATION_ERROR for invalid params or minPrice > maxPrice", async () => {
    await seedCatalogFixtures();

    const invalidRange = await getProducts(
      makeJsonRequest("/api/products?minPrice=5000&maxPrice=2000", "GET")
    );
    expect(invalidRange.status).toBe(400);
    expect((await invalidRange.json()).error.code).toBe("VALIDATION_ERROR");

    const invalidSort = await getProducts(
      makeJsonRequest("/api/products?sort=cheapest", "GET")
    );
    expect(invalidSort.status).toBe(400);
    expect((await invalidSort.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("GET /api/products/[slug] resolves by slug or id and returns 404 for unknown or inactive", async () => {
    const { p1, pInactive } = await seedCatalogFixtures();

    // By slug
    const bySlugRes = await getProductBySlug(
      makeJsonRequest(`/api/products/${p1.slug}`, "GET"),
      { params: Promise.resolve({ slug: p1.slug }) }
    );
    expect(bySlugRes.status).toBe(200);
    expect((await bySlugRes.json()).product.id).toBe(p1.id);

    // By id
    const byIdRes = await getProductBySlug(
      makeJsonRequest(`/api/products/${p1.id}`, "GET"),
      { params: Promise.resolve({ slug: p1.id }) }
    );
    expect(byIdRes.status).toBe(200);
    expect((await byIdRes.json()).product.slug).toBe(p1.slug);

    // Inactive -> 404
    const inactiveRes = await getProductBySlug(
      makeJsonRequest(`/api/products/${pInactive.slug}`, "GET"),
      { params: Promise.resolve({ slug: pInactive.slug }) }
    );
    expect(inactiveRes.status).toBe(404);
    expect((await inactiveRes.json()).error.code).toBe("NOT_FOUND");

    // Unknown -> 404
    const unknownRes = await getProductBySlug(
      makeJsonRequest("/api/products/does-not-exist", "GET"),
      { params: Promise.resolve({ slug: "does-not-exist" }) }
    );
    expect(unknownRes.status).toBe(404);
    expect((await unknownRes.json()).error.code).toBe("NOT_FOUND");
  });
});
