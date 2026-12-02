"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  QrCode,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { formatTHB } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";
import type { OrderDTO } from "@/lib/orders";

interface MockPaymentPanelProps {
  order: OrderDTO;
  onOrderUpdated: (updatedOrder: OrderDTO) => void;
  onSuccessRedirect?: (updatedOrder: OrderDTO) => void;
}

export function MockPaymentPanel({
  order,
  onOrderUpdated,
  onSuccessRedirect,
}: MockPaymentPanelProps) {
  const [submitting, setSubmitting] = useState<"SUCCESS" | "FAILURE" | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedNotice, setFailedNotice] = useState<boolean>(
    order.paymentStatus === "FAILED"
  );

  async function handleSimulate(outcome: "SUCCESS" | "FAILURE") {
    if (submitting) return;
    setSubmitting(outcome);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/orders/${order.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.error?.message ?? "ไม่สามารถดำเนินการชำระเงินจำลองได้"
        );
        return;
      }

      const updated: OrderDTO = data.order;
      onOrderUpdated(updated);

      if (outcome === "FAILURE") {
        setFailedNotice(true);
      } else {
        setFailedNotice(false);
        onSuccessRedirect?.(updated);
      }
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div
      data-testid="mock-payment-panel"
      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
        <div className="flex items-center gap-2.5">
          {order.paymentMethod === "PROMPTPAY" ? (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <QrCode className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-800">
              <CreditCard className="h-5 w-5" />
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              จำลองการชำระเงิน — {PAYMENT_METHOD_LABELS[order.paymentMethod]}
            </h2>
            <p className="text-xs text-zinc-500">
              คำสั่งซื้อ {order.orderNumber}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-zinc-500">ยอดที่ต้องชำระ</p>
          <p
            data-testid="payment-total-amount"
            className="text-xl font-bold text-zinc-900"
          >
            {formatTHB(order.total)}
          </p>
        </div>
      </div>

      {/* Failed Payment Notice */}
      {failedNotice && (
        <div
          role="alert"
          data-testid="payment-failed-alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">การชำระเงินไม่สำเร็จ</p>
            <p className="mt-0.5 text-xs text-rose-700">
              ระบบยังไม่ได้ตัดสต็อกสินค้า คุณสามารถกดลองชำระเงินใหม่อีกครั้ง หรือยกเลิกคำสั่งซื้อได้
            </p>
          </div>
        </div>
      )}

      {/* API / Stock Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          data-testid="payment-error-alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Visual Payment Method Body */}
      <div className="mt-5">
        {order.paymentMethod === "PROMPTPAY" ? (
          <div className="flex flex-col items-center rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 text-center">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
              <span>Thai QR Payment</span>
              <span className="opacity-75">•</span>
              <span>PromptPay</span>
            </div>

            {/* Minimalist Mock PromptPay QR SVG */}
            <div className="rounded-xl border border-zinc-200 bg-white p-3 shadow-sm">
              <svg
                viewBox="0 0 120 120"
                className="h-44 w-44"
                role="img"
                aria-label={`PromptPay QR จำลองสำหรับคำสั่งซื้อ ${order.orderNumber}`}
              >
                <rect width="120" height="120" fill="#ffffff" />
                {/* Top-left finder */}
                <rect x="8" y="8" width="28" height="28" fill="#18181b" rx="3" />
                <rect x="13" y="13" width="18" height="18" fill="#ffffff" rx="1" />
                <rect x="17" y="17" width="10" height="10" fill="#18181b" rx="1" />
                {/* Top-right finder */}
                <rect x="84" y="8" width="28" height="28" fill="#18181b" rx="3" />
                <rect x="89" y="13" width="18" height="18" fill="#ffffff" rx="1" />
                <rect x="93" y="17" width="10" height="10" fill="#18181b" rx="1" />
                {/* Bottom-left finder */}
                <rect x="8" y="84" width="28" height="28" fill="#18181b" rx="3" />
                <rect x="13" y="89" width="18" height="18" fill="#ffffff" rx="1" />
                <rect x="17" y="93" width="10" height="10" fill="#18181b" rx="1" />
                {/* Deterministic QR data pattern */}
                <rect x="44" y="10" width="6" height="6" fill="#18181b" />
                <rect x="56" y="10" width="12" height="6" fill="#18181b" />
                <rect x="72" y="16" width="6" height="12" fill="#18181b" />
                <rect x="44" y="22" width="12" height="6" fill="#18181b" />
                <rect x="62" y="28" width="6" height="12" fill="#18181b" />
                <rect x="10" y="44" width="12" height="6" fill="#18181b" />
                <rect x="28" y="44" width="6" height="18" fill="#18181b" />
                <rect x="16" y="56" width="6" height="12" fill="#18181b" />
                <rect x="10" y="72" width="18" height="6" fill="#18181b" />
                <rect x="84" y="44" width="12" height="6" fill="#18181b" />
                <rect x="102" y="44" width="10" height="12" fill="#18181b" />
                <rect x="84" y="62" width="6" height="18" fill="#18181b" />
                <rect x="96" y="68" width="16" height="6" fill="#18181b" />
                <rect x="44" y="84" width="12" height="6" fill="#18181b" />
                <rect x="62" y="84" width="6" height="18" fill="#18181b" />
                <rect x="74" y="90" width="12" height="6" fill="#18181b" />
                <rect x="92" y="84" width="18" height="12" fill="#18181b" />
                <rect x="44" y="98" width="12" height="12" fill="#18181b" />
                <rect x="74" y="102" width="18" height="8" fill="#18181b" />
                <rect x="100" y="102" width="10" height="10" fill="#18181b" />
                {/* Center PromptPay emblem */}
                <rect x="46" y="46" width="28" height="28" fill="#2563eb" rx="6" />
                <text
                  x="60"
                  y="64"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="700"
                >
                  QR
                </text>
              </svg>
            </div>

            <p className="mt-3 text-sm font-medium text-zinc-900">
              TechSpace Thailand Co., Ltd.
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              โหมดทดสอบ: กดปุ่มด้านล่างเพื่อจำลองผลการสแกนชำระเงิน
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Mock Credit / Debit Card
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Sandbox Mode
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  หมายเลขบัตร (จำลอง)
                </label>
                <input
                  type="text"
                  readOnly
                  value="4242 •••• •••• 4242"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-mono text-zinc-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  วันหมดอายุ
                </label>
                <input
                  type="text"
                  readOnly
                  value="12 / 29"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-mono text-zinc-800"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  CVV
                </label>
                <input
                  type="text"
                  readOnly
                  value="123"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-mono text-zinc-800"
                />
              </div>
            </div>
            <p className="mt-3 text-xs text-zinc-500">
              ไม่มีการเรียกเก็บเงินจริง เลือกจำลองผลลัพธ์ด้านล่างเพื่อทดสอบระบบตัดสต็อกและสถานะออเดอร์
            </p>
          </div>
        )}
      </div>

      {/* Explicit Simulate Success / Failure Buttons */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => handleSimulate("SUCCESS")}
          disabled={submitting !== null}
          data-testid="simulate-payment-success"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting === "SUCCESS" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          <span>จำลองชำระเงินสำเร็จ</span>
        </button>

        <button
          type="button"
          onClick={() => handleSimulate("FAILURE")}
          disabled={submitting !== null}
          data-testid="simulate-payment-failure"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting === "FAILURE" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          <span>จำลองชำระเงินไม่สำเร็จ</span>
        </button>
      </div>
    </div>
  );
}
