import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAdmin } from "@/lib/auth";
import { parseProductSpecs } from "@/lib/format";
import { formatZodError, updateProductSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return apiError("VALIDATION_ERROR", "รหัสสินค้าไม่ถูกต้อง", 400);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  const data = parsed.data;

  try {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return apiError("NOT_FOUND", "ไม่พบสินค้าที่ต้องการแก้ไข", 404);
    }

    if (data.categoryId) {
      const cat = await prisma.category.findUnique({
        where: { id: data.categoryId },
      });
      if (!cat) {
        return apiError("NOT_FOUND", "ไม่พบหมวดหมู่สินค้าที่เลือก", 404);
      }
    }

    if (data.slug && data.slug !== existing.slug) {
      const dup = await prisma.product.findUnique({
        where: { slug: data.slug },
      });
      if (dup) {
        return apiError("SLUG_EXISTS", "Slug นี้ถูกใช้งานแล้ว", 409);
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.slug !== undefined ? { slug: data.slug } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.specs !== undefined
          ? { specs: JSON.stringify(data.specs) }
          : {}),
        ...(data.price !== undefined ? { price: data.price } : {}),
        ...(data.stock !== undefined ? { stock: data.stock } : {}),
        ...(data.lowStockThreshold !== undefined
          ? { lowStockThreshold: data.lowStockThreshold }
          : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl } : {}),
        ...(data.featured !== undefined ? { featured: data.featured } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.categoryId !== undefined
          ? { categoryId: data.categoryId }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json(
      {
        product: {
          ...updated,
          specs: parseProductSpecs(updated.specs),
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("PATCH /api/admin/products/[id] error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถแก้ไขสินค้าได้", 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return apiError("VALIDATION_ERROR", "รหัสสินค้าไม่ถูกต้อง", 400);
  }

  try {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return apiError("NOT_FOUND", "ไม่พบสินค้าที่ต้องการลบ", 404);
    }

    const referencedCount = await prisma.orderItem.count({
      where: { productId: id },
    });

    if (referencedCount > 0) {
      // Soft-delete so historical order references remain intact
      await prisma.$transaction([
        prisma.cartItem.deleteMany({ where: { productId: id } }),
        prisma.product.update({
          where: { id },
          data: { isActive: false, featured: false },
        }),
      ]);

      return NextResponse.json(
        {
          deleted: true,
          mode: "soft",
          message: "ปิดการขายสินค้าเรียบร้อยแล้ว (เก็บประวัติในออเดอร์เดิม)",
        },
        { status: 200 }
      );
    }

    await prisma.product.delete({ where: { id } });

    return NextResponse.json(
      {
        deleted: true,
        mode: "hard",
        message: "ลบสินค้าออกจากระบบเรียบร้อยแล้ว",
      },
      { status: 200 }
    );
  } catch (err) {
    console.error("DELETE /api/admin/products/[id] error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถลบสินค้าได้", 500);
  }
}
