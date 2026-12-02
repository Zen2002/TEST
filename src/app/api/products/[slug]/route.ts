import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug: rawSlug } = await context.params;
    const slug = rawSlug?.trim();

    if (!slug) {
      return apiError("NOT_FOUND", "ไม่พบสินค้าที่ต้องการ", 404);
    }

    const product = await prisma.product.findFirst({
      where: {
        isActive: true,
        OR: [{ slug }, { id: slug }],
      },
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    if (!product) {
      return apiError("NOT_FOUND", "ไม่พบสินค้าที่ต้องการ", 404);
    }

    return NextResponse.json(
      { product },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/products/[slug] error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถโหลดรายละเอียดสินค้าได้", 500);
  }
}
