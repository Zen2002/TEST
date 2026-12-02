import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, requireAdmin } from "@/lib/auth";
import { BANGKOK_TIMEZONE } from "@/lib/constants";
import { getBangkokDateKey, getBangkokMonthKey } from "@/lib/format";

function buildRecentBangkokDays(days: number, now: Date) {
  const result: Array<{ date: string; label: string; revenue: number; orders: number }> = [];
  const labelFmt = new Intl.DateTimeFormat("th-TH", {
    timeZone: BANGKOK_TIMEZONE,
    day: "numeric",
    month: "short",
  });

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    result.push({
      date: getBangkokDateKey(d),
      label: labelFmt.format(d),
      revenue: 0,
      orders: 0,
    });
  }
  return result;
}

function buildRecentBangkokMonths(months: number, now: Date) {
  const currentKey = getBangkokMonthKey(now); // YYYY-MM
  const [curYear, curMonth] = currentKey.split("-").map(Number);

  const labelFmt = new Intl.DateTimeFormat("th-TH", {
    timeZone: BANGKOK_TIMEZONE,
    month: "short",
    year: "2-digit",
  });

  const result: Array<{ month: string; label: string; revenue: number; orders: number }> = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(curYear, curMonth - 1 - i, 15, 0, 0, 0));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    result.push({
      month: `${y}-${m}`,
      label: labelFmt.format(d),
      revenue: 0,
      orders: 0,
    });
  }
  return result;
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;

  try {
    const url = new URL(request.url);
    const daysRaw = Number(url.searchParams.get("days") ?? "14");
    const monthsRaw = Number(url.searchParams.get("months") ?? "6");
    const days = Number.isInteger(daysRaw) && daysRaw >= 1 && daysRaw <= 90 ? daysRaw : 14;
    const months =
      Number.isInteger(monthsRaw) && monthsRaw >= 1 && monthsRaw <= 24 ? monthsRaw : 6;

    const [orders, products] = await Promise.all([
      prisma.order.findMany({
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        include: { category: { select: { id: true, name: true, slug: true } } },
        orderBy: { stock: "asc" },
      }),
    ]);

    const now = new Date();
    const dailyBuckets = buildRecentBangkokDays(days, now);
    const dailyMap = new Map(dailyBuckets.map((b) => [b.date, b]));

    const monthlyBuckets = buildRecentBangkokMonths(months, now);
    const monthlyMap = new Map(monthlyBuckets.map((b) => [b.month, b]));

    let totalRevenue = 0;
    let totalOrders = 0;
    let pendingOrdersCount = 0;

    const productSalesMap = new Map<
      string,
      {
        productId: string | null;
        productName: string;
        productImage: string;
        unitsSold: number;
        revenue: number;
      }
    >();

    for (const order of orders) {
      if (order.status === "Pending") {
        pendingOrdersCount += 1;
      }
      if (order.status === "Cancelled") {
        continue;
      }

      totalRevenue += order.total;
      totalOrders += 1;

      const dayKey = getBangkokDateKey(order.createdAt);
      const dayBucket = dailyMap.get(dayKey);
      if (dayBucket) {
        dayBucket.revenue += order.total;
        dayBucket.orders += 1;
      }

      const monthKey = getBangkokMonthKey(order.createdAt);
      const monthBucket = monthlyMap.get(monthKey);
      if (monthBucket) {
        monthBucket.revenue += order.total;
        monthBucket.orders += 1;
      }

      for (const item of order.items) {
        const key = item.productId ?? `name:${item.productName}`;
        const existing = productSalesMap.get(key);
        const lineRevenue = item.unitPrice * item.quantity;
        if (existing) {
          existing.unitsSold += item.quantity;
          existing.revenue += lineRevenue;
        } else {
          productSalesMap.set(key, {
            productId: item.productId,
            productName: item.productName,
            productImage: item.productImage,
            unitsSold: item.quantity,
            revenue: lineRevenue,
          });
        }
      }
    }

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
      .slice(0, 5);

    const lowStockProducts = products
      .filter((p) => p.stock <= p.lowStockThreshold)
      .map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        imageUrl: p.imageUrl,
        price: p.price,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        categoryName: p.category.name,
      }));

    return NextResponse.json(
      {
        kpis: {
          totalRevenue,
          totalOrders,
          allOrdersCount: orders.length,
          pendingOrdersCount,
          lowStockCount: lowStockProducts.length,
          activeProductsCount: products.length,
        },
        dailySales: dailyBuckets,
        monthlySales: monthlyBuckets,
        topProducts,
        lowStockProducts,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("GET /api/admin/dashboard error:", err);
    return apiError(
      "INTERNAL_ERROR",
      "ไม่สามารถโหลดข้อมูลแดชบอร์ดได้",
      500
    );
  }
}
