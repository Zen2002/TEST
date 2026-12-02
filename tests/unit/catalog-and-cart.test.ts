import { describe, expect, it } from "vitest";
import {
  buildProductOrderBy,
  buildProductWhere,
  extractProductQueryRaw,
  normalizeQueryParam,
} from "@/lib/catalog";
import {
  addToCartSchema,
  mergeCartSchema,
  updateCartItemSchema,
} from "@/lib/validators";

describe("Catalog query helpers", () => {
  it("normalizes null, empty, and whitespace strings to undefined", () => {
    expect(normalizeQueryParam(null)).toBeUndefined();
    expect(normalizeQueryParam(undefined)).toBeUndefined();
    expect(normalizeQueryParam("")).toBeUndefined();
    expect(normalizeQueryParam("   ")).toBeUndefined();
    expect(normalizeQueryParam(["  keyboards  ", "audio"])).toBe("keyboards");
  });

  it("extracts URLSearchParams cleanly without leaking empty strings", () => {
    const sp = new URLSearchParams(
      "q=&category=keyboards&minPrice=1000&maxPrice=%20%20&sort=price_asc&page="
    );
    expect(extractProductQueryRaw(sp)).toEqual({
      q: undefined,
      category: "keyboards",
      minPrice: "1000",
      maxPrice: undefined,
      featured: undefined,
      sort: "price_asc",
      page: undefined,
      limit: undefined,
    });
  });

  it("builds SQLite-safe product where clauses (without mode: insensitive)", () => {
    const where = buildProductWhere({
      q: "keychron",
      category: "keyboards",
      minPrice: 1000,
      maxPrice: 5000,
      featured: "true",
    });

    expect(where).toEqual({
      isActive: true,
      OR: [
        { name: { contains: "keychron" } },
        { description: { contains: "keychron" } },
      ],
      category: {
        OR: [{ slug: "keyboards" }, { id: "keyboards" }],
      },
      price: { gte: 1000, lte: 5000 },
      featured: true,
    });
  });

  it("builds deterministic orderBy clauses for all sort modes", () => {
    expect(buildProductOrderBy("newest")).toEqual([
      { createdAt: "desc" },
      { id: "asc" },
    ]);
    expect(buildProductOrderBy("price_asc")).toEqual([
      { price: "asc" },
      { id: "asc" },
    ]);
    expect(buildProductOrderBy("price_desc")).toEqual([
      { price: "desc" },
      { id: "asc" },
    ]);
    expect(buildProductOrderBy("name_asc")).toEqual([
      { name: "asc" },
      { id: "asc" },
    ]);
  });
});

describe("Cart validator boundary cases", () => {
  it("enforces addToCartSchema integer range 1..99", () => {
    expect(addToCartSchema.safeParse({ productId: "p1", quantity: 1 }).success).toBe(true);
    expect(addToCartSchema.safeParse({ productId: "p1", quantity: 99 }).success).toBe(true);
    expect(addToCartSchema.safeParse({ productId: "p1", quantity: 0 }).success).toBe(false);
    expect(addToCartSchema.safeParse({ productId: "p1", quantity: 100 }).success).toBe(false);
    expect(addToCartSchema.safeParse({ productId: "p1", quantity: 1.5 }).success).toBe(false);
    expect(addToCartSchema.safeParse({ productId: "", quantity: 1 }).success).toBe(false);
  });

  it("enforces updateCartItemSchema integer range 0..99", () => {
    expect(updateCartItemSchema.safeParse({ quantity: 0 }).success).toBe(true);
    expect(updateCartItemSchema.safeParse({ quantity: 99 }).success).toBe(true);
    expect(updateCartItemSchema.safeParse({ quantity: -1 }).success).toBe(false);
    expect(updateCartItemSchema.safeParse({ quantity: 100 }).success).toBe(false);
  });

  it("enforces mergeCartSchema max 50 items", () => {
    const fiftyItems = Array.from({ length: 50 }, (_, i) => ({
      productId: `p-${i}`,
      quantity: 1,
    }));
    expect(mergeCartSchema.safeParse({ items: fiftyItems }).success).toBe(true);

    const fiftyOneItems = [...fiftyItems, { productId: "p-51", quantity: 1 }];
    expect(mergeCartSchema.safeParse({ items: fiftyOneItems }).success).toBe(false);
  });
});
