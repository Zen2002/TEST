import crypto from "crypto";
import type { Order, OrderItem } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/constants";
import { getBangkokDateKey } from "@/lib/format";
import { isValidOrderTransition } from "@/lib/validators";

export interface OrderItemDTO {
  id: string;
  orderId: string;
  productId: string | null;
  productName: string;
  productImage: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderDTO {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  stockDeducted: boolean;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  paidAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
}

export type OrderWithItems = Order & { items: OrderItem[] };

export class OrderDomainError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "OrderDomainError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function generateOrderNumber(now = new Date()): string {
  const datePart = getBangkokDateKey(now).replace(/-/g, "");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `ORD-${datePart}-${suffix}`;
}

export function serializeOrder(order: OrderWithItems): OrderDTO {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    status: order.status as OrderStatus,
    paymentMethod: order.paymentMethod as PaymentMethod,
    paymentStatus: order.paymentStatus as PaymentStatus,
    stockDeducted: order.stockDeducted,
    shippingName: order.shippingName,
    shippingPhone: order.shippingPhone,
    shippingAddress: order.shippingAddress,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      productId: item.productId,
      productName: item.productName,
      productImage: item.productImage,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.unitPrice * item.quantity,
    })),
  };
}

export interface CreateOrderInput {
  userId: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  paymentMethod: PaymentMethod;
}

export interface CreateOrderResult {
  order: OrderDTO;
  requiresPaymentSimulation: boolean;
}

export async function createOrderFromCart(
  input: CreateOrderInput
): Promise<CreateOrderResult> {
  const { userId, shippingName, shippingPhone, shippingAddress, paymentMethod } =
    input;
  const isCod = paymentMethod === "COD";

  const createdOrder = await prisma.$transaction(async (tx) => {
    const cartItems = await tx.cartItem.findMany({
      where: { userId },
      include: { product: true },
      orderBy: { productId: "asc" },
    });

    if (cartItems.length === 0) {
      throw new OrderDomainError(
        "EMPTY_CART",
        "ตะกร้าสินค้าว่างเปล่า กรุณาเพิ่มสินค้าก่อนสั่งซื้อ",
        400
      );
    }

    for (const item of cartItems) {
      if (!item.product || !item.product.isActive) {
        throw new OrderDomainError(
          "PRODUCT_UNAVAILABLE",
          `สินค้า "${item.product?.name ?? "ไม่ทราบชื่อ"}" ไม่พร้อมจำหน่ายแล้ว กรุณาอัปเดตตะกร้าสินค้า`,
          409,
          { productId: item.productId }
        );
      }

      if (item.product.stock < item.quantity) {
        throw new OrderDomainError(
          "INSUFFICIENT_STOCK",
          `สินค้า "${item.product.name}" คงเหลือไม่เพียงพอ (คงเหลือ ${item.product.stock} ชิ้น)`,
          409,
          {
            productId: item.productId,
            productName: item.product.name,
            availableStock: item.product.stock,
            requestedQuantity: item.quantity,
          }
        );
      }
    }

    // For COD, deduct stock atomically immediately during order creation.
    if (isCod) {
      for (const item of cartItems) {
        const deducted = await tx.product.updateMany({
          where: {
            id: item.productId,
            isActive: true,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (deducted.count !== 1) {
          throw new OrderDomainError(
            "INSUFFICIENT_STOCK",
            `สินค้า "${item.product.name}" คงเหลือไม่เพียงพอสำหรับการสั่งซื้อ`,
            409,
            {
              productId: item.productId,
              productName: item.product.name,
            }
          );
        }
      }
    }

    const subtotal = cartItems.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );
    const shippingFee = 0;
    const total = subtotal + shippingFee;

    const order = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        status: "Pending",
        paymentMethod,
        paymentStatus: "UNPAID",
        stockDeducted: isCod,
        shippingName,
        shippingPhone,
        shippingAddress,
        subtotal,
        shippingFee,
        total,
        items: {
          create: cartItems.map((item) => ({
            productId: item.productId,
            productName: item.product.name,
            productImage: item.product.imageUrl,
            unitPrice: item.product.price,
            quantity: item.quantity,
          })),
        },
      },
      include: { items: true },
    });

    await tx.cartItem.deleteMany({ where: { userId } });

    return order;
  });

  return {
    order: serializeOrder(createdOrder),
    requiresPaymentSimulation: !isCod,
  };
}

export async function processOrderPayment(params: {
  orderId: string;
  userId: string;
  outcome: "SUCCESS" | "FAILURE";
}): Promise<OrderDTO> {
  const { orderId, userId, outcome } = params;

  const updatedOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          orderBy: { productId: "asc" },
        },
      },
    });

    if (!order) {
      throw new OrderDomainError("NOT_FOUND", "ไม่พบคำสั่งซื้อที่ต้องการ", 404);
    }

    if (order.userId !== userId) {
      throw new OrderDomainError(
        "FORBIDDEN",
        "คุณไม่มีสิทธิ์เข้าถึงคำสั่งซื้อนี้",
        403
      );
    }

    if (order.paymentMethod === "COD") {
      throw new OrderDomainError(
        "INVALID_PAYMENT_METHOD",
        "คำสั่งซื้อแบบเก็บเงินปลายทางไม่ต้องดำเนินการชำระเงินออนไลน์",
        400
      );
    }

    if (order.status === "Cancelled") {
      throw new OrderDomainError(
        "ORDER_CANCELLED",
        "ไม่สามารถชำระเงินได้ เนื่องจากคำสั่งซื้อถูกยกเลิกแล้ว",
        409
      );
    }

    if (order.paymentStatus === "PAID" || order.status !== "Pending") {
      throw new OrderDomainError(
        "ALREADY_PAID",
        "คำสั่งซื้อนี้ได้รับการชำระเงินเรียบร้อยแล้ว",
        409
      );
    }

    if (outcome === "FAILURE") {
      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          status: "Pending",
          paymentStatus: { in: ["UNPAID", "FAILED"] },
          stockDeducted: false,
        },
        data: {
          paymentStatus: "FAILED",
        },
      });

      if (updated.count !== 1) {
        throw new OrderDomainError(
          "ORDER_STATE_CONFLICT",
          "สถานะคำสั่งซื้อเปลี่ยนแปลงระหว่างดำเนินการ กรุณารีเฟรชหน้าเว็บ",
          409
        );
      }

      const fresh = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { items: true },
      });
      return fresh;
    }

    // outcome === "SUCCESS":
    // 1. Optimistically claim the order before deducting stock to block double-pay races.
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: "Pending",
        paymentStatus: { in: ["UNPAID", "FAILED"] },
        stockDeducted: false,
      },
      data: {
        status: "Paid",
        paymentStatus: "PAID",
        stockDeducted: true,
        paidAt: new Date(),
      },
    });

    if (claimed.count !== 1) {
      throw new OrderDomainError(
        "ALREADY_PAID",
        "คำสั่งซื้อนี้ถูกดำเนินการชำระเงินไปแล้ว",
        409
      );
    }

    // 2. Atomically deduct stock for every item; if any fails, throw to roll back entire tx.
    for (const item of order.items) {
      if (!item.productId) {
        throw new OrderDomainError(
          "PRODUCT_UNAVAILABLE",
          `สินค้า "${item.productName}" ไม่พร้อมจำหน่ายแล้ว`,
          409
        );
      }

      const deducted = await tx.product.updateMany({
        where: {
          id: item.productId,
          isActive: true,
          stock: { gte: item.quantity },
        },
        data: {
          stock: { decrement: item.quantity },
        },
      });

      if (deducted.count !== 1) {
        throw new OrderDomainError(
          "INSUFFICIENT_STOCK",
          `สินค้า "${item.productName}" ในสต็อกไม่เพียงพอสำหรับการชำระเงิน`,
          409,
          {
            productId: item.productId,
            productName: item.productName,
            requestedQuantity: item.quantity,
          }
        );
      }
    }

    const fresh = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: true },
    });
    return fresh;
  });

  return serializeOrder(updatedOrder);
}

export async function cancelOrderByActor(params: {
  orderId: string;
  actorUserId: string;
  isAdmin: boolean;
}): Promise<OrderDTO> {
  const { orderId, actorUserId, isAdmin } = params;

  const updatedOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          orderBy: { productId: "asc" },
        },
      },
    });

    if (!order) {
      throw new OrderDomainError("NOT_FOUND", "ไม่พบคำสั่งซื้อที่ต้องการ", 404);
    }

    if (!isAdmin && order.userId !== actorUserId) {
      throw new OrderDomainError(
        "FORBIDDEN",
        "คุณไม่มีสิทธิ์ยกเลิกคำสั่งซื้อนี้",
        403
      );
    }

    const currentStatus = order.status as OrderStatus;
    const paymentMethod = order.paymentMethod as PaymentMethod;

    if (!isAdmin && currentStatus !== "Pending") {
      throw new OrderDomainError(
        "CANNOT_CANCEL",
        "สามารถยกเลิกได้เฉพาะคำสั่งซื้อที่อยู่ในสถานะรอดำเนินการเท่านั้น",
        409
      );
    }

    if (!isValidOrderTransition(currentStatus, "Cancelled", paymentMethod)) {
      throw new OrderDomainError(
        "INVALID_STATUS_TRANSITION",
        "ไม่สามารถยกเลิกคำสั่งซื้อในสถานะปัจจุบันได้",
        409
      );
    }

    const nextPaymentStatus: PaymentStatus =
      order.paymentStatus === "PAID"
        ? "REFUNDED"
        : (order.paymentStatus as PaymentStatus);

    const updated = await tx.order.updateMany({
      where: {
        id: orderId,
        status: order.status,
        stockDeducted: order.stockDeducted,
      },
      data: {
        status: "Cancelled",
        stockDeducted: false,
        cancelledAt: new Date(),
        paymentStatus: nextPaymentStatus,
      },
    });

    if (updated.count !== 1) {
      throw new OrderDomainError(
        "ORDER_STATE_CONFLICT",
        "สถานะคำสั่งซื้อเปลี่ยนแปลงระหว่างดำเนินการ กรุณาลองใหม่อีกครั้ง",
        409
      );
    }

    // Restock ONLY if stock was actually deducted previously.
    if (order.stockDeducted) {
      for (const item of order.items) {
        if (!item.productId) continue;
        await tx.product.updateMany({
          where: { id: item.productId },
          data: {
            stock: { increment: item.quantity },
          },
        });
      }
    }

    const fresh = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { items: true },
    });
    return fresh;
  });

  return serializeOrder(updatedOrder);
}
