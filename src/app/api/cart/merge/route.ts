import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAuth } from "@/lib/auth";
import { formatZodError, mergeCartSchema } from "@/lib/validators";
import { getSerializedUserCart } from "@/lib/cart";

export async function POST(request: Request) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = mergeCartSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  const userId = auth.user.id;

  // Deduplicate incoming guest items by productId (summing quantities)
  const incomingMap = new Map<string, number>();
  for (const item of parsed.data.items) {
    incomingMap.set(
      item.productId,
      (incomingMap.get(item.productId) ?? 0) + item.quantity
    );
  }

  if (incomingMap.size === 0) {
    const cart = await getSerializedUserCart(userId);
    return NextResponse.json({ ...cart, warnings: [] }, { status: 200 });
  }

  const productIds = Array.from(incomingMap.keys());
  const warnings: string[] = [];

  try {
    await prisma.$transaction(async (tx) => {
      const [products, existingItems] = await Promise.all([
        tx.product.findMany({
          where: { id: { in: productIds } },
          select: {
            id: true,
            name: true,
            stock: true,
            isActive: true,
          },
        }),
        tx.cartItem.findMany({
          where: {
            userId,
            productId: { in: productIds },
          },
          select: {
            productId: true,
            quantity: true,
          },
        }),
      ]);

      const productMap = new Map(products.map((p) => [p.id, p]));
      const existingMap = new Map(
        existingItems.map((i) => [i.productId, i.quantity])
      );

      for (const [productId, guestQty] of incomingMap.entries()) {
        const product = productMap.get(productId);

        if (!product || !product.isActive) {
          warnings.push(
            product
              ? `สินค้า "${product.name}" ไม่พร้อมจำหน่ายแล้ว จึงไม่ได้นำเข้าตะกร้า`
              : "สินค้าบางรายการไม่พร้อมจำหน่ายแล้ว จึงไม่ได้นำเข้าตะกร้า"
          );
          continue;
        }

        if (product.stock <= 0) {
          warnings.push(
            `สินค้า "${product.name}" หมดสต็อกแล้ว จึงไม่ได้นำเข้าตะกร้า`
          );
          continue;
        }

        const existingQty = existingMap.get(productId) ?? 0;
        const desiredQty = existingQty + guestQty;
        const maxAllowed = Math.min(product.stock, 99);
        const finalQty = Math.min(desiredQty, maxAllowed);

        if (desiredQty > maxAllowed) {
          warnings.push(
            `ปรับจำนวนสินค้า "${product.name}" เหลือ ${finalQty} ชิ้น ตามสต็อกคงเหลือ`
          );
        }

        await tx.cartItem.upsert({
          where: {
            userId_productId: {
              userId,
              productId,
            },
          },
          create: {
            userId,
            productId,
            quantity: finalQty,
          },
          update: {
            quantity: finalQty,
          },
        });
      }
    });

    const cart = await getSerializedUserCart(userId);
    return NextResponse.json({ ...cart, warnings }, { status: 200 });
  } catch (err) {
    console.error("POST /api/cart/merge error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถรวมตะกร้าสินค้าได้", 500);
  }
}
