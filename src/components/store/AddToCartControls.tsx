"use client";

import { useState } from "react";
import { Minus, Plus, ShoppingBag, Check } from "lucide-react";
import type { CartProductDTO } from "@/lib/cart";
import { useCart } from "@/context/CartContext";

interface AddToCartControlsProps {
  product: CartProductDTO;
}

export function AddToCartControls({ product }: AddToCartControlsProps) {
  const { addItem, openDrawer } = useCart();
  const isOutOfStock = product.stock <= 0;
  const maxQty = Math.max(1, Math.min(product.stock, 99));

  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function decrement() {
    setError(null);
    setQuantity((prev) => Math.max(1, prev - 1));
  }

  function increment() {
    setError(null);
    setQuantity((prev) => Math.min(maxQty, prev + 1));
  }

  function handleInputChange(raw: string) {
    setError(null);
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setQuantity(1);
      return;
    }
    setQuantity(Math.min(maxQty, Math.max(1, parsed)));
  }

  async function handleAddToCart() {
    if (isOutOfStock || submitting) return;
    setSubmitting(true);
    setError(null);

    const res = await addItem(product.id, quantity, product);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? "ไม่สามารถเพิ่มสินค้าลงตะกร้าได้");
      return;
    }

    setAdded(true);
    openDrawer();
    setTimeout(() => setAdded(false), 1800);
  }

  return (
    <div className="space-y-4">
      {!isOutOfStock && (
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-zinc-700">จำนวน</span>
          <div className="inline-flex items-center rounded-xl border border-zinc-300 bg-white">
            <button
              type="button"
              onClick={decrement}
              disabled={quantity <= 1 || submitting}
              aria-label="ลดจำนวน"
              data-testid="pdp-qty-decrease"
              className="px-3 py-2 text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <input
              type="number"
              min={1}
              max={maxQty}
              value={quantity}
              onChange={(e) => handleInputChange(e.target.value)}
              aria-label="จำนวนสินค้า"
              data-testid="pdp-qty-input"
              className="w-14 border-x border-zinc-200 py-2 text-center text-sm font-medium text-zinc-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={increment}
              disabled={quantity >= maxQty || submitting}
              aria-label="เพิ่มจำนวน"
              data-testid="pdp-qty-increase"
              className="px-3 py-2 text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <span className="text-xs text-zinc-500">
            คงเหลือ {product.stock} ชิ้น
          </span>
        </div>
      )}

      {error && (
        <p
          role="alert"
          data-testid="pdp-cart-error"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={isOutOfStock || submitting}
        onClick={handleAddToCart}
        data-testid="pdp-add-to-cart"
        className={`flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-medium transition-colors sm:w-auto sm:min-w-[240px] ${
          isOutOfStock
            ? "cursor-not-allowed bg-zinc-200 text-zinc-500"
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
            <span>{submitting ? "กำลังเพิ่ม..." : "หยิบใส่ตะกร้า"}</span>
          </>
        )}
      </button>
    </div>
  );
}
