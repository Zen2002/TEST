import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAuth } from "@/lib/auth";
import { serializeOrder } from "@/lib/orders";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return apiError("VALIDATION_ERROR", "รหัสคำสั่งซื้อไม่ถูกต้อง", 400);
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) {
      return apiError("NOT_FOUND", "ไม่พบคำสั่งซื้อที่ต้องการ", 404);
    }

    if (order.userId !== auth.user.id && auth.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "คุณไม่มีสิทธิ์เข้าถึงคำสั่งซื้อนี้", 403);
    }

    return NextResponse.json(
      { order: serializeOrder(order) },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/orders/[id] error:", err);
    return apiError(
      "INTERNAL_ERROR",
      "ไม่สามารถโหลดรายละเอียดคำสั่งซื้อได้",
      500
    );
  }
}
