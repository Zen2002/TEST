import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/auth";
import { formatZodError, productQuerySchema } from "@/lib/validators";
import {
  buildProductOrderBy,
  buildProductWhere,
  extractProductQueryRaw,
} from "@/lib/catalog";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const rawParams = extractProductQueryRaw(url.searchParams);
    const parsed = productQuerySchema.safeParse(rawParams);

    if (!parsed.success) {
      const { message, details } = formatZodError(parsed.error);
      return apiError("VALIDATION_ERROR", message, 400, details);
    }

    const { q, category, minPrice, maxPrice, featured, sort, page, limit } =
      parsed.data;

    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      return apiError(
        "VALIDATION_ERROR",
        "ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด",
        400,
        { minPrice: ["ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด"] }
      );
    }

    const where = buildProductWhere({
      q,
      category,
      minPrice,
      maxPrice,
      featured,
    });
    const orderBy = buildProductOrderBy(sort);

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      }),
      prisma.product.count({ where }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        products,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/products error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถโหลดรายการสินค้าได้", 500);
  }
}
