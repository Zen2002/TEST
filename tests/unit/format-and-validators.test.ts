import { describe, expect, it } from "vitest";
import {
  formatTHB,
  formatThaiDate,
  formatThaiDateTime,
  getBangkokDateKey,
  getBangkokMonthKey,
  getSafeRedirectPath,
  getStockStatus,
  parseProductSpecs,
  slugify,
} from "@/lib/format";
import {
  getAllowedNextStatuses,
  isValidOrderTransition,
  loginSchema,
  registerSchema,
} from "@/lib/validators";

describe("formatTHB", () => {
  it("formats whole Thai Baht values with ฿ prefix and comma grouping", () => {
    expect(formatTHB(0)).toBe("฿0");
    expect(formatTHB(590)).toBe("฿590");
    expect(formatTHB(3890)).toBe("฿3,890");
    expect(formatTHB(11990)).toBe("฿11,990");
    expect(formatTHB(1000000)).toBe("฿1,000,000");
    expect(formatTHB(-2500)).toBe("-฿2,500");
  });

  it("handles non-finite numbers and negative zero safely", () => {
    expect(formatTHB(Number.NaN)).toBe("฿0");
    expect(formatTHB(Number.POSITIVE_INFINITY)).toBe("฿0");
    expect(formatTHB(-0)).toBe("฿0");
    expect(formatTHB(-0.4)).toBe("฿0");
  });
});

describe("Thai date and Bangkok timezone helpers", () => {
  it("formats Thai Buddhist Era date and time in Asia/Bangkok timezone", () => {
    // 2026-06-15T10:30:00Z => 2026-06-15 17:30 Asia/Bangkok (BE 2569)
    const utcDate = new Date("2026-06-15T10:30:00.000Z");
    const formattedDate = formatThaiDate(utcDate);
    const formattedDateTime = formatThaiDateTime(utcDate);

    expect(formattedDate).toContain("2569");
    expect(formattedDate).toContain("15");
    expect(formattedDateTime).toContain("2569");
    expect(formattedDateTime).toContain("17:30");
  });

  it("rolls over to next Bangkok calendar day after 17:00 UTC", () => {
    // 2026-06-15T18:00:00Z => 2026-06-16 01:00 Asia/Bangkok
    const lateUtc = new Date("2026-06-15T18:00:00.000Z");
    expect(getBangkokDateKey(lateUtc)).toBe("2026-06-16");
    expect(getBangkokMonthKey(lateUtc)).toBe("2026-06");
    expect(formatThaiDate(lateUtc)).toContain("16");
  });
});

describe("parseProductSpecs", () => {
  it("parses valid JSON object strings into Record<string, string>", () => {
    const raw = '{"สวิตช์":"Gateron Brown","เชื่อมต่อ":"Bluetooth 5.1"}';
    expect(parseProductSpecs(raw)).toEqual({
      สวิตช์: "Gateron Brown",
      เชื่อมต่อ: "Bluetooth 5.1",
    });
  });

  it("returns empty object for empty, malformed, or non-object JSON", () => {
    expect(parseProductSpecs("{}")).toEqual({});
    expect(parseProductSpecs("")).toEqual({});
    expect(parseProductSpecs("   ")).toEqual({});
    expect(parseProductSpecs(null)).toEqual({});
    expect(parseProductSpecs(undefined)).toEqual({});
    expect(parseProductSpecs("not-valid-json")).toEqual({});
    expect(parseProductSpecs('["a","b"]')).toEqual({});
    expect(parseProductSpecs("123")).toEqual({});
    expect(parseProductSpecs("null")).toEqual({});
    expect(parseProductSpecs('"str"')).toEqual({});
  });
});

describe("getStockStatus & slugify", () => {
  it("classifies out-of-stock, low-stock, and in-stock states accurately", () => {
    expect(getStockStatus(0).status).toBe("OUT_OF_STOCK");
    expect(getStockStatus(0).label).toBe("สินค้าหมด");

    expect(getStockStatus(3, 5).status).toBe("LOW_STOCK");
    expect(getStockStatus(5, 5).status).toBe("LOW_STOCK");
    expect(getStockStatus(3, 5).label).toBe("ใกล้หมด");

    expect(getStockStatus(10, 5).status).toBe("IN_STOCK");
    expect(getStockStatus(10, 5).label).toBe("มีสินค้า");
  });

  it("slugifies ASCII product names cleanly", () => {
    expect(slugify("Keychron K2 Pro Mechanical!")).toBe(
      "keychron-k2-pro-mechanical"
    );
  });
});

describe("getSafeRedirectPath", () => {
  it("allows safe internal relative paths", () => {
    expect(getSafeRedirectPath("/checkout")).toBe("/checkout");
    expect(getSafeRedirectPath("/admin/orders?status=Pending")).toBe(
      "/admin/orders?status=Pending"
    );
  });

  it("rejects external URLs, protocol-relative URLs, backslashes, and auth loops", () => {
    expect(getSafeRedirectPath("https://evil.com")).toBe("/");
    expect(getSafeRedirectPath("//evil.com")).toBe("/");
    expect(getSafeRedirectPath("/\\evil.com")).toBe("/");
    expect(getSafeRedirectPath("/login")).toBe("/");
    expect(getSafeRedirectPath("/register?next=/checkout")).toBe("/");
    expect(getSafeRedirectPath(null)).toBe("/");
  });

  it("rejects ASCII control characters that could bypass URL origin checks", () => {
    expect(getSafeRedirectPath("/\t/evil.com")).toBe("/");
    expect(getSafeRedirectPath("/\n/evil.com")).toBe("/");
    expect(getSafeRedirectPath("/\r/evil.com")).toBe("/");
    expect(getSafeRedirectPath("/\x00/evil.com")).toBe("/");
  });

  it("handles duplicate redirect query param arrays safely", () => {
    expect(getSafeRedirectPath(["/checkout", "/admin"])).toBe("/checkout");
    expect(getSafeRedirectPath(["https://evil.com", "/checkout"])).toBe("/");
    expect(getSafeRedirectPath([])).toBe("/");
  });
});

describe("Auth Zod schemas", () => {
  it("validates registerSchema and strips extra role fields", () => {
    const valid = registerSchema.safeParse({
      name: "สมชาย ใจดี",
      email: "  Somchai@TechStore.TH ",
      password: "Password123!",
      role: "ADMIN",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.email).toBe("somchai@techstore.th");
      expect("role" in valid.data).toBe(false);
    }

    expect(
      registerSchema.safeParse({
        name: "A",
        email: "invalid-email",
        password: "short",
      }).success
    ).toBe(false);
  });

  it("validates loginSchema", () => {
    expect(
      loginSchema.safeParse({
        email: "customer@techstore.th",
        password: "Customer1234!",
      }).success
    ).toBe(true);

    expect(
      loginSchema.safeParse({
        email: "not-an-email",
        password: "",
      }).success
    ).toBe(false);
  });
});

describe("isValidOrderTransition state machine", () => {
  it("allows all valid forward and cancellation transitions", () => {
    expect(isValidOrderTransition("Pending", "Paid", "PROMPTPAY")).toBe(true);
    expect(isValidOrderTransition("Pending", "Paid", "CREDIT_CARD")).toBe(true);
    expect(isValidOrderTransition("Pending", "Paid", "COD")).toBe(true);
    expect(isValidOrderTransition("Pending", "Processing", "COD")).toBe(true);
    expect(isValidOrderTransition("Pending", "Cancelled", "PROMPTPAY")).toBe(
      true
    );
    expect(isValidOrderTransition("Paid", "Processing")).toBe(true);
    expect(isValidOrderTransition("Paid", "Cancelled")).toBe(true);
    expect(isValidOrderTransition("Processing", "Shipped")).toBe(true);
    expect(isValidOrderTransition("Processing", "Cancelled")).toBe(true);
    expect(isValidOrderTransition("Shipped", "Delivered")).toBe(true);
    expect(isValidOrderTransition("Shipped", "Cancelled")).toBe(true);
  });

  it("rejects Pending -> Processing for non-COD payment methods", () => {
    expect(isValidOrderTransition("Pending", "Processing", "PROMPTPAY")).toBe(
      false
    );
    expect(isValidOrderTransition("Pending", "Processing", "CREDIT_CARD")).toBe(
      false
    );
    expect(isValidOrderTransition("Pending", "Processing")).toBe(false);
  });

  it("rejects backward, skipped, self, and terminal-exit transitions", () => {
    // Backward
    expect(isValidOrderTransition("Paid", "Pending")).toBe(false);
    expect(isValidOrderTransition("Processing", "Paid")).toBe(false);
    expect(isValidOrderTransition("Shipped", "Processing")).toBe(false);
    expect(isValidOrderTransition("Delivered", "Shipped")).toBe(false);

    // Skipped stages
    expect(isValidOrderTransition("Pending", "Shipped")).toBe(false);
    expect(isValidOrderTransition("Pending", "Delivered")).toBe(false);
    expect(isValidOrderTransition("Paid", "Shipped")).toBe(false);
    expect(isValidOrderTransition("Paid", "Delivered")).toBe(false);
    expect(isValidOrderTransition("Processing", "Delivered")).toBe(false);

    // Self transitions
    expect(isValidOrderTransition("Pending", "Pending")).toBe(false);
    expect(isValidOrderTransition("Paid", "Paid")).toBe(false);
    expect(isValidOrderTransition("Cancelled", "Cancelled")).toBe(false);

    // Terminal exits
    expect(isValidOrderTransition("Delivered", "Cancelled")).toBe(false);
    expect(isValidOrderTransition("Delivered", "Processing")).toBe(false);
    expect(isValidOrderTransition("Cancelled", "Pending")).toBe(false);
    expect(isValidOrderTransition("Cancelled", "Paid")).toBe(false);

    expect(getAllowedNextStatuses("Delivered")).toEqual([]);
    expect(getAllowedNextStatuses("Cancelled")).toEqual([]);
  });
});
