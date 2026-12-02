import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAdmin } from "@/lib/auth";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/constants";
import { serializeOrder } from "@/lib/orders";

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const url = new URL(request.url);
    const statusParam = url.searchParams.get("status")?.trim();
    const q = url.searchParams.get("q")?.trim();

    let statusFilter: OrderStatus | undefined;
    if (statusParam) {
      if (!(ORDER_STATUSES as readonly string[]).includes(statusParam)) {
        return apiError("VALIDATION_ERROR", "สถานะออเดอร์ไม่ถูกต้อง", 400);
      }
      statusFilter = statusParam as OrderStatus;
    }

    const orders = await prisma.order.findMany({
      where: {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(q
          ? {
              OR: [
                { orderNumber: { contains: q } },
                { shippingName: { contains: q } },
                { user: { email: { contains: q } } },
              ],
            }
          : {}),
      },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      {
        orders: orders.map((o) => ({
          ...serializeOrder(o),
          customer: o.user,
        })),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/orders error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถโหลดรายการออเดอร์ได้", 500);
  }
}
