import { expect, test } from "@playwright/test";
import {
  getAuthMe,
  getSessionCookie,
  loginAsDemoAdmin,
  loginAsDemoCustomer,
  loginViaUI,
  logoutViaUIOrAPI,
  registerViaUI,
  uniqueE2EEmail,
} from "../helpers/e2e-auth";
import {
  cleanupTestUsers,
  disconnectE2EPrisma,
  resetE2ECartState,
} from "../helpers/e2e-db";
import { DEMO_ACCOUNTS } from "../helpers/e2e-locators";

test.describe("Tier 1 — Auth, Roles & Route Protection (F1.1, F1.2, F1.3)", () => {
  test.beforeEach(async () => {
    await resetE2ECartState();
  });

  test.afterAll(async () => {
    await cleanupTestUsers();
    await resetE2ECartState();
    await disconnectE2EPrisma();
  });

  test("T1-AUTH-01: /login renders Thai form, register link, and Demo Accounts card", async ({
    page,
  }) => {
    await page.goto("/login");

    await expect(
      page.getByRole("heading", { name: /เข้าสู่ระบบ/ })
    ).toBeVisible();
    await expect(page.getByLabel("อีเมล")).toBeVisible();
    await expect(page.getByLabel("รหัสผ่าน", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /เข้าสู่ระบบ/ })
    ).toBeVisible();
    await expect(
      page.locator("main").getByRole("link", { name: /สมัครสมาชิก/ })
    ).toHaveAttribute("href", /\/register/);

    await expect(
      page.getByText(/บัญชีทดลองใช้งาน|Demo Accounts/i)
    ).toBeVisible();
    await expect(page.getByText(DEMO_ACCOUNTS.admin.email)).toBeVisible();
    await expect(page.getByText(DEMO_ACCOUNTS.customer.email)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "ใช้บัญชีลูกค้า" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "ใช้บัญชี Admin" })
    ).toBeVisible();
  });

  test("T1-AUTH-02: Demo Customer quick-fill signs in, sets HTTP-only cookie, and returns CUSTOMER from /api/auth/me", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "ใช้บัญชีลูกค้า" }).click();

    await expect(page.getByLabel("อีเมล")).toHaveValue(
      DEMO_ACCOUNTS.customer.email
    );
    await expect(page.getByLabel("รหัสผ่าน", { exact: true })).toHaveValue(
      DEMO_ACCOUNTS.customer.password
    );

    await page.getByRole("button", { name: /เข้าสู่ระบบ/ }).click();
    await expect(page).toHaveURL(/\/(\?.*)?$/);

    const cookie = await getSessionCookie(page);
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);

    const me = await getAuthMe(page);
    expect(me.status).toBe(200);
    expect(me.user).not.toBeNull();
    expect(me.user?.email).toBe(DEMO_ACCOUNTS.customer.email);
    expect(me.user?.role).toBe("CUSTOMER");
  });

  test("T1-AUTH-03: Demo Admin quick-fill signs in, sets session cookie, and redirects to /admin", async ({
    page,
  }) => {
    await loginAsDemoAdmin(page);

    expect(page.url()).not.toContain("error=forbidden");
    expect(page.url()).not.toContain("/login");

    const cookie = await getSessionCookie(page);
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);

    const me = await getAuthMe(page);
    expect(me.status).toBe(200);
    expect(me.user?.email).toBe(DEMO_ACCOUNTS.admin.email);
    expect(me.user?.role).toBe("ADMIN");
  });

  test("T1-AUTH-04: New customer registration on /register creates CUSTOMER account and establishes session", async ({
    page,
  }) => {
    const email = uniqueE2EEmail("t1-reg");
    const name = "กิตติศักดิ์ ทดสอบ";

    await registerViaUI(page, {
      name,
      email,
      password: "Password123!",
    });

    await expect(page).toHaveURL(/\/(\?.*)?$/);

    const cookie = await getSessionCookie(page);
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);

    const me = await getAuthMe(page);
    expect(me.status).toBe(200);
    expect(me.user?.email).toBe(email);
    expect(me.user?.name).toBe(name);
    expect(me.user?.role).toBe("CUSTOMER");
  });

  test("T1-AUTH-05: Logout clears session cookie and /api/auth/me returns null user", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);

    const beforeLogout = await getAuthMe(page);
    expect(beforeLogout.user?.email).toBe(DEMO_ACCOUNTS.customer.email);

    await logoutViaUIOrAPI(page);

    const afterLogout = await getAuthMe(page);
    expect(afterLogout.status).toBe(200);
    expect(afterLogout.user).toBeNull();

    const cookie = await getSessionCookie(page);
    expect(cookie).toBeUndefined();
  });

  test("T1-RBAC-01: Guest navigating to /admin is redirected to /login?redirect=%2Fadmin", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fadmin/);
  });

  test("T1-RBAC-02: Guest navigating to /checkout is redirected to /login?redirect=%2Fcheckout", async ({
    page,
  }) => {
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?redirect=%2Fcheckout/);
  });

  test("T1-RBAC-03: Guest navigating to /orders is redirected to /login?redirect=%2Forders", async ({
    page,
  }) => {
    await page.goto("/orders");
    await expect(page).toHaveURL(/\/login\?redirect=%2Forders/);
  });

  test("T1-RBAC-04: Authenticated CUSTOMER navigating to /admin or /admin/products is redirected to /?error=forbidden", async ({
    page,
  }) => {
    await loginAsDemoCustomer(page);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/\?error=forbidden/);

    await page.goto("/admin/products");
    await expect(page).toHaveURL(/\/\?error=forbidden/);
  });

  test("T1-RBAC-05: Login honors safe internal ?redirect=%2Fproducts query param", async ({
    page,
  }) => {
    await loginViaUI(
      page,
      DEMO_ACCOUNTS.customer.email,
      DEMO_ACCOUNTS.customer.password,
      "/products"
    );
    await expect(page).toHaveURL(/\/products(\?.*)?$/);
  });
});
