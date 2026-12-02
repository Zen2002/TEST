"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  Clock,
  Loader2,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { formatTHB } from "@/lib/format";
import {
  SalesChart,
  type DailySalesPoint,
  type MonthlySalesPoint,
} from "@/components/admin/SalesChart";

interface DashboardResponse {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    allOrdersCount: number;
    pendingOrdersCount: number;
    lowStockCount: number;
    activeProductsCount: number;
  };
  dailySales: DailySalesPoint[];
  monthlySales: MonthlySalesPoint[];
  topProducts: Array<{
    productId: string | null;
    productName: string;
    productImage: string;
    unitsSold: number;
    revenue: number;
  }>;
  lowStockProducts: Array<{
    id: string;
    name: string;
    slug: string;
    imageUrl: string;
    price: number;
    stock: number;
    lowStockThreshold: number;
    categoryName: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/dashboard?days=14&months=6", {
          cache: "no-store",
        });
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setErrorMsg(json?.error?.message ?? "ไม่สามารถโหลดแดชบอร์ดได้");
          return;
        }
        setData(json);
      } catch {
        if (active) setErrorMsg("เกิดข้อผิดพลาดในการเชื่อมต่อ");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-zinc-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>กำลังโหลดข้อมูลแดชบอร์ด...</span>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
        {errorMsg ?? "ไม่พบข้อมูลแดชบอร์ด"}
      </div>
    );
  }

  const kpiCards = [
    {
      label: "ยอดขายรวม",
      value: formatTHB(data.kpis.totalRevenue),
      sub: "ไม่รวมออเดอร์ที่ยกเลิก",
      icon: Banknote,
      testId: "kpi-total-revenue",
    },
    {
      label: "คำสั่งซื้อทั้งหมด",
      value: `${data.kpis.totalOrders.toLocaleString("th-TH")} รายการ`,
      sub: `รวมยกเลิก ${data.kpis.allOrdersCount} รายการ`,
      icon: ShoppingBag,
      testId: "kpi-total-orders",
    },
    {
      label: "รอดำเนินการ",
      value: `${data.kpis.pendingOrdersCount.toLocaleString("th-TH")} รายการ`,
      sub: "รอตรวจสอบ / ชำระเงิน",
      icon: Clock,
      testId: "kpi-pending-orders",
    },
    {
      label: "สินค้าใกล้หมดสต็อก",
      value: `${data.kpis.lowStockCount.toLocaleString("th-TH")} รายการ`,
      sub: `จากสินค้าเปิดขาย ${data.kpis.activeProductsCount} รายการ`,
      icon: AlertTriangle,
      testId: "kpi-low-stock",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          แดชบอร์ดภาพรวมร้านค้า
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          สรุปยอดขาย สินค้าขายดี และการแจ้งเตือนสต็อกแบบเรียลไทม์
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              data-testid={card.testId}
              className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-500">{card.label}</p>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-zinc-500">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Daily / Monthly Sales Chart */}
      <SalesChart
        dailySales={data.dailySales}
        monthlySales={data.monthlySales}
      />

      {/* Bottom 2-column: Top Selling Products + Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Top Selling */}
        <section
          data-testid="admin-top-products"
          className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-zinc-700" />
              <h2 className="text-base font-semibold text-zinc-900">
                สินค้าขายดี 5 อันดับแรก
              </h2>
            </div>
          </div>

          {data.topProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              ยังไม่มีข้อมูลยอดขายสินค้า
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {data.topProducts.map((item, idx) => (
                <li
                  key={`${item.productId ?? item.productName}-${idx}`}
                  className="flex items-center gap-3 py-3"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-700">
                    {idx + 1}
                  </span>
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-zinc-100 bg-zinc-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.productImage}
                      alt={item.productName}
                      className="h-full w-full object-contain p-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {item.productName}
                    </p>
                    <p className="text-xs text-zinc-500">
                      ขายแล้ว {item.unitsSold} ชิ้น
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-zinc-900">
                    {formatTHB(item.revenue)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Low Stock Alert */}
        <section
          data-testid="admin-low-stock-alerts"
          className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <h2 className="text-base font-semibold text-zinc-900">
                แจ้งเตือนสินค้าใกล้หมดสต็อก
              </h2>
            </div>
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 hover:text-zinc-900"
            >
              <span>จัดการสต็อก</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.lowStockProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-emerald-700">
              สต็อกสินค้าทุกรายการอยู่ในระดับปกติ
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {data.lowStockProducts.map((product) => (
                <li
                  key={product.id}
                  className="flex items-center gap-3 py-3"
                >
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-zinc-100 bg-zinc-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-full w-full object-contain p-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-zinc-900">
                      {product.name}
                    </p>
                    <p className="text-xs text-zinc-500">
                      {product.categoryName} • เกณฑ์แจ้งเตือน ≤{" "}
                      {product.lowStockThreshold} ชิ้น
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      product.stock === 0
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }`}
                  >
                    {product.stock === 0
                      ? "สินค้าหมด"
                      : `เหลือ ${product.stock} ชิ้น`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
