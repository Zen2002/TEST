import { NextResponse } from "next/server";
import { apiError, requireAuth } from "@/lib/auth";
import { cancelOrderByActor, OrderDomainError } from "@/lib/orders";

export async function POST(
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
    const order = await cancelOrderByActor({
      orderId: id,
      actorUserId: auth.user.id,
      isAdmin: auth.user.role === "ADMIN",
    });

    return NextResponse.json({ order }, { status: 200 });
  } catch (err) {
    if (err instanceof OrderDomainError) {
      return apiError(err.code, err.message, err.status, err.details);
    }
    console.error("POST /api/orders/[id]/cancel error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถยกเลิกคำสั่งซื้อได้", 500);
  }
}
