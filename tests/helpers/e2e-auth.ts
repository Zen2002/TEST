import { expect, type Cookie, type Page } from "@playwright/test";
import {
  GUEST_CART_STORAGE_KEY,
  SESSION_COOKIE_NAME,
  getLogoutButton,
} from "./e2e-locators";

export interface GuestCartItem {
  productId: string;
  quantity: number;
}

export interface SafeUserDTO {
  id: string;
  email: string;
  name: string;
  role: "CUSTOMER" | "ADMIN";
}

export interface CartResponseDTO {
  items: Array<{
    productId: string;
    quantity: number;
    product?: {
      id: string;
      slug: string;
      name: string;
      price: number;
      stock: number;
    };
  }>;
  subtotal: number;
  itemCount: number;
  warnings?: string[];
}

export function uniqueE2EEmail(prefix: string): string {
  const nonce = `${Date.now()}-${Math.floor(Math.random() * 100_000)}`;
  return `${prefix}-${nonce}@e2e.test`;
}

export async function loginViaUI(
  page: Page,
  email: string,
  password: string,
  redirectQuery?: string
): Promise<void> {
  const loginUrl = redirectQuery
    ? `/login?redirect=${encodeURIComponent(redirectQuery)}`
    : "/login";
  await page.goto(loginUrl);
  await page.getByLabel("อีเมล").fill(email);
  await page.getByLabel("รหัสผ่าน", { exact: true }).fill(password);
  await page.getByRole("button", { name: /เข้าสู่ระบบ/ }).click();
}

export async function loginAsDemoCustomer(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("button", { name: "ใช้บัญชีลูกค้า" }).click();
  await page.getByRole("button", { name: /เข้าสู่ระบบ/ }).click();
  await expect(page).toHaveURL(/\/(\?.*)?$/);
}

export async function loginAsDemoAdmin(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("button", { name: "ใช้บัญชี Admin" }).click();
  await page.getByRole("button", { name: /เข้าสู่ระบบ/ }).click();
  await expect(page).toHaveURL(/\/admin(\/|\?|$)/);
}

export async function registerViaUI(
  page: Page,
  params: {
    name: string;
    email: string;
    password: string;
    confirmPassword?: string;
  }
): Promise<void> {
  await page.goto("/register");
  await page.getByLabel("ชื่อ-นามสกุล").fill(params.name);
  await page.getByLabel("อีเมล").fill(params.email);
  await page.getByLabel("รหัสผ่าน", { exact: true }).fill(params.password);
  await page
    .getByLabel("ยืนยันรหัสผ่าน", { exact: true })
    .fill(params.confirmPassword ?? params.password);
  await page.getByRole("button", { name: /สมัครสมาชิก/ }).click();
}

export async function logoutViaUIOrAPI(page: Page): Promise<void> {
  const logoutBtn = getLogoutButton(page);
  if (await logoutBtn.isVisible().catch(() => false)) {
    const [res] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/api/auth/logout") && r.request().method() === "POST"
      ),
      logoutBtn.click(),
    ]);
    expect(res.ok()).toBe(true);
    return;
  }

  const res = await page.request.post("/api/auth/logout");
  expect(res.ok()).toBe(true);
}

export async function getAuthMe(
  page: Page
): Promise<{ status: number; user: SafeUserDTO | null }> {
  const res = await page.request.get("/api/auth/me");
  const data = (await res.json()) as { user: SafeUserDTO | null };
  return { status: res.status(), user: data.user ?? null };
}

export async function getSessionCookie(
  page: Page
): Promise<Cookie | undefined> {
  const cookies = await page.context().cookies();
  return cookies.find((c) => c.name === SESSION_COOKIE_NAME);
}

export async function seedGuestCart(
  page: Page,
  items: GuestCartItem[]
): Promise<void> {
  if (page.url() === "about:blank") {
    await page.goto("/");
  }
  await page.evaluate(
    ({ key, payload }) => {
      window.localStorage.setItem(key, JSON.stringify(payload));
    },
    { key: GUEST_CART_STORAGE_KEY, payload: items }
  );
}

export async function readGuestCart(page: Page): Promise<GuestCartItem[]> {
  const raw = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    GUEST_CART_STORAGE_KEY
  );
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GuestCartItem[]) : [];
  } catch {
    return [];
  }
}

export async function clearGuestCart(page: Page): Promise<void> {
  if (page.url() === "about:blank") {
    await page.goto("/");
  }
  await page.evaluate((key) => {
    window.localStorage.removeItem(key);
  }, GUEST_CART_STORAGE_KEY);
}

export async function getCartViaAPI(
  page: Page
): Promise<{ status: number; body: CartResponseDTO }> {
  const res = await page.request.get("/api/cart");
  const body = (await res.json()) as CartResponseDTO;
  return { status: res.status(), body };
}
