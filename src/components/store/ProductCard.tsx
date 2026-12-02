"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Check } from "lucide-react";
import { formatTHB } from "@/lib/format";
import type { CartProductDTO } from "@/lib/cart";
import { useCart } from "@/context/CartContext";
import { StockBadge } from "@/components/store/StockBadge";

export interface ProductCardProduct extends CartProductDTO {
  description?: string;
  featured?: boolean;
}

interface ProductCardProps {
  product: ProductCardProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem, openDrawer } = useCart();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOutOfStock = product.stock <= 0;

  async function handleQuickAdd() {
    if (isOutOfStock || adding) return;
    setAdding(true);
    setError(null);

    const res = await addItem(product.id, 1, product);
    setAdding(false);

    if (!res.ok) {
      setError(res.error ?? "ไม่สามารถเพิ่มสินค้าลงตะกร้าได้");
      return;
    }

    setAdded(true);
    openDrawer();
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <article
      data-testid="product-card"
      data-product-slug={product.slug}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-all hover:border-zinc-300 hover:shadow-sm"
    >
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-zinc-50 p-6"
      >
        <img
          src={product.imageUrl}
          alt={product.name}
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute right-3 top-3">
          <StockBadge
            stock={product.stock}
            lowStockThreshold={product.lowStockThreshold}
          />
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium text-zinc-500">
          {product.category.name}
        </p>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1 line-clamp-2 text-base font-semibold tracking-tight text-zinc-900 transition-colors hover:text-zinc-600"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-4">
          <p className="text-lg font-semibold text-zinc-900">
            {formatTHB(product.price)}
          </p>

          {error && (
            <p className="mt-1.5 text-xs text-rose-600" role="alert">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={isOutOfStock || adding}
            onClick={handleQuickAdd}
            data-testid={`quick-add-${product.slug}`}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
              isOutOfStock
                ? "cursor-not-allowed bg-zinc-100 text-zinc-400"
                : "bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-60"
            }`}
          >
            {isOutOfStock ? (
              <span>สินค้าหมด</span>
            ) : added ? (
              <>
                <Check className="h-4 w-4" />
                <span>เพิ่มลงตะกร้าแล้ว</span>
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4" />
                <span>{adding ? "กำลังเพิ่ม..." : "เพิ่มลงตะกร้า"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
