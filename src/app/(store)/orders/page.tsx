"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Loader2,
  Package,
  ShoppingBag,
  AlertCircle,
} from "lucide-react";
import {
  ORDER_STATUSES,
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/constants";
import { formatTHB, formatThaiDateTime } from "@/lib/format";
import type { OrderDTO } from "@/lib/orders";

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchOrders() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const query =
          statusFilter === "ALL"
            ? ""
            : `?status=${encodeURIComponent(statusFilter)}`;
        const res = await fetch(`/api/orders${query}`, { cache: "no-store" });
        const data = await res.json();
        if (!active) return;

        if (!res.ok) {
          setErrorMsg(
            data?.error?.message ?? "ไม่สามารถโหลดประวัติคำสั่งซื้อได้"
          );
          return;
        }
        setOrders(data.orders ?? []);
      } catch {
        if (active) {
          setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchOrders();
    return () => {
      active = false;
    };
  }, [statusFilter]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            ประวัติการสั่งซื้อของฉัน
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            ติดตามสถานะคำสั่งซื้อและรายละเอียดการจัดส่งทั้งหมดของคุณ
          </p>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>เลือกซื้อสินค้าเพิ่ม</span>
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div
        className="mb-6 flex flex-wrap gap-2"
        role="tablist"
        aria-label="กรองตามสถานะคำสั่งซื้อ"
      >
        <button
          type="button"
          role="tab"
          aria-selected={statusFilter === "ALL"}
          onClick={() => setStatusFilter("ALL")}
          data-testid="orders-filter-ALL"
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
            statusFilter === "ALL"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          ทั้งหมด
        </button>
        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={statusFilter === status}
            onClick={() => setStatusFilter(status)}
            data-testid={`orders-filter-${status}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === status
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {ORDER_STATUS_LABELS[status]}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>{errorMsg}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>กำลังโหลดรายการคำสั่งซื้อ...</span>
        </div>
      ) : orders.length === 0 ? (
        <div
          data-testid="orders-empty-state"
          className="rounded-2xl border border-zinc-200 bg-white px-6 py-16 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-900">
            ยังไม่มีคำสั่งซื้อในหมวดนี้
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            เมื่อคุณสั่งซื้อสินค้า รายการคำสั่งซื้อจะแสดงที่นี่
          </p>
        </div>
      ) : (
        <div className="space-y-4" data-testid="orders-list">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              data-testid={`order-card-${order.orderNumber}`}
              className="block rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition-all hover:border-zinc-300 hover:shadow"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3.5">
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    {order.orderNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    สั่งซื้อเมื่อ {formatThaiDateTime(order.createdAt)} •{" "}
                    {PAYMENT_METHOD_LABELS[order.paymentMethod]} (
                    {PAYMENT_STATUS_LABELS[order.paymentStatus]})
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    ORDER_STATUS_BADGE_CLASSES[order.status]
                  }`}
                >
                  {ORDER_STATUS_LABELS[order.status]}
                </span>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-2">
                    {order.items.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="h-11 w-11 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.productImage}
                          alt={item.productName}
                          className="h-full w-full object-contain p-1"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="text-sm text-zinc-700">
                    <p className="font-medium text-zinc-900">
                      {order.items[0]?.productName}
                      {order.items.length > 1
                        ? ` และอีก ${order.items.length - 1} รายการ`
                        : ""}
                    </p>
                    <p className="text-xs text-zinc-500">
                      รวม{" "}
                      {order.items.reduce((sum, item) => sum + item.quantity, 0)}{" "}
                      ชิ้น
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <p className="text-xs text-zinc-500">ยอดรวมสุทธิ</p>
                    <p className="text-base font-bold text-zinc-900">
                      {formatTHB(order.total)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-zinc-400" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
