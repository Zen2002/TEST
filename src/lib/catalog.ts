import type { Prisma } from "@prisma/client";
import { productQuerySchema } from "@/lib/validators";
import type { z } from "zod";

export type ProductQueryParams = z.infer<typeof productQuerySchema>;

/**
 * Normalizes a query parameter from URLSearchParams or Next.js searchParams,
 * converting null, empty, or whitespace-only values to undefined so Zod coercion
 * and optional enum/number validators behave predictably.
 */
export function normalizeQueryParam(
  value: string | string[] | null | undefined
): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  if (typeof first !== "string") return undefined;
  const trimmed = first.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function extractProductQueryRaw(
  source:
    | URLSearchParams
    | Record<string, string | string[] | undefined>
): Record<string, string | undefined> {
  const get = (key: string): string | undefined => {
    if (source instanceof URLSearchParams) {
      return normalizeQueryParam(source.get(key));
    }
    return normalizeQueryParam(source[key]);
  };

  return {
    q: get("q"),
    category: get("category"),
    minPrice: get("minPrice"),
    maxPrice: get("maxPrice"),
    featured: get("featured"),
    sort: get("sort"),
    page: get("page"),
    limit: get("limit"),
  };
}

export function buildProductWhere(
  params: Pick<
    ProductQueryParams,
    "q" | "category" | "minPrice" | "maxPrice" | "featured"
  >
): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
  };

  if (params.q) {
    // SQLite LIKE is case-insensitive for ASCII and supports UTF-8 Thai substrings.
    // Prisma SQLite does not support `mode: "insensitive"`.
    where.OR = [
      { name: { contains: params.q } },
      { description: { contains: params.q } },
    ];
  }

  if (params.category) {
    where.category = {
      OR: [{ slug: params.category }, { id: params.category }],
    };
  }

  if (params.minPrice !== undefined || params.maxPrice !== undefined) {
    where.price = {
      ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
      ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
    };
  }

  if (params.featured === "true") {
    where.featured = true;
  } else if (params.featured === "false") {
    where.featured = false;
  }

  return where;
}

export function buildProductOrderBy(
  sort: ProductQueryParams["sort"]
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price_asc":
      return [{ price: "asc" }, { id: "asc" }];
    case "price_desc":
      return [{ price: "desc" }, { id: "asc" }];
    case "name_asc":
      return [{ name: "asc" }, { id: "asc" }];
    case "newest":
    default:
      return [{ createdAt: "desc" }, { id: "asc" }];
  }
}
