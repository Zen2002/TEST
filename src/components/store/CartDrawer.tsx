"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  X,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatTHB } from "@/lib/format";

export function CartDrawer() {
  const {
    items,
    subtotal,
    itemCount,
    isDrawerOpen,
    isMutating,
    warnings,
    closeDrawer,
    dismissWarnings,
    updateQuantity,
    removeItem,
  } = useCart();

  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDrawerOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closeDrawer();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  async function handleQtyChange(productId: string, nextQty: number) {
    setActionError(null);
    const res = await updateQuantity(productId, nextQty);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  }

  async function handleRemove(productId: string) {
    setActionError(null);
    const res = await removeItem(productId);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="ตะกร้าสินค้า"
      data-testid="cart-drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-zinc-900/40 backdrop-blur-[1px]"
        onClick={closeDrawer}
      />

      {/* Panel */}
      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-zinc-900" />
            <h2 className="text-base font-semibold text-zinc-900">
              ตะกร้าสินค้า ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="ปิดตะกร้าสินค้า"
            data-testid="cart-drawer-close"
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Merge warnings banner */}
        {warnings.length > 0 && (
          <div
            role="alert"
            data-testid="cart-merge-warnings"
            className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-800"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <ul className="space-y-1">
                  {warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={dismissWarnings}
                aria-label="ปิดการแจ้งเตือน"
                className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="border-b border-rose-200 bg-rose-50 px-5 py-2.5 text-xs text-rose-700"
          >
            {actionError}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="mt-4 text-sm font-medium text-zinc-900">
                ตะกร้าสินค้าของคุณยังว่างอยู่
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                เลือกชมสินค้า Gadget คุณภาพดีและเพิ่มลงตะกร้าได้เลย
              </p>
              <Link
                href="/products"
                onClick={closeDrawer}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
              >
                <span>เลือกซื้อสินค้า</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {items.map((item) => {
                const maxQty = Math.min(item.product.stock, 99);
                return (
                  <li
                    key={item.productId}
                    data-testid={`drawer-cart-item-${item.product.slug}`}
                    className="flex gap-3.5 py-4 first:pt-0"
                  >
                    <Link
                      href={`/products/${item.product.slug}`}
                      onClick={closeDrawer}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 p-2"
                    >
                      <img
                        src={item.product.imageUrl}
                        alt={item.product.name}
                        className="h-full w-full object-contain"
                      />
                    </Link>

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${item.product.slug}`}
                          onClick={closeDrawer}
                          className="line-clamp-2 text-sm font-medium text-zinc-900 hover:underline"
                        >
                          {item.product.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.productId)}
                          disabled={isMutating}
                          aria-label={`ลบ ${item.product.name}`}
                          className="shrink-0 rounded-lg p-1 text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <p className="mt-0.5 text-xs text-zinc-500">
                        {formatTHB(item.product.price)} / ชิ้น
                      </p>

                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white">
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() =>
                              handleQtyChange(item.productId, item.quantity - 1)
                            }
                            aria-label="ลดจำนวน"
                            className="p-1.5 text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[2rem] text-center text-xs font-medium text-zinc-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isMutating || item.quantity >= maxQty}
                            onClick={() =>
                              handleQtyChange(item.productId, item.quantity + 1)
                            }
                            aria-label="เพิ่มจำนวน"
                            className="p-1.5 text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold text-zinc-900">
                          {formatTHB(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-zinc-200 bg-zinc-50 px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">ยอดรวมสินค้า</span>
              <span
                data-testid="cart-drawer-subtotal"
                className="text-lg font-semibold text-zinc-900"
              >
                {formatTHB(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              จัดส่งฟรีทั่วประเทศ คำนวณยอดสุทธิในหน้าชำระเงิน
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link
                href="/checkout"
                onClick={closeDrawer}
                data-testid="cart-drawer-checkout"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <span>ดำเนินการสั่งซื้อ</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/cart"
                onClick={closeDrawer}
                data-testid="cart-drawer-view-cart"
                className="flex w-full items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-100"
              >
                ดูตะกร้าสินค้า
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
