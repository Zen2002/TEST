import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAuth } from "@/lib/auth";
import { addToCartSchema, formatZodError } from "@/lib/validators";
import { getSerializedUserCart } from "@/lib/cart";

export async function GET(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  try {
    const cart = await getSerializedUserCart(auth.user.id);
    return NextResponse.json(cart, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("GET /api/cart error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถโหลดข้อมูลตะกร้าสินค้าได้", 500);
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

  const parsed = addToCartSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  const { productId, quantity } = parsed.data;
  const userId = auth.user.id;

  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product || !product.isActive) {
      return apiError("NOT_FOUND", "ไม่พบสินค้าที่ต้องการ", 404);
    }

    if (product.stock <= 0) {
      return apiError(
        "OUT_OF_STOCK",
        "สินค้าหมดชั่วคราว ไม่สามารถเพิ่มลงตะกร้าได้",
        409
      );
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
    });

    const nextQty = (existing?.quantity ?? 0) + quantity;

    if (nextQty > product.stock) {
      return apiError(
        "INSUFFICIENT_STOCK",
        `สินค้าในสต็อกไม่เพียงพอ (คงเหลือ ${product.stock} ชิ้น)`,
        409,
        {
          availableStock: product.stock,
          currentInCart: existing?.quantity ?? 0,
        }
      );
    }

    if (nextQty > 99) {
      return apiError(
        "VALIDATION_ERROR",
        "จำนวนสินค้าสูงสุด 99 ชิ้นต่อรายการ",
        400
      );
    }

    await prisma.cartItem.upsert({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
      create: {
        userId,
        productId,
        quantity: nextQty,
      },
      update: {
        quantity: nextQty,
      },
    });

    const cart = await getSerializedUserCart(userId);
    return NextResponse.json(cart, { status: 200 });
  } catch (err) {
    console.error("POST /api/cart error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถเพิ่มสินค้าลงตะกร้าได้", 500);
  }
}
