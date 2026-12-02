"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  X,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatTHB } from "@/lib/format";
import { StockBadge } from "@/components/store/StockBadge";

export default function CartPage() {
  const {
    items,
    subtotal,
    itemCount,
    isLoading,
    isMutating,
    warnings,
    dismissWarnings,
    updateQuantity,
    removeItem,
  } = useCart();

  const [actionError, setActionError] = useState<string | null>(null);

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
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            ตะกร้าสินค้า
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {itemCount > 0
              ? `คุณมีสินค้าทั้งหมด ${itemCount} ชิ้นในตะกร้า`
              : "ยังไม่มีสินค้าในตะกร้า"}
          </p>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>เลือกซื้อสินค้าต่อ</span>
        </Link>
      </div>

      {/* Merge Warnings */}
      {warnings.length > 0 && (
        <div
          role="alert"
          data-testid="cart-page-warnings"
          className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-medium">แจ้งเตือนการซิงก์ตะกร้าสินค้า</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">
                  {warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissWarnings}
              aria-label="ปิดการแจ้งเตือน"
              className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          data-testid="cart-page-error"
          className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="h-28 animate-pulse rounded-2xl bg-zinc-100" />
            <div className="h-28 animate-pulse rounded-2xl bg-zinc-100" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-zinc-100 lg:col-span-4" />
        </div>
      ) : items.length === 0 ? (
        <div
          data-testid="cart-empty-state"
          className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/50 px-6 py-20 text-center"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-zinc-200 bg-white text-zinc-400">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-zinc-900">
            ตะกร้าสินค้าของคุณยังว่างอยู่
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            สำรวจสินค้า Gadget คุณภาพดีของเราและเพิ่มลงตะกร้าเพื่อเริ่มต้นสั่งซื้อ
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
          >
            <span>ไปหน้าสินค้าทั้งหมด</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Cart Items */}
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
              <ul className="divide-y divide-zinc-200">
                {items.map((item) => {
                  const maxQty = Math.min(item.product.stock, 99);
                  return (
                    <li
                      key={item.productId}
                      data-testid={`cart-item-${item.product.slug}`}
                      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                    >
                      <Link
                        href={`/products/${item.product.slug}`}
                        className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 p-3"
                      >
                        <img
                          src={item.product.imageUrl}
                          alt={item.product.name}
                          className="h-full w-full object-contain"
                        />
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-zinc-500">
                            {item.product.category.name}
                          </span>
                          <StockBadge
                            stock={item.product.stock}
                            lowStockThreshold={item.product.lowStockThreshold}
                          />
                        </div>
                        <Link
                          href={`/products/${item.product.slug}`}
                          className="text-base font-semibold text-zinc-900 hover:underline"
                        >
                          {item.product.name}
                        </Link>
                        <p className="text-sm text-zinc-500">
                          ราคาต่อชิ้น: {formatTHB(item.product.price)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <span
                          data-testid={`cart-item-total-${item.product.slug}`}
                          className="text-base font-semibold text-zinc-900"
                        >
                          {formatTHB(item.lineTotal)}
                        </span>

                        <div className="flex items-center gap-2">
                          <div className="inline-flex items-center rounded-xl border border-zinc-200 bg-white">
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() =>
                                handleQtyChange(
                                  item.productId,
                                  item.quantity - 1
                                )
                              }
                              aria-label="ลดจำนวน"
                              data-testid={`cart-qty-decrease-${item.product.slug}`}
                              className="p-2 text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-40"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span
                              data-testid={`cart-qty-value-${item.product.slug}`}
                              className="min-w-[2.25rem] text-center text-sm font-medium text-zinc-900"
                            >
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={isMutating || item.quantity >= maxQty}
                              onClick={() =>
                                handleQtyChange(
                                  item.productId,
                                  item.quantity + 1
                                )
                              }
                              aria-label="เพิ่มจำนวน"
                              data-testid={`cart-qty-increase-${item.product.slug}`}
                              className="p-2 text-zinc-600 transition-colors hover:bg-zinc-100 disabled:opacity-40"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRemove(item.productId)}
                            disabled={isMutating}
                            aria-label={`ลบ ${item.product.name}`}
                            data-testid={`cart-remove-${item.product.slug}`}
                            className="rounded-xl border border-zinc-200 p-2 text-zinc-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Summary Card */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24 rounded-2xl border border-zinc-200 bg-zinc-50 p-6">
              <h2 className="text-base font-semibold text-zinc-900">
                สรุปคำสั่งซื้อ
              </h2>

              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex items-center justify-between text-zinc-600">
                  <dt>ยอดรวมสินค้า ({itemCount} ชิ้น)</dt>
                  <dd className="font-medium text-zinc-900">
                    {formatTHB(subtotal)}
                  </dd>
                </div>
                <div className="flex items-center justify-between text-zinc-600">
                  <dt>ค่าจัดส่ง</dt>
                  <dd className="font-medium text-emerald-700">ฟรี</dd>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900">
                  <dt>ยอดสุทธิ</dt>
                  <dd data-testid="cart-page-subtotal">{formatTHB(subtotal)}</dd>
                </div>
              </dl>

              <Link
                href="/checkout"
                data-testid="cart-proceed-checkout"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <span>ดำเนินการสั่งซื้อ</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <p className="mt-3 text-center text-xs text-zinc-500">
                รองรับ PromptPay QR, บัตรเครดิต และเก็บเงินปลายทาง
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
