import {
  BANGKOK_TIMEZONE,
  DEFAULT_LOW_STOCK_THRESHOLD,
  STOCK_STATUS_LABELS,
} from "@/lib/constants";

/**
 * Formats an integer THB amount with Thai locale grouping and ฿ prefix.
 */
export function formatTHB(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  if (safe === 0) {
    return "฿0";
  }
  if (safe < 0) {
    return `-฿${Math.abs(safe).toLocaleString("th-TH")}`;
  }
  return `฿${safe.toLocaleString("th-TH")}`;
}

/**
 * Formats a Date or ISO string into a Thai localized date (Asia/Bangkok timezone).
 */
export function formatThaiDate(
  date: Date | string,
  options?: { includeTime?: boolean }
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "-";

  return new Intl.DateTimeFormat("th-TH", {
    timeZone: BANGKOK_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(options?.includeTime
      ? { hour: "2-digit", minute: "2-digit", hour12: false }
      : {}),
  }).format(d);
}

/**
 * Convenience wrapper for Thai date + time (HH:mm) in Asia/Bangkok timezone.
 */
export function formatThaiDateTime(date: Date | string): string {
  return formatThaiDate(date, { includeTime: true });
}

/**
 * Returns YYYY-MM-DD key in Asia/Bangkok timezone for daily sales aggregation.
 */
export function getBangkokDateKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGKOK_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * Returns YYYY-MM key in Asia/Bangkok timezone for monthly sales aggregation.
 */
export function getBangkokMonthKey(date: Date | string): string {
  return getBangkokDateKey(date).slice(0, 7);
}

/**
 * Safely parses SQLite JSON string from Product.specs into Record<string, string>.
 */
export function parseProductSpecs(
  raw: string | null | undefined
): Record<string, string> {
  if (!raw || typeof raw !== "string") return {};
  const trimmed = raw.trim();
  if (!trimmed) return {};

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(
      parsed as Record<string, unknown>
    )) {
      if (value !== null && value !== undefined) {
        result[key] = String(value);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export type StockStatusKey = "OUT_OF_STOCK" | "LOW_STOCK" | "IN_STOCK";

export interface StockStatusInfo {
  status: StockStatusKey;
  label: string;
  badgeClass: string;
}

export function getStockStatus(
  stock: number,
  lowStockThreshold = DEFAULT_LOW_STOCK_THRESHOLD
): StockStatusInfo {
  if (stock <= 0) {
    return {
      status: "OUT_OF_STOCK",
      label: STOCK_STATUS_LABELS.OUT_OF_STOCK,
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    };
  }
  if (stock <= lowStockThreshold) {
    return {
      status: "LOW_STOCK",
      label: STOCK_STATUS_LABELS.LOW_STOCK,
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    };
  }
  return {
    status: "IN_STOCK",
    label: STOCK_STATUS_LABELS.IN_STOCK,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };
}

/**
 * Converts a string into a lowercase ASCII hyphen-separated slug.
 */
export function slugify(input: string): string {
  const slug = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `product-${Date.now()}`;
}

/**
 * Sanitizes redirect query parameters to prevent open-redirect vulnerabilities
 * and login/register redirect loops.
 */
export function getSafeRedirectPath(
  raw: string | string[] | null | undefined,
  fallback = "/"
): string {
  const candidate = Array.isArray(raw) ? raw[0] : raw;
  if (typeof candidate !== "string") return fallback;
  if (/[\x00-\x1f\x7f]/.test(candidate)) {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (
      parsed.origin !== "http://localhost" ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//") ||
      parsed.pathname.startsWith("/login") ||
      parsed.pathname.startsWith("/register")
    ) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
