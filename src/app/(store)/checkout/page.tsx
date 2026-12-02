"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CreditCard,
  Loader2,
  MapPin,
  QrCode,
  ShoppingBag,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import {
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/constants";
import { formatTHB } from "@/lib/format";
import type { OrderDTO } from "@/lib/orders";
import { MockPaymentPanel } from "@/components/store/MockPaymentPanel";

const PAYMENT_OPTIONS: Array<{
  value: PaymentMethod;
  title: string;
  description: string;
  icon: typeof QrCode;
}> = [
  {
    value: "PROMPTPAY",
    title: PAYMENT_METHOD_LABELS.PROMPTPAY,
    description: "สแกน QR Code จำลอง ชำระเงินรวดเร็ว ตัดสต็อกเมื่อชำระสำเร็จ",
    icon: QrCode,
  },
  {
    value: "CREDIT_CARD",
    title: PAYMENT_METHOD_LABELS.CREDIT_CARD,
    description: "จำลองการชำระผ่านบัตรเครดิต/เดบิต พร้อมทดสอบผลสำเร็จหรือล้มเหลว",
    icon: CreditCard,
  },
  {
    value: "COD",
    title: PAYMENT_METHOD_LABELS.COD,
    description: "ชำระเงินสดเมื่อได้รับสินค้า ยืนยันคำสั่งซื้อและตัดสต็อกทันที",
    icon: Banknote,
  },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, isLoading: cartLoading, refreshCart } = useCart();

  const [shippingName, setShippingName] = useState("");
  const [shippingPhone, setShippingPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("PROMPTPAY");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingOrder, setPendingOrder] = useState<OrderDTO | null>(null);

  useEffect(() => {
    if (user && !shippingName) {
      setShippingName(user.name);
    }
  }, [user, shippingName]);

  async function handleSubmitOrder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shippingName,
          shippingPhone,
          shippingAddress,
          paymentMethod,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.error?.message ?? "ไม่สามารถสร้างคำสั่งซื้อได้ กรุณาตรวจสอบข้อมูล"
        );
        return;
      }

      const createdOrder: OrderDTO = data.order;
      await refreshCart();

      if (data.requiresPaymentSimulation) {
        setPendingOrder(createdOrder);
      } else {
        router.push(`/orders/${createdOrder.id}?created=1`);
      }
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || cartLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>กำลังโหลดข้อมูลการสั่งซื้อ...</span>
        </div>
      </div>
    );
  }

  // Step 2: Mock Payment Simulation after order creation (PROMPTPAY / CREDIT_CARD)
  if (pendingOrder) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            ขั้นตอนที่ 2 จาก 2
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
            ยืนยันการชำระเงิน
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            สร้างคำสั่งซื้อเรียบร้อยแล้ว กรุณาดำเนินการจำลองการชำระเงินด้านล่าง
          </p>
        </div>

        <MockPaymentPanel
          order={pendingOrder}
          onOrderUpdated={(updated) => setPendingOrder(updated)}
          onSuccessRedirect={(updated) => {
            router.push(`/orders/${updated.id}?paid=1`);
          }}
        />

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-5 py-4 text-sm">
          <span className="text-zinc-600">
            ต้องการดูรายละเอียดคำสั่งซื้อหรือชำระเงินภายหลัง?
          </span>
          <Link
            href={`/orders/${pendingOrder.id}`}
            data-testid="view-pending-order-link"
            className="font-semibold text-zinc-900 underline underline-offset-4 hover:text-zinc-700"
          >
            ดูรายละเอียดคำสั่งซื้อ {pendingOrder.orderNumber}
          </Link>
        </div>
      </div>
    );
  }

  // Empty cart state
  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
          <ShoppingBag className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-zinc-900">
          ตะกร้าสินค้าของคุณยังว่างอยู่
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          เพิ่มสินค้า Gadget ที่ต้องการลงตะกร้าก่อนดำเนินการชำระเงิน
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
        >
          เลือกชมสินค้า
        </Link>
      </div>
    );
  }

  const shippingFee = 0;
  const total = subtotal + shippingFee;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>กลับไปหน้าตะกร้าสินค้า</span>
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
            ชำระเงินและจัดส่งสินค้า
          </h1>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          data-testid="checkout-error-alert"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <p>{errorMsg}</p>
        </div>
      )}

      <form
        onSubmit={handleSubmitOrder}
        className="grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        {/* Left: Shipping + Payment Method */}
        <div className="space-y-6 lg:col-span-7">
          {/* Shipping Info */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-zinc-700" />
              <h2 className="text-base font-semibold text-zinc-900">
                ข้อมูลการจัดส่ง
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="shippingName"
                  className="mb-1.5 block text-sm font-medium text-zinc-700"
                >
                  ชื่อ-นามสกุลผู้รับ
                </label>
                <input
                  id="shippingName"
                  name="shippingName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  placeholder="เช่น สมชาย ใจดี"
                  data-testid="checkout-shipping-name"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="shippingPhone"
                  className="mb-1.5 block text-sm font-medium text-zinc-700"
                >
                  เบอร์โทรศัพท์
                </label>
                <input
                  id="shippingPhone"
                  name="shippingPhone"
                  type="tel"
                  required
                  minLength={9}
                  maxLength={20}
                  value={shippingPhone}
                  onChange={(e) => setShippingPhone(e.target.value)}
                  placeholder="เช่น 081-234-5678"
                  data-testid="checkout-shipping-phone"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="shippingAddress"
                  className="mb-1.5 block text-sm font-medium text-zinc-700"
                >
                  ที่อยู่จัดส่ง
                </label>
                <textarea
                  id="shippingAddress"
                  name="shippingAddress"
                  required
                  minLength={10}
                  maxLength={500}
                  rows={3}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="บ้านเลขที่ อาคาร ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
                  data-testid="checkout-shipping-address"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Payment Method Selection */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-base font-semibold text-zinc-900">
              วิธีการชำระเงิน
            </h2>

            <div className="space-y-3" role="radiogroup" aria-label="วิธีการชำระเงิน">
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = paymentMethod === option.value;
                return (
                  <label
                    key={option.value}
                    data-testid={`payment-option-${option.value}`}
                    className={`flex cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-colors ${
                      selected
                        ? "border-zinc-900 bg-zinc-50/80 ring-1 ring-zinc-900"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.value}
                      checked={selected}
                      onChange={() => setPaymentMethod(option.value)}
                      className="mt-1 h-4 w-4 accent-zinc-900"
                    />
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-zinc-900">
                        {option.title}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {option.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-zinc-900">
              สรุปคำสั่งซื้อ ({items.reduce((sum, i) => sum + i.quantity, 0)} ชิ้น)
            </h2>

            <ul className="mt-4 divide-y divide-zinc-100">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center gap-3 py-3"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-zinc-100 bg-zinc-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      className="h-full w-full object-contain p-1.5"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {item.product.name}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {formatTHB(item.product.price)} × {item.quantity}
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
                <span>{formatTHB(subtotal)}</span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>ค่าจัดส่ง</span>
                <span className="font-medium text-emerald-600">ฟรี</span>
              </div>
              <div className="flex justify-between border-t border-zinc-100 pt-3 text-base font-bold text-zinc-900">
                <span>ยอดสุทธิ</span>
                <span data-testid="checkout-total">{formatTHB(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              data-testid="checkout-submit-button"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>กำลังสร้างคำสั่งซื้อ...</span>
                </>
              ) : paymentMethod === "COD" ? (
                <span>ยืนยันสั่งซื้อ (เก็บเงินปลายทาง)</span>
              ) : (
                <span>ดำเนินการชำระเงิน</span>
              )}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
