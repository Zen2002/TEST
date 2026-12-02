"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatTHB } from "@/lib/format";

export interface DailySalesPoint {
  date: string;
  label: string;
  revenue: number;
  orders: number;
}

export interface MonthlySalesPoint {
  month: string;
  label: string;
  revenue: number;
  orders: number;
}

interface SalesChartProps {
  dailySales: DailySalesPoint[];
  monthlySales: MonthlySalesPoint[];
}

export function SalesChart({ dailySales, monthlySales }: SalesChartProps) {
  const [mode, setMode] = useState<"daily" | "monthly">("daily");

  return (
    <section
      data-testid="admin-sales-chart"
      className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">
            กราฟสรุปยอดขาย ({mode === "daily" ? "14 วันล่าสุด" : "6 เดือนล่าสุด"})
          </h2>
          <p className="text-xs text-zinc-500">
            คำนวณจากคำสั่งซื้อทั้งหมดที่ไม่ถูกยกเลิก (เวลาประเทศไทย UTC+7)
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-1"
          role="tablist"
          aria-label="ช่วงเวลากราฟยอดขาย"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "daily"}
            onClick={() => setMode("daily")}
            data-testid="sales-chart-toggle-daily"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "daily"
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            รายวัน
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "monthly"}
            onClick={() => setMode("monthly")}
            data-testid="sales-chart-toggle-monthly"
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "monthly"
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            รายเดือน
          </button>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {mode === "daily" ? (
            <AreaChart
              data={dailySales}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#18181b" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#18181b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `฿${Number(v).toLocaleString("th-TH")}`}
                width={76}
              />
              <Tooltip
                formatter={(value) => [formatTHB(Number(value ?? 0)), "ยอดขาย"]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e4e4e7",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#18181b"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#salesFill)"
              />
            </AreaChart>
          ) : (
            <BarChart
              data={monthlySales}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#71717a" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `฿${Number(v).toLocaleString("th-TH")}`}
                width={76}
              />
              <Tooltip
                formatter={(value) => [formatTHB(Number(value ?? 0)), "ยอดขาย"]}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e4e4e7",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="revenue" fill="#18181b" radius={[6, 6, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
