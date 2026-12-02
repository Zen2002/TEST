import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAdmin } from "@/lib/auth";
import {
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/constants";
import {
  adminUpdateOrderStatusSchema,
  formatZodError,
  isValidOrderTransition,
} from "@/lib/validators";
import {
  cancelOrderByActor,
  OrderDomainError,
  serializeOrder,
} from "@/lib/orders";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!order) {
      return apiError("NOT_FOUND", "ไม่พบคำสั่งซื้อที่ต้องการ", 404);
    }

    return NextResponse.json(
      {
        order: {
          ...serializeOrder(order),
          customer: order.user,
        },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/orders/[id] error:", err);
    return apiError(
      "INTERNAL_ERROR",
      "ไม่สามารถโหลดรายละเอียดคำสั่งซื้อได้",
      500
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return apiError("VALIDATION_ERROR", "รหัสคำสั่งซื้อไม่ถูกต้อง", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = adminUpdateOrderStatusSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  const nextStatus = parsed.data.status;

  try {
    // Delegate cancellation to shared atomic cancel+restock service
    if (nextStatus === "Cancelled") {
      const cancelled = await cancelOrderByActor({
        orderId: id,
        actorUserId: auth.user.id,
        isAdmin: true,
      });
      return NextResponse.json({ order: cancelled }, { status: 200 });
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: { items: { orderBy: { productId: "asc" } } },
      });

      if (!order) {
        throw new OrderDomainError(
          "NOT_FOUND",
          "ไม่พบคำสั่งซื้อที่ต้องการ",
          404
        );
      }

      const currentStatus = order.status as OrderStatus;
      const paymentMethod = order.paymentMethod as PaymentMethod;

      if (!isValidOrderTransition(currentStatus, nextStatus, paymentMethod)) {
        throw new OrderDomainError(
          "INVALID_STATUS_TRANSITION",
          `ไม่สามารถเปลี่ยนสถานะจาก "${currentStatus}" เป็น "${nextStatus}" ได้`,
          409
        );
      }

      const needsStockDeduction =
        nextStatus === "Paid" && !order.stockDeducted;

      const updateData: {
        status: OrderStatus;
        paymentStatus?: string;
        stockDeducted?: boolean;
        paidAt?: Date;
      } = {
        status: nextStatus,
      };

      if (nextStatus === "Paid") {
        updateData.paymentStatus = "PAID";
        updateData.stockDeducted = true;
        updateData.paidAt = order.paidAt ?? new Date();
      } else if (nextStatus === "Delivered" && paymentMethod === "COD") {
        updateData.paymentStatus = "PAID";
        updateData.paidAt = order.paidAt ?? new Date();
      }

      const res = await tx.order.updateMany({
        where: {
          id,
          status: order.status,
          stockDeducted: order.stockDeducted,
        },
        data: updateData,
      });

      if (res.count !== 1) {
        throw new OrderDomainError(
          "ORDER_STATE_CONFLICT",
          "สถานะคำสั่งซื้อเปลี่ยนแปลงระหว่างดำเนินการ กรุณารีเฟรช",
          409
        );
      }

      if (needsStockDeduction) {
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
            data: { stock: { decrement: item.quantity } },
          });
          if (deducted.count !== 1) {
            throw new OrderDomainError(
              "INSUFFICIENT_STOCK",
              `สินค้า "${item.productName}" ในสต็อกไม่เพียงพอสำหรับการยืนยันการชำระเงิน`,
              409
            );
          }
        }
      }

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: {
          items: true,
          user: { select: { id: true, name: true, email: true } },
        },
      });
    });

    return NextResponse.json(
      {
        order: {
          ...serializeOrder(updatedOrder),
          customer: updatedOrder.user,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof OrderDomainError) {
      return apiError(err.code, err.message, err.status, err.details);
    }
    console.error("PATCH /api/admin/orders/[id] error:", err);
    return apiError(
      "INTERNAL_ERROR",
      "ไม่สามารถอัปเดตสถานะคำสั่งซื้อได้",
      500
    );
  }
}
