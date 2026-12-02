import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAuth } from "@/lib/auth";
import { formatZodError, updateCartItemSchema } from "@/lib/validators";
import { getSerializedUserCart } from "@/lib/cart";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { productId: rawProductId } = await context.params;
  const productId = rawProductId?.trim();
  if (!productId) {
    return apiError("NOT_FOUND", "ไม่พบสินค้านี้ในตะกร้า", 404);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = updateCartItemSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  const { quantity } = parsed.data;
  const userId = auth.user.id;

  try {
    if (quantity === 0) {
      await prisma.cartItem.deleteMany({
        where: { userId, productId },
      });
      const cart = await getSerializedUserCart(userId);
      return NextResponse.json(cart, { status: 200 });
    }

    const existing = await prisma.cartItem.findUnique({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
    });

    if (!existing) {
      return apiError("NOT_FOUND", "ไม่พบสินค้านี้ในตะกร้า", 404);
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product || !product.isActive) {
      return apiError("NOT_FOUND", "ไม่พบสินค้าที่ต้องการ", 404);
    }

    if (product.stock <= 0) {
      return apiError("OUT_OF_STOCK", "สินค้าหมดชั่วคราว", 409);
    }

    if (quantity > product.stock) {
      return apiError(
        "INSUFFICIENT_STOCK",
        `สินค้าในสต็อกไม่เพียงพอ (คงเหลือ ${product.stock} ชิ้น)`,
        409,
        { availableStock: product.stock }
      );
    }

    await prisma.cartItem.update({
      where: {
        userId_productId: {
          userId,
          productId,
        },
      },
      data: { quantity },
    });

    const cart = await getSerializedUserCart(userId);
    return NextResponse.json(cart, { status: 200 });
  } catch (err) {
    console.error("PATCH /api/cart/[productId] error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถอัปเดตจำนวนสินค้าได้", 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ productId: string }> }
) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const { productId: rawProductId } = await context.params;
  const productId = rawProductId?.trim();
  const userId = auth.user.id;

  try {
    if (productId) {
      await prisma.cartItem.deleteMany({
        where: { userId, productId },
      });
    }
    const cart = await getSerializedUserCart(userId);
    return NextResponse.json(cart, { status: 200 });
  } catch (err) {
    console.error("DELETE /api/cart/[productId] error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถลบสินค้าออกจากตะกร้าได้", 500);
  }
}
