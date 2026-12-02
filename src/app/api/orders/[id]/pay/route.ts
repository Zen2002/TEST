import { NextResponse } from "next/server";
import { apiError, requireAuth } from "@/lib/auth";
import { formatZodError, payOrderSchema } from "@/lib/validators";
import { OrderDomainError, processOrderPayment } from "@/lib/orders";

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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = payOrderSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  try {
    const order = await processOrderPayment({
      orderId: id,
      userId: auth.user.id,
      outcome: parsed.data.outcome,
    });

    return NextResponse.json({ order }, { status: 200 });
  } catch (err) {
    if (err instanceof OrderDomainError) {
      return apiError(err.code, err.message, err.status, err.details);
    }
    console.error("POST /api/orders/[id]/pay error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถดำเนินการชำระเงินได้", 500);
  }
}
