import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAdmin } from "@/lib/auth";
import { parseProductSpecs, slugify } from "@/lib/format";
import { createProductSchema, formatZodError } from "@/lib/validators";

function serializeAdminProduct(
  p: {
    id: string;
    name: string;
    slug: string;
    description: string;
    specs: string;
    price: number;
    stock: number;
    lowStockThreshold: number;
    imageUrl: string;
    featured: boolean;
    isActive: boolean;
    categoryId: string;
    createdAt: Date;
    updatedAt: Date;
    category: { id: string; name: string; slug: string };
  }
) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    specs: parseProductSpecs(p.specs),
    price: p.price,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    imageUrl: p.imageUrl,
    featured: p.featured,
    isActive: p.isActive,
    categoryId: p.categoryId,
    category: p.category,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim();
    const categoryId = url.searchParams.get("categoryId")?.trim();
    const includeInactive = url.searchParams.get("includeInactive") !== "false";

    const products = await prisma.product.findMany({
      where: {
        ...(includeInactive ? {} : { isActive: true }),
        ...(categoryId ? { categoryId } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { slug: { contains: q } },
                { description: { contains: q } },
              ],
            }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json(
      { products: products.map(serializeAdminProduct) },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("GET /api/admin/products error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถโหลดรายการสินค้าได้", 500);
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) {
    const { message, details } = formatZodError(parsed.error);
    return apiError("VALIDATION_ERROR", message, 400, details);
  }

  const data = parsed.data;

  try {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
    });
    if (!category) {
      return apiError("NOT_FOUND", "ไม่พบหมวดหมู่สินค้าที่เลือก", 404);
    }

    let slug = data.slug ? data.slug.trim().toLowerCase() : slugify(data.name);
    const existingSlug = await prisma.product.findUnique({ where: { slug } });
    if (existingSlug) {
      if (data.slug) {
        return apiError(
          "SLUG_EXISTS",
          "Slug นี้ถูกใช้งานแล้ว กรุณาใช้ชื่ออื่น",
          409
        );
      }
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const created = await prisma.product.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
        specs: JSON.stringify(data.specs ?? {}),
        price: data.price,
        stock: data.stock,
        lowStockThreshold: data.lowStockThreshold,
        imageUrl: data.imageUrl,
        featured: data.featured,
        isActive: data.isActive,
        categoryId: data.categoryId,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json(
      { product: serializeAdminProduct(created) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/admin/products error:", err);
    return apiError("INTERNAL_ERROR", "ไม่สามารถสร้างสินค้าใหม่ได้", 500);
  }
}
