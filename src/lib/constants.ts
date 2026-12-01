export const SESSION_COOKIE_NAME = "techstore_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days (604800)
export const GUEST_CART_STORAGE_KEY = "techstore_guest_cart";
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;
export const BANGKOK_TIMEZONE = "Asia/Bangkok";

export const USER_ROLES = ["CUSTOMER", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ORDER_STATUSES = [
  "Pending",
  "Paid",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_PROGRESS_STEPS = [
  "Pending",
  "Paid",
  "Processing",
  "Shipped",
  "Delivered",
] as const;

export const PAYMENT_METHODS = ["PROMPTPAY", "CREDIT_CARD", "COD"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  Pending: "รอดำเนินการ",
  Paid: "ชำระเงินแล้ว",
  Processing: "กำลังจัดเตรียม",
  Shipped: "จัดส่งแล้ว",
  Delivered: "จัดส่งสำเร็จ",
  Cancelled: "ยกเลิก",
};

export const ORDER_STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Paid: "bg-blue-50 text-blue-700 border-blue-200",
  Processing: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Shipped: "bg-violet-50 text-violet-700 border-violet-200",
  Delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  PROMPTPAY: "พร้อมเพย์ (PromptPay QR)",
  CREDIT_CARD: "บัตรเครดิต / เดบิต",
  COD: "เก็บเงินปลายทาง (COD)",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "ยังไม่ชำระเงิน",
  PAID: "ชำระเงินแล้ว",
  FAILED: "ชำระเงินไม่สำเร็จ",
  REFUNDED: "คืนเงินแล้ว",
};

export const STOCK_STATUS_LABELS = {
  IN_STOCK: "มีสินค้า",
  LOW_STOCK: "ใกล้หมด",
  OUT_OF_STOCK: "สินค้าหมด",
} as const;
