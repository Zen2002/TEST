"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  XCircle,
} from "lucide-react";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import { formatTHB, formatThaiDateTime } from "@/lib/format";
import type { OrderDTO } from "@/lib/orders";
import { OrderStatusStepper } from "@/components/store/OrderStatusStepper";
import { MockPaymentPanel } from "@/components/store/MockPaymentPanel";

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const justCreated = searchParams.get("created") === "1";
  const justPaid = searchParams.get("paid") === "1";

  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchOrder() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/orders/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (!active) return;

        if (!res.ok) {
          setErrorMsg(
            data?.error?.message ?? "ไม่พบคำสั่งซื้อหรือคุณไม่มีสิทธิ์เข้าถึง"
          );
          return;
        }
        setOrder(data.order);
      } catch {
        if (active) {
          setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchOrder();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleCancelOrder() {
    if (!order || cancelling) return;
    setCancelling(true);
    setActionError(null);

    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(
          data?.error?.message ?? "ไม่สามารถยกเลิกคำสั่งซื้อได้"
        );
        return;
      }
      setOrder(data.order);
    } catch {
      setActionError("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center gap-2 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>กำลังโหลดรายละเอียดคำสั่งซื้อ...</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-zinc-900">
          {errorMsg ?? "ไม่พบคำสั่งซื้อ"}
        </h1>
        <Link
          href="/orders"
          className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>กลับไปหน้าประวัติการสั่งซื้อ</span>
        </Link>
      </div>
    );
  }

  const needsOnlinePayment =
    order.status === "Pending" &&
    order.paymentMethod !== "COD" &&
    (order.paymentStatus === "UNPAID" || order.paymentStatus === "FAILED");

  const canCancel = order.status === "Pending";

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>กลับไปหน้าประวัติการสั่งซื้อ</span>
      </Link>

      {/* Success Banner after Checkout / Payment */}
      {(justCreated || justPaid) && order.status !== "Cancelled" && (
        <div
          data-testid="order-success-banner"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">
              {justPaid
                ? "ชำระเงินเรียบร้อยแล้ว!"
                : "สร้างคำสั่งซื้อเรียบร้อยแล้ว!"}
            </p>
            <p className="mt-0.5 text-xs text-emerald-700">
              {justPaid
                ? "ขอบคุณสำหรับการสั่งซื้อ ระบบได้ตัดสต็อกสินค้าและเตรียมจัดส่งให้คุณแล้ว"
                : "ระบบได้รับคำสั่งซื้อแบบเก็บเงินปลายทางและจองสต็อกสินค้าเรียบร้อยแล้ว"}
            </p>
          </div>
        </div>
      )}

      {/* Order Header */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1
            data-testid="order-detail-number"
            className="text-2xl font-bold tracking-tight text-zinc-900"
          >
            คำสั่งซื้อ {order.orderNumber}
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            สั่งซื้อเมื่อ {formatThaiDateTime(order.createdAt)}
            {order.paidAt
              ? ` • ชำระเงินเมื่อ ${formatThaiDateTime(order.paidAt)}`
              : ""}
            {order.cancelledAt
              ? ` • ยกเลิกเมื่อ ${formatThaiDateTime(order.cancelledAt)}`
              : ""}
          </p>
        </div>
        <span
          data-testid="order-detail-status-badge"
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
            ORDER_STATUS_BADGE_CLASSES[order.status]
          }`}
        >
          {ORDER_STATUS_LABELS[order.status]}
        </span>
      </div>

      {/* Stepper */}
      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <OrderStatusStepper
          status={order.status}
          paymentMethod={order.paymentMethod}
        />
      </section>

      {/* Inline Mock Payment Panel if Pending + UNPAID/FAILED */}
      {needsOnlinePayment && (
        <section className="mt-6">
          <MockPaymentPanel
            order={order}
            onOrderUpdated={(updated) => setOrder(updated)}
          />
        </section>
      )}

      {actionError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>{actionError}</p>
        </div>
      )}

      {/* Line Items Snapshot */}
      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-zinc-900">รายการสินค้า</h2>
        <ul className="mt-4 divide-y divide-zinc-100">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3.5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-zinc-100 bg-zinc-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.productImage}
                  alt={item.productName}
                  className="h-full w-full object-contain p-1.5"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900">
                  {item.productName}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatTHB(item.unitPrice)} × {item.quantity} ชิ้น
                </p>
              </div>
              <p className="text-sm font-semibold text-zinc-900">
                {formatTHB(item.lineTotal)}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-sm">
          <div className="flex justify-between text-zinc-600">
            <span>ยอดรวมสินค้า</span>
            <span>{formatTHB(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-zinc-600">
            <span>ค่าจัดส่ง</span>
            <span>
              {order.shippingFee === 0 ? "ฟรี" : formatTHB(order.shippingFee)}
            </span>
          </div>
          <div className="flex justify-between border-t border-zinc-100 pt-3 text-base font-bold text-zinc-900">
            <span>ยอดรวมสุทธิ</span>
            <span data-testid="order-detail-total">
              {formatTHB(order.total)}
            </span>
          </div>
        </div>
      </section>

      {/* Shipping & Payment Info */}
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <MapPin className="h-4 w-4 text-zinc-600" />
            <span>ที่อยู่จัดส่ง</span>
          </div>
          <div className="mt-3 space-y-1 text-sm text-zinc-600">
            <p className="font-medium text-zinc-900">{order.shippingName}</p>
            <p>{order.shippingPhone}</p>
            <p className="whitespace-pre-line">{order.shippingAddress}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <CreditCard className="h-4 w-4 text-zinc-600" />
            <span>ข้อมูลการชำระเงิน</span>
          </div>
          <div className="mt-3 space-y-1.5 text-sm text-zinc-600">
            <p>
              ช่องทาง:{" "}
              <span className="font-medium text-zinc-900">
                {PAYMENT_METHOD_LABELS[order.paymentMethod]}
              </span>
            </p>
            <p>
              สถานะการชำระเงิน:{" "}
              <span
                data-testid="order-detail-payment-status"
                className="font-medium text-zinc-900"
              >
                {PAYMENT_STATUS_LABELS[order.paymentStatus]}
              </span>
            </p>
          </div>
        </section>
      </div>

      {/* Cancel Order Action (Pending only) */}
      {canCancel && (
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={handleCancelOrder}
            disabled={cancelling}
            data-testid="cancel-order-button"
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            <span>ยกเลิกคำสั่งซื้อ</span>
          </button>
        </div>
      )}
    </div>
  );
}
