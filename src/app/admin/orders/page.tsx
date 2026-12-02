"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Eye,
  Loader2,
  Search,
  X,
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
import { getAllowedNextStatuses } from "@/lib/validators";
import type { OrderDTO } from "@/lib/orders";
import { OrderStatusStepper } from "@/components/store/OrderStatusStepper";

interface AdminOrderItem extends OrderDTO {
  customer: {
    id: string;
    name: string;
    email: string;
  };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrderItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderItem | null>(
    null
  );
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error?.message ?? "ไม่สามารถโหลดรายการออเดอร์ได้");
        return;
      }
      setOrders(data.orders ?? []);
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  async function handleUpdateStatus(orderId: string, nextStatus: OrderStatus) {
    if (updatingStatus) return;
    setUpdatingStatus(true);
    setModalError(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(
          data?.error?.message ?? "ไม่สามารถเปลี่ยนสถานะคำสั่งซื้อได้"
        );
        return;
      }

      const updated: OrderDTO = data.order;
      setSelectedOrder((prev) =>
        prev && prev.id === orderId ? { ...prev, ...updated } : prev
      );
      await fetchOrders();
    } catch {
      setModalError("เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          จัดการคำสั่งซื้อ (Orders)
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          ตรวจสอบรายละเอียดออเดอร์ อัปเดตสถานะจัดส่ง และยกเลิกออเดอร์พร้อมคืนสต็อกอัตโนมัติ
        </p>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={statusFilter === "ALL"}
          onClick={() => setStatusFilter("ALL")}
          data-testid="admin-orders-filter-ALL"
          className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
            statusFilter === "ALL"
              ? "bg-zinc-900 text-white"
              : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
          }`}
        >
          ทั้งหมด
        </button>
        {ORDER_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            role="tab"
            aria-selected={statusFilter === st}
            onClick={() => setStatusFilter(st)}
            data-testid={`admin-orders-filter-${st}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              statusFilter === st
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {ORDER_STATUS_LABELS[st]}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ค้นหาเลขออเดอร์ ชื่อผู้รับ หรืออีเมลลูกค้า..."
          data-testid="admin-orders-search"
          className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-4 text-sm focus:border-zinc-900 focus:outline-none"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>กำลังโหลดรายการคำสั่งซื้อ...</span>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-500">
            ไม่พบคำสั่งซื้อในหมวดนี้
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" data-testid="admin-orders-table">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-600">
                <tr>
                  <th className="px-4 py-3">เลขออเดอร์</th>
                  <th className="px-4 py-3">ลูกค้า</th>
                  <th className="px-4 py-3">วันที่สั่งซื้อ</th>
                  <th className="px-4 py-3">การชำระเงิน</th>
                  <th className="px-4 py-3 text-right">ยอดรวม</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    data-testid={`admin-order-row-${order.orderNumber}`}
                    className="hover:bg-zinc-50/70"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-zinc-900">
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-zinc-900">
                        {order.shippingName}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {order.customer?.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600">
                      {formatThaiDateTime(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600">
                      <p>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</p>
                      <p className="text-zinc-400">
                        {PAYMENT_STATUS_LABELS[order.paymentStatus]}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-zinc-900">
                      {formatTHB(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          ORDER_STATUS_BADGE_CLASSES[order.status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null);
                          setSelectedOrder(order);
                        }}
                        data-testid={`inspect-order-${order.orderNumber}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>ดู / อัปเดต</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail & Status Update Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`รายละเอียดออเดอร์ ${selectedOrder.orderNumber}`}
          data-testid="admin-order-modal"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-zinc-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">
                  {selectedOrder.orderNumber}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatThaiDateTime(selectedOrder.createdAt)} •{" "}
                  {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]} (
                  {PAYMENT_STATUS_LABELS[selectedOrder.paymentStatus]})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5">
              <OrderStatusStepper
                status={selectedOrder.status}
                paymentMethod={selectedOrder.paymentMethod}
              />
            </div>

            {modalError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <p>{modalError}</p>
              </div>
            )}

            {/* Status Transitions */}
            {getAllowedNextStatuses(
              selectedOrder.status,
              selectedOrder.paymentMethod
            ).length > 0 && (
              <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <p className="mb-2.5 text-xs font-semibold text-zinc-700">
                  อัปเดตสถานะคำสั่งซื้อ
                </p>
                <div className="flex flex-wrap gap-2">
                  {getAllowedNextStatuses(
                    selectedOrder.status,
                    selectedOrder.paymentMethod
                  ).map((nextStatus) => {
                    const isCancel = nextStatus === "Cancelled";
                    return (
                      <button
                        key={nextStatus}
                        type="button"
                        disabled={updatingStatus}
                        onClick={() =>
                          handleUpdateStatus(selectedOrder.id, nextStatus)
                        }
                        data-testid={`transition-status-${nextStatus}`}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          isCancel
                            ? "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                            : "bg-zinc-900 text-white hover:bg-zinc-800"
                        }`}
                      >
                        {updatingStatus && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        )}
                        <span>
                          เปลี่ยนเป็น {ORDER_STATUS_LABELS[nextStatus]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Shipping Info */}
            <div className="mt-5 rounded-xl border border-zinc-200 p-4 text-sm">
              <p className="text-xs font-semibold text-zinc-500">
                ที่อยู่จัดส่ง
              </p>
              <p className="mt-1 font-medium text-zinc-900">
                {selectedOrder.shippingName} ({selectedOrder.shippingPhone})
              </p>
              <p className="mt-0.5 text-zinc-600">
                {selectedOrder.shippingAddress}
              </p>
            </div>

            {/* Line Items */}
            <div className="mt-5">
              <p className="mb-2 text-xs font-semibold text-zinc-500">
                รายการสินค้า
              </p>
              <ul className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 px-4">
                {selectedOrder.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">
                        {item.productName}
                      </p>
                      <p className="text-xs text-zinc-500">
                        {formatTHB(item.unitPrice)} × {item.quantity} ชิ้น
                      </p>
                    </div>
                    <p className="font-semibold text-zinc-900">
                      {formatTHB(item.lineTotal)}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between px-1 text-base font-bold text-zinc-900">
                <span>ยอดรวมสุทธิ</span>
                <span>{formatTHB(selectedOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
