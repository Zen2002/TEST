"use client";

import {
  Check,
  Clock,
  CreditCard,
  Package,
  Truck,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  ORDER_PROGRESS_STEPS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/constants";

interface OrderStatusStepperProps {
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
}

const STEP_ICONS = {
  Pending: Clock,
  Paid: CreditCard,
  Processing: Package,
  Shipped: Truck,
  Delivered: CheckCircle2,
} as const;

export function OrderStatusStepper({
  status,
  paymentMethod,
}: OrderStatusStepperProps) {
  if (status === "Cancelled") {
    return (
      <div
        data-testid="order-status-cancelled"
        className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-rose-800"
      >
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div>
          <p className="text-sm font-semibold">คำสั่งซื้อถูกยกเลิกแล้ว</p>
          <p className="mt-0.5 text-xs text-rose-700">
            คำสั่งซื้อนี้ไม่ได้อยู่ในขั้นตอนการจัดส่ง หากมีการตัดสต็อกหรือชำระเงินไว้ ระบบได้ดำเนินการปรับปรุงสถานะเรียบร้อยแล้ว
          </p>
        </div>
      </div>
    );
  }

  const steps: readonly (typeof ORDER_PROGRESS_STEPS)[number][] =
    paymentMethod === "COD"
      ? ORDER_PROGRESS_STEPS.filter((step) => step !== "Paid")
      : ORDER_PROGRESS_STEPS;

  const activeIndex = steps.indexOf(status);

  return (
    <div
      data-testid="order-status-stepper"
      aria-label="ขั้นตอนสถานะคำสั่งซื้อ"
      className="w-full"
    >
      <ol
        className={`grid grid-cols-1 gap-3 sm:gap-2 ${
          steps.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-5"
        }`}
      >
        {steps.map((step, index) => {
          const isCompleted = index < activeIndex || status === "Delivered";
          const isCurrent = index === activeIndex && status !== "Delivered";
          const Icon = STEP_ICONS[step];

          return (
            <li
              key={step}
              data-testid={`stepper-step-${step}`}
              data-state={
                isCompleted ? "completed" : isCurrent ? "current" : "upcoming"
              }
              className="relative flex items-center gap-3 sm:flex-col sm:text-center"
            >
              {/* Connector line on desktop */}
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`hidden sm:block absolute top-4 left-[calc(50%+1.25rem)] right-[calc(-50%+1.25rem)] h-0.5 ${
                    index < activeIndex ? "bg-zinc-900" : "bg-zinc-200"
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors ${
                  isCompleted
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : isCurrent
                      ? "border-zinc-900 bg-white text-zinc-900 ring-4 ring-zinc-900/10"
                      : "border-zinc-200 bg-zinc-50 text-zinc-400"
                }`}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </div>

              <div className="min-w-0">
                <p
                  className={`text-xs font-medium ${
                    isCompleted || isCurrent ? "text-zinc-900" : "text-zinc-400"
                  }`}
                >
                  {ORDER_STATUS_LABELS[step]}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
