import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAuth } from "@/lib/auth";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";
import { createOrderSchema, formatZodError } from "@/lib/validators";
import {
  createOrderFromCart,
  OrderDomainError,
  serializeOrder,
} from "@/lib/orders";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  try {
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status")?.trim();

    let statusFilter: OrderStatus | undefined;
    if (statusParam) {
      if (!(ORDER_STATUSES as readonly string[]).includes(statusParam)) {
        return apiError("VALIDATION_ERROR", "สถานะคำสั่งซื้อไม่ถูกต้อง", 400);
      }
      statusFilter = statusParam as OrderStatus;
    }

    const orders = await prisma.order.findMany({
      where: {
        userId: auth.user.id,
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      { orders: orders.map(serializeOrder) },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return apiError(
      "INTERNAL_ERROR",
      "ไม่สามารถโหลดประวัติคำสั่งซื้อได้",
      500
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  try {
    const result = await createOrderFromCart({
      userId: auth.user.id,
      shippingName: parsed.data.shippingName,
      shippingPhone: parsed.data.shippingPhone,
      shippingAddress: parsed.data.shippingAddress,
      paymentMethod: parsed.data.paymentMethod,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof OrderDomainError) {
      return apiError(err.code, err.message, err.status, err.details);
    }
    console.error("POST /api/orders error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถสร้างคำสั่งซื้อได้", 500);
  }
}
