import { z } from "zod";
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/constants";

// --- Auth Schemas ---

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "กรุณากรอกชื่อ-นามสกุลอย่างน้อย 2 ตัวอักษร")
    .max(100, "ชื่อ-นามสกุลต้องไม่เกิน 100 ตัวอักษร"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("รูปแบบอีเมลไม่ถูกต้อง"),
  password: z
    .string()
    .min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร")
    .max(100, "รหัสผ่านต้องไม่เกิน 100 ตัวอักษร"),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("รูปแบบอีเมลไม่ถูกต้อง"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

// --- Product Schemas ---

export const imageUrlSchema = z
  .string()
  .trim()
  .min(1, "กรุณาระบุลิงก์รูปภาพ")
  .refine(
    (v) => v.startsWith("/") || /^https?:\/\/.+/.test(v),
    "ลิงก์รูปภาพต้องขึ้นต้นด้วย / หรือ http(s)://"
  );

export const productSpecsInputSchema = z.union([
  z.record(z.string(), z.string()),
  z
    .string()
    .transform((raw, ctx) => {
      const trimmed = raw.trim();
      if (!trimmed) return {} as Record<string, string>;
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "ข้อมูลสเปกต้องเป็น JSON Object",
          });
          return z.NEVER;
        }
        const normalized: Record<string, string> = {};
        for (const [k, v] of Object.entries(
          parsed as Record<string, unknown>
        )) {
          if (v !== null && v !== undefined) {
            normalized[k] = String(v);
          }
        }
        return normalized;
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "รูปแบบ JSON ของสเปกไม่ถูกต้อง",
        });
        return z.NEVER;
      }
    }),
]);

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "กรุณากรอกชื่อสินค้าอย่างน้อย 2 ตัวอักษร")
    .max(160, "ชื่อสินค้าต้องไม่เกิน 160 ตัวอักษร"),
  slug: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug ต้องเป็นตัวอักษรภาษาอังกฤษพิมพ์เล็ก ตัวเลข และขีดกลางเท่านั้น"
    )
    .optional(),
  description: z
    .string()
    .trim()
    .min(5, "กรุณากรอกรายละเอียดสินค้าอย่างน้อย 5 ตัวอักษร")
    .max(2000, "รายละเอียดสินค้าต้องไม่เกิน 2,000 ตัวอักษร"),
  specs: productSpecsInputSchema.default({}),
  price: z
    .number()
    .int("ราคาต้องเป็นจำนวนเต็ม (บาท)")
    .min(1, "ราคาต้องมากกว่า 0 บาท"),
  stock: z
    .number()
    .int("จำนวนสต็อกต้องเป็นจำนวนเต็ม")
    .min(0, "จำนวนสต็อกต้องไม่ติดลบ"),
  lowStockThreshold: z
    .number()
    .int("เกณฑ์แจ้งเตือนสต็อกต้องเป็นจำนวนเต็ม")
    .min(0, "เกณฑ์แจ้งเตือนสต็อกต้องไม่ติดลบ")
    .default(5),
  imageUrl: imageUrlSchema,
  featured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  categoryId: z.string().min(1, "กรุณาเลือกหมวดหมู่สินค้า"),
});

export const updateProductSchema = createProductSchema.partial();

export const productQuerySchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  featured: z.enum(["true", "false"]).optional(),
  sort: z
    .enum(["newest", "price_asc", "price_desc", "name_asc"])
    .default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

// --- Cart Schemas ---

export const addToCartSchema = z.object({
  productId: z.string().min(1, "กรุณาระบุสินค้า"),
  quantity: z
    .number()
    .int("จำนวนสินค้าต้องเป็นจำนวนเต็ม")
    .min(1, "จำนวนสินค้าต้องอย่างน้อย 1 ชิ้น")
    .max(99, "จำนวนสินค้าสูงสุด 99 ชิ้นต่อรายการ"),
});

export const updateCartItemSchema = z.object({
  quantity: z
    .number()
    .int("จำนวนสินค้าต้องเป็นจำนวนเต็ม")
    .min(0, "จำนวนสินค้าต้องไม่ติดลบ")
    .max(99, "จำนวนสินค้าสูงสุด 99 ชิ้นต่อรายการ"),
});

export const mergeCartSchema = z.object({
  items: z.array(addToCartSchema).max(50),
});

// --- Order & Payment Schemas ---

export const createOrderSchema = z.object({
  shippingName: z
    .string()
    .trim()
    .min(2, "กรุณากรอกชื่อผู้รับอย่างน้อย 2 ตัวอักษร")
    .max(100, "ชื่อผู้รับต้องไม่เกิน 100 ตัวอักษร"),
  shippingPhone: z
    .string()
    .trim()
    .min(9, "กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง")
    .max(20, "เบอร์โทรศัพท์ต้องไม่เกิน 20 ตัวอักษร")
    .regex(/^[0-9+\-\s()]+$/, "รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง"),
  shippingAddress: z
    .string()
    .trim()
    .min(10, "กรุณากรอกที่อยู่จัดส่งให้ครบถ้วน")
    .max(500, "ที่อยู่จัดส่งต้องไม่เกิน 500 ตัวอักษร"),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    errorMap: () => ({ message: "กรุณาเลือกวิธีชำระเงินที่ถูกต้อง" }),
  }),
});

export const payOrderSchema = z.object({
  outcome: z.enum(["SUCCESS", "FAILURE"], {
    errorMap: () => ({ message: "ผลลัพธ์การชำระเงินต้องเป็น SUCCESS หรือ FAILURE" }),
  }),
});

export const adminUpdateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES, {
    errorMap: () => ({ message: "สถานะออเดอร์ไม่ถูกต้อง" }),
  }),
});

// --- Order State Machine ---

export function isValidOrderTransition(
  current: OrderStatus,
  next: OrderStatus,
  paymentMethod?: PaymentMethod
): boolean {
  if (current === next) return false;

  switch (current) {
    case "Pending":
      if (next === "Paid" || next === "Cancelled") return true;
      if (next === "Processing") return paymentMethod === "COD";
      return false;
    case "Paid":
      return next === "Processing" || next === "Cancelled";
    case "Processing":
      return next === "Shipped" || next === "Cancelled";
    case "Shipped":
      return next === "Delivered" || next === "Cancelled";
    case "Delivered":
    case "Cancelled":
      return false;
    default:
      return false;
  }
}

export function getAllowedNextStatuses(
  current: OrderStatus,
  paymentMethod?: PaymentMethod
): OrderStatus[] {
  return ORDER_STATUSES.filter((next) =>
    isValidOrderTransition(current, next, paymentMethod)
  );
}

// --- Zod Error Formatter ---

export function formatZodError(error: z.ZodError): {
  message: string;
  details: Record<string, string[] | undefined>;
} {
  const firstIssue = error.issues[0];
  return {
    message: firstIssue?.message ?? "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
    details: error.flatten().fieldErrors,
  };
}
