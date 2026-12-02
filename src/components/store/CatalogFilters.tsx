"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, RotateCcw } from "lucide-react";

export interface CatalogCategoryOption {
  id: string;
  name: string;
  slug: string;
  productCount: number;
}

export interface CatalogFilterValues {
  q: string;
  category: string;
  minPrice: string;
  maxPrice: string;
  sort: "newest" | "price_asc" | "price_desc" | "name_asc";
}

interface CatalogFiltersProps {
  categories: CatalogCategoryOption[];
  initialFilters: CatalogFilterValues;
}

export function CatalogFilters({
  categories,
  initialFilters,
}: CatalogFiltersProps) {
  const router = useRouter();

  const [q, setQ] = useState(initialFilters.q);
  const [category, setCategory] = useState(initialFilters.category);
  const [minPrice, setMinPrice] = useState(initialFilters.minPrice);
  const [maxPrice, setMaxPrice] = useState(initialFilters.maxPrice);
  const [sort, setSort] = useState<CatalogFilterValues["sort"]>(
    initialFilters.sort
  );

  // Sync local inputs when URL changes externally (e.g. Navbar search or Clear link)
  useEffect(() => {
    setQ(initialFilters.q);
    setCategory(initialFilters.category);
    setMinPrice(initialFilters.minPrice);
    setMaxPrice(initialFilters.maxPrice);
    setSort(initialFilters.sort);
  }, [
    initialFilters.q,
    initialFilters.category,
    initialFilters.minPrice,
    initialFilters.maxPrice,
    initialFilters.sort,
  ]);

  function pushFilters(next: Partial<CatalogFilterValues>) {
    const merged: CatalogFilterValues = {
      q,
      category,
      minPrice,
      maxPrice,
      sort,
      ...next,
    };

    const params = new URLSearchParams();
    if (merged.q.trim()) params.set("q", merged.q.trim());
    if (merged.category.trim()) params.set("category", merged.category.trim());
    if (merged.minPrice.trim()) params.set("minPrice", merged.minPrice.trim());
    if (merged.maxPrice.trim()) params.set("maxPrice", merged.maxPrice.trim());
    if (merged.sort && merged.sort !== "newest") params.set("sort", merged.sort);

    const qs = params.toString();
    router.push(qs ? `/products?${qs}` : "/products");
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    pushFilters({});
  }

  function handleCategoryClick(slug: string) {
    setCategory(slug);
    pushFilters({ category: slug });
  }

  function handleSortChange(nextSort: CatalogFilterValues["sort"]) {
    setSort(nextSort);
    pushFilters({ sort: nextSort });
  }

  function handleReset() {
    setQ("");
    setCategory("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
    router.push("/products");
  }

  const hasActiveFilters = Boolean(
    initialFilters.q ||
      initialFilters.category ||
      initialFilters.minPrice ||
      initialFilters.maxPrice ||
      initialFilters.sort !== "newest"
  );

  return (
    <section
      aria-label="ตัวกรองสินค้า"
      className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 sm:p-5"
    >
      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleCategoryClick("")}
          data-testid="filter-category-all"
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
            category === ""
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
          }`}
        >
          ทั้งหมด
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategoryClick(cat.slug)}
            data-testid={`filter-category-${cat.slug}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              category === cat.slug
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100"
            }`}
          >
            {cat.name}{" "}
            <span className="opacity-70">({cat.productCount})</span>
          </button>
        ))}
      </div>

      {/* Search, Price Range & Sort */}
      <form
        onSubmit={handleFormSubmit}
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="relative lg:col-span-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ค้นหาชื่อสินค้าหรือรายละเอียด..."
            aria-label="ค้นหาสินค้า"
            data-testid="catalog-search-input"
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <input
            type="number"
            min={0}
            step={100}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="ราคาต่ำสุด (฿)"
            aria-label="ราคาต่ำสุด"
            data-testid="catalog-min-price"
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <input
            type="number"
            min={0}
            step={100}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="ราคาสูงสุด (฿)"
            aria-label="ราคาสูงสุด"
            data-testid="catalog-max-price"
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <select
            value={sort}
            onChange={(e) =>
              handleSortChange(e.target.value as CatalogFilterValues["sort"])
            }
            aria-label="เรียงลำดับสินค้า"
            data-testid="catalog-sort-select"
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
          >
            <option value="newest">ใหม่ล่าสุด</option>
            <option value="price_asc">ราคา: ต่ำ → สูง</option>
            <option value="price_desc">ราคา: สูง → ต่ำ</option>
            <option value="name_asc">ชื่อสินค้า (A-Z)</option>
          </select>
        </div>

        <div className="flex items-center gap-2 lg:col-span-2">
          <button
            type="submit"
            data-testid="catalog-apply-filters"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>กรอง</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              data-testid="catalog-clear-filters"
              title="ล้างตัวกรอง"
              aria-label="ล้างตัวกรอง"
              className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white p-2 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
