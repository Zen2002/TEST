import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { productQuerySchema } from "@/lib/validators";
import {
  buildProductOrderBy,
  buildProductWhere,
  extractProductQueryRaw,
} from "@/lib/catalog";
import { CatalogFilters } from "@/components/store/CatalogFilters";
import { ProductCard } from "@/components/store/ProductCard";

export const dynamic = "force-dynamic";

interface ProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function buildPageHref(
  current: Record<string, string | undefined>,
  targetPage: number
): string {
  const params = new URLSearchParams();
  if (current.q) params.set("q", current.q);
  if (current.category) params.set("category", current.category);
  if (current.minPrice) params.set("minPrice", current.minPrice);
  if (current.maxPrice) params.set("maxPrice", current.maxPrice);
  if (current.sort && current.sort !== "newest") params.set("sort", current.sort);
  if (targetPage > 1) params.set("page", String(targetPage));
  const qs = params.toString();
  return qs ? `/products?${qs}` : "/products";
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const sp = await searchParams;
  const rawParams = extractProductQueryRaw(sp);
  const parsed = productQuerySchema.safeParse(rawParams);

  const query = parsed.success
    ? parsed.data
    : {
        q: rawParams.q,
        category: rawParams.category,
        minPrice: undefined,
        maxPrice: undefined,
        featured: undefined,
        sort: "newest" as const,
        page: 1,
        limit: 12,
      };

  const isInvalidPriceRange =
    query.minPrice !== undefined &&
    query.maxPrice !== undefined &&
    query.minPrice > query.maxPrice;

  const where = buildProductWhere({
    q: query.q,
    category: query.category,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    featured: query.featured,
  });
  const orderBy = buildProductOrderBy(query.sort);

  const [rawCategories, products, total] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ createdAt: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            products: { where: { isActive: true } },
          },
        },
      },
    }),
    isInvalidPriceRange
      ? Promise.resolve([])
      : prisma.product.findMany({
          where,
          orderBy,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          include: {
            category: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        }),
    isInvalidPriceRange ? Promise.resolve(0) : prisma.product.count({ where }),
  ]);

  const categories = rawCategories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    productCount: c._count.products,
  }));

  const totalPages = Math.max(1, Math.ceil(total / query.limit));
  const activeCategoryObj = categories.find((c) => c.slug === query.category);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            {activeCategoryObj ? activeCategoryObj.name : "สินค้าทั้งหมด"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            พบ {total} รายการ
            {query.q ? ` สำหรับคำค้นหา "${query.q}"` : ""}
          </p>
        </div>
      </div>

      <CatalogFilters
        categories={categories}
        initialFilters={{
          q: query.q ?? "",
          category: query.category ?? "",
          minPrice: query.minPrice !== undefined ? String(query.minPrice) : "",
          maxPrice: query.maxPrice !== undefined ? String(query.maxPrice) : "",
          sort: query.sort,
        }}
      />

      {isInvalidPriceRange && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด กรุณาปรับช่วงราคาอีกครั้ง
        </div>
      )}

      {products.length === 0 ? (
        <div
          data-testid="catalog-empty-state"
          className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 px-6 py-16 text-center"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-zinc-200 text-zinc-400">
            <PackageSearch className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-900">
            ไม่พบสินค้าที่ตรงกับเงื่อนไข
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            ลองเปลี่ยนคำค้นหา ช่วงราคา หรือหมวดหมู่สินค้าใหม่อีกครั้ง
          </p>
          <Link
            href="/products"
            data-testid="catalog-empty-clear"
            className="mt-5 inline-flex items-center rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
          >
            ล้างตัวกรองทั้งหมด
          </Link>
        </div>
      ) : (
        <>
          <div
            data-testid="catalog-product-grid"
            className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="เปลี่ยนหน้า"
              className="mt-10 flex items-center justify-center gap-2"
            >
              {query.page > 1 && (
                <Link
                  href={buildPageHref(rawParams, query.page - 1)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  ก่อนหน้า
                </Link>
              )}

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (p) => (
                  <Link
                    key={p}
                    href={buildPageHref(rawParams, p)}
                    aria-current={p === query.page ? "page" : undefined}
                    className={`rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                      p === query.page
                        ? "bg-zinc-900 text-white"
                        : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    {p}
                  </Link>
                )
              )}

              {query.page < totalPages && (
                <Link
                  href={buildPageHref(rawParams, query.page + 1)}
                  className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  ถัดไป
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
