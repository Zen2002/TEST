import type { Locator, Page } from "@playwright/test";

export const SESSION_COOKIE_NAME = "techstore_session";
export const GUEST_CART_STORAGE_KEY = "techstore_guest_cart";

export const DEMO_ACCOUNTS = {
  admin: {
    email: "admin@techstore.th",
    password: "Admin1234!",
    name: "ผู้ดูแลระบบ TechStore",
    role: "ADMIN" as const,
  },
  customer: {
    email: "customer@techstore.th",
    password: "Customer1234!",
    name: "สมชาย ใจดี",
    role: "CUSTOMER" as const,
  },
  suda: {
    email: "suda@techstore.th",
    password: "Customer1234!",
    name: "สุดา รักเทคโนโลยี",
    role: "CUSTOMER" as const,
  },
} as const;

export const SEEDED_CATEGORIES = [
  { slug: "keyboards", name: "คีย์บอร์ด" },
  { slug: "audio", name: "หูฟังและลำโพง" },
  { slug: "mice", name: "เมาส์และแผ่นรองโต๊ะ" },
  { slug: "desk-setup", name: "อุปกรณ์จัดโต๊ะทำงาน" },
  { slug: "chargers-cables", name: "อุปกรณ์ชาร์จและสายเชื่อมต่อ" },
] as const;

export const SEEDED_PRODUCTS = {
  keychronK2Pro: {
    slug: "keychron-k2-pro",
    name: "คีย์บอร์ดไร้สาย Keychron K2 Pro Mechanical",
    shortName: "Keychron K2 Pro",
    category: "keyboards",
    price: 3890,
    formattedPrice: "฿3,890",
    stock: 18,
    featured: true,
  },
  nuphyAir75V2: {
    slug: "nuphy-air75-v2",
    name: "คีย์บอร์ด Low-Profile NuPhy Air75 V2",
    shortName: "NuPhy Air75 V2",
    category: "keyboards",
    price: 4490,
    formattedPrice: "฿4,490",
    stock: 3,
    featured: true,
  },
  sonyWh1000xm5: {
    slug: "sony-wh1000xm5",
    name: "หูฟังตัดเสียงรบกวน Sony WH-1000XM5",
    shortName: "Sony WH-1000XM5",
    category: "audio",
    price: 11990,
    formattedPrice: "฿11,990",
    stock: 10,
    featured: true,
  },
  marshallMinorIv: {
    slug: "marshall-minor-iv",
    name: "หูฟังไร้สาย Marshall Minor IV True Wireless",
    shortName: "Marshall Minor IV",
    category: "audio",
    price: 4290,
    formattedPrice: "฿4,290",
    stock: 22,
    featured: false,
  },
  edifierMr4: {
    slug: "edifier-mr4-monitor",
    name: "ลำโพงตั้งโต๊ะ Edifier MR4 Studio Monitor",
    shortName: "Edifier MR4",
    category: "audio",
    price: 3290,
    formattedPrice: "฿3,290",
    stock: 2,
    featured: false,
  },
  logitechMxMaster3s: {
    slug: "logitech-mx-master-3s",
    name: "เมาส์ไร้สาย Logitech MX Master 3S",
    shortName: "Logitech MX Master 3S",
    category: "mice",
    price: 3690,
    formattedPrice: "฿3,690",
    stock: 25,
    featured: true,
  },
  keychronM3Mini: {
    slug: "keychron-m3-mini",
    name: "เมาส์เกมมิ่งไร้สาย Keychron M3 Mini 4K",
    shortName: "Keychron M3 Mini",
    category: "mice",
    price: 1990,
    formattedPrice: "฿1,990",
    stock: 0,
    featured: false,
  },
  benqScreenBarHalo: {
    slug: "benq-screenbar-halo",
    name: "โคมไฟติดหน้าจอ BenQ ScreenBar Halo",
    shortName: "BenQ ScreenBar Halo",
    category: "desk-setup",
    price: 5490,
    formattedPrice: "฿5,490",
    stock: 4,
    featured: true,
  },
  aluminumLaptopStand: {
    slug: "aluminum-laptop-stand",
    name: "แท่นวางโน้ตบุ๊กอะลูมิเนียม Minimalist Stand",
    shortName: "Minimalist Stand",
    category: "desk-setup",
    price: 1190,
    formattedPrice: "฿1,190",
    stock: 20,
    featured: false,
  },
  ankerPrime100w: {
    slug: "anker-prime-100w-gan",
    name: "หัวชาร์จเร็ว Anker Prime 100W GaN 3-Port",
    shortName: "Anker Prime 100W",
    category: "chargers-cables",
    price: 2290,
    formattedPrice: "฿2,290",
    stock: 28,
    featured: true,
  },
  ugreenUsbC240w: {
    slug: "ugreen-usb-c-240w-cable",
    name: "สายชาร์จถัก UGREEN USB-C 240W ยาว 2 เมตร",
    shortName: "UGREEN USB-C 240W",
    category: "chargers-cables",
    price: 590,
    formattedPrice: "฿590",
    stock: 40,
    featured: false,
  },
} as const;

export function formatTHB(amount: number): string {
  return `฿${Math.round(amount).toLocaleString("th-TH")}`;
}

export function getHeader(page: Page): Locator {
  return page.locator("header").first();
}

export function getFooter(page: Page): Locator {
  return page.locator("footer").first();
}

export function getBrandLink(page: Page): Locator {
  return getHeader(page).getByRole("link", { name: /TechSpace/i }).first();
}

export function getProductsNavLink(page: Page): Locator {
  const header = getHeader(page);
  return header
    .locator('a[href="/products"]')
    .or(header.getByRole("link", { name: /สินค้า|รายการสินค้า|Products/i }))
    .first();
}

export function getAdminNavLink(page: Page): Locator {
  const header = getHeader(page);
  return header
    .locator('a[href="/admin"]')
    .or(header.getByRole("link", { name: /Admin|ผู้ดูแลระบบ|หลังบ้าน/i }))
    .first();
}

export function getLoginNavLink(page: Page): Locator {
  const header = getHeader(page);
  return header
    .locator('a[href^="/login"]')
    .or(header.getByRole("link", { name: /เข้าสู่ระบบ/ }))
    .first();
}

export function getLogoutButton(page: Page): Locator {
  return page.getByRole("button", { name: /ออกจากระบบ|Logout/i }).first();
}

export function getCartTrigger(page: Page): Locator {
  const header = getHeader(page);
  return header
    .getByRole("button", { name: /ตะกร้า|Cart/i })
    .or(header.locator('a[href="/cart"]'))
    .first();
}

export function getCartDrawer(page: Page): Locator {
  return page.getByRole("dialog").filter({ hasText: /ตะกร้า|Cart/i }).first();
}

export function getProductLink(page: Page, slug: string): Locator {
  return page.locator(`a[href="/products/${slug}"]`).first();
}

export function getCategoryLink(page: Page, slug: string): Locator {
  return page.locator(`a[href*="category=${slug}"]`).first();
}

export function getCatalogSearchInput(page: Page): Locator {
  const main = page.locator("main").first();
  return main
    .getByRole("searchbox")
    .or(main.getByPlaceholder(/ค้นหา/i))
    .or(page.getByRole("searchbox"))
    .or(page.getByPlaceholder(/ค้นหา/i))
    .first();
}

export function getSortSelect(page: Page): Locator {
  return page
    .getByRole("combobox", { name: /เรียง|จัดเรียง|Sort/i })
    .or(page.locator("select").filter({ hasText: /ราคา|ล่าสุด/ }))
    .first();
}

export function getAddToCartButton(page: Page): Locator {
  return page
    .getByRole("button", {
      name: /หยิบใส่ตะกร้า|เพิ่มลงตะกร้า|เพิ่มใส่ตะกร้า|สินค้าหมด/i,
    })
    .first();
}

export function getIncrementButton(scope: Page | Locator): Locator {
  return scope
    .getByRole("button", { name: /^\+$|เพิ่มจำนวน|^เพิ่ม$|increase/i })
    .first();
}

export function getDecrementButton(scope: Page | Locator): Locator {
  return scope
    .getByRole("button", { name: /^-$|^−$|ลดจำนวน|^ลด$|decrease/i })
    .first();
}

export function getRemoveItemButton(scope: Page | Locator): Locator {
  return scope.getByRole("button", { name: /ลบ|นำออก|Remove/i }).first();
}
