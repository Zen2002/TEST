import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/auth";

export async function GET() {
  try {
    const rawCategories = await prisma.category.findMany({
      orderBy: [{ createdAt: "asc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            products: {
              where: { isActive: true },
            },
          },
        },
      },
    });

    const categories = rawCategories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      description: cat.description,
      imageUrl: cat.imageUrl,
      productCount: cat._count.products,
      _count: cat._count,
    }));

    return NextResponse.json(
      { categories },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/categories error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถโหลดหมวดหมู่สินค้าได้", 500);
  }
}
