import { getStockStatus } from "@/lib/format";

interface StockBadgeProps {
  stock: number;
  lowStockThreshold?: number;
  showCount?: boolean;
  className?: string;
}

export function StockBadge({
  stock,
  lowStockThreshold = 5,
  showCount = false,
  className = "",
}: StockBadgeProps) {
  const { label, badgeClass, status } = getStockStatus(
    stock,
    lowStockThreshold
  );

  return (
    <span
      data-testid="stock-badge"
      data-stock-status={status}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeClass} ${className}`}
    >
      <span>{label}</span>
      {showCount && stock > 0 && (
        <span className="opacity-80">({stock} ชิ้น)</span>
      )}
    </span>
  );
}
