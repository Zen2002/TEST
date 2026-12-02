// @vitest-environment jsdom

import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth, type AuthUser } from "@/context/AuthContext";
import {
  CartProvider,
  fetchProductById,
  pruneNotFoundGuestEntries,
  useCart,
} from "@/context/CartContext";
import { GUEST_CART_STORAGE_KEY } from "@/lib/constants";
import type { CartProductDTO } from "@/lib/cart";

function createProduct(overrides: Partial<CartProductDTO> = {}): CartProductDTO {
  const id = overrides.id ?? "prod-1";
  return {
    id,
    name: overrides.name ?? `Product ${id}`,
    slug: overrides.slug ?? `slug-${id}`,
    price: overrides.price ?? 1000,
    stock: overrides.stock ?? 10,
    lowStockThreshold: overrides.lowStockThreshold ?? 5,
    imageUrl: overrides.imageUrl ?? `/images/products/${id}.svg`,
    isActive: overrides.isActive ?? true,
    category: overrides.category ?? {
      id: "cat-1",
      name: "คีย์บอร์ด",
      slug: "keyboards",
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createDeferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function readStoredGuestCart(): Array<{ productId: string; quantity: number }> | null {
  const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
  if (raw === null) return null;
  return JSON.parse(raw) as Array<{ productId: string; quantity: number }>;
}

const DEMO_CUSTOMER: AuthUser = {
  id: "user-cust-1",
  email: "customer@techstore.th",
  name: "สมชาย ใจดี",
  role: "CUSTOMER",
  createdAt: "2026-01-01T00:00:00.000Z",
};

interface HarnessSnapshot {
  auth: ReturnType<typeof useAuth>;
  cart: ReturnType<typeof useCart>;
}

function renderProviders() {
  const latest: { current: HarnessSnapshot | null } = { current: null };

  function Probe() {
    const auth = useAuth();
    const cart = useCart();
    latest.current = { auth, cart };
    return null;
  }

  const utils = render(
    <AuthProvider>
      <CartProvider>
        <Probe />
      </CartProvider>
    </AuthProvider>
  );

  return {
    ...utils,
    get auth() {
      if (!latest.current) throw new Error("Harness not mounted");
      return latest.current.auth;
    },
    get cart() {
      if (!latest.current) throw new Error("Harness not mounted");
      return latest.current.cart;
    },
  };
}

describe("Cart hydration & Auth race-condition regressions", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("fetchProductById & pruneNotFoundGuestEntries helpers", () => {
    it("returns discriminated statuses for 200, 404, inactive, 500, TypeError, and AbortError", async () => {
      const activeProduct = createProduct({ id: "prod-ok" });
      const inactiveProduct = createProduct({
        id: "prod-inactive",
        isActive: false,
      });

      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (init?.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
        if (url.endsWith("/prod-ok")) {
          return jsonResponse({ product: activeProduct }, 200);
        }
        if (url.endsWith("/prod-404")) {
          return jsonResponse({ error: { code: "NOT_FOUND" } }, 404);
        }
        if (url.endsWith("/prod-inactive")) {
          return jsonResponse({ product: inactiveProduct }, 200);
        }
        if (url.endsWith("/prod-500")) {
          return jsonResponse({ error: { code: "INTERNAL_ERROR" } }, 500);
        }
        if (url.endsWith("/prod-net")) {
          throw new TypeError("Failed to fetch");
        }
        if (url.endsWith("/prod-abort")) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        return jsonResponse({}, 404);
      });
      vi.stubGlobal("fetch", fetchMock);

      expect(await fetchProductById("prod-ok")).toEqual({
        status: "ok",
        product: activeProduct,
      });
      expect(await fetchProductById("prod-404")).toEqual({
        status: "not_found",
      });
      expect(await fetchProductById("prod-inactive")).toEqual({
        status: "not_found",
      });
      expect(await fetchProductById("prod-500")).toEqual({ status: "error" });
      expect(await fetchProductById("prod-net")).toEqual({ status: "error" });
      expect(await fetchProductById("prod-abort")).toEqual({
        status: "aborted",
      });

      const preAborted = new AbortController();
      preAborted.abort();
      expect(await fetchProductById("prod-ok", preAborted.signal)).toEqual({
        status: "aborted",
      });
    });

    it("pruneNotFoundGuestEntries removes only confirmed not_found IDs", () => {
      const current = [
        { productId: "prod-1", quantity: 2 },
        { productId: "prod-404", quantity: 1 },
        { productId: "prod-new", quantity: 3 },
      ];
      expect(
        pruneNotFoundGuestEntries(current, new Set(["prod-404"]))
      ).toEqual([
        { productId: "prod-1", quantity: 2 },
        { productId: "prod-new", quantity: 3 },
      ]);
    });
  });

  describe("(a) Aborted fetch does NOT wipe localStorage['techstore_guest_cart']", () => {
    it("preserves guest cart in localStorage when product fetch rejects with AbortError", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: "prod-1", quantity: 2 }])
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-1") {
            throw new DOMException("The operation was aborted.", "AbortError");
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();

      await waitFor(() => {
        expect(harness.auth.loading).toBe(false);
        expect(harness.cart.isLoading).toBe(false);
      });

      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-1", quantity: 2 },
      ]);
    });

    it("aborts in-flight hydration signal on unmount and preserves localStorage", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: "prod-1", quantity: 2 }])
      );

      let capturedSignal: AbortSignal | undefined;
      const productFetchStarted = createDeferred<void>();

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-1") {
            capturedSignal = init?.signal ?? undefined;
            productFetchStarted.resolve();
            return new Promise<Response>((_, reject) => {
              init?.signal?.addEventListener("abort", () => {
                reject(
                  new DOMException("The operation was aborted.", "AbortError")
                );
              });
            });
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await productFetchStarted.promise;

      expect(capturedSignal).toBeDefined();
      expect(capturedSignal?.aborted).toBe(false);

      harness.unmount();
      await act(async () => {
        await Promise.resolve();
      });

      expect(capturedSignal?.aborted).toBe(true);
      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-1", quantity: 2 },
      ]);
    });
  });

  describe("(b) Network error (TypeError) and transient HTTP 500 do NOT wipe localStorage", () => {
    it("preserves guest cart on TypeError network failure", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: "prod-1", quantity: 2 }])
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-1") {
            throw new TypeError("Failed to fetch");
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await waitFor(() => {
        expect(harness.cart.isLoading).toBe(false);
      });

      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-1", quantity: 2 },
      ]);
    });

    it("preserves guest cart on HTTP 500 transient server error", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: "prod-1", quantity: 2 }])
      );

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-1") {
            return jsonResponse({ error: { code: "INTERNAL_ERROR" } }, 500);
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await waitFor(() => {
        expect(harness.cart.isLoading).toBe(false);
      });

      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-1", quantity: 2 },
      ]);
    });

    it("preserves HTTP 500 entry in a mixed 200 + 500 batch", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([
          { productId: "prod-ok", quantity: 1 },
          { productId: "prod-500", quantity: 3 },
        ])
      );

      const okProduct = createProduct({ id: "prod-ok", price: 1500 });

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-ok") {
            return jsonResponse({ product: okProduct }, 200);
          }
          if (url === "/api/products/prod-500") {
            return jsonResponse({ error: { code: "INTERNAL_ERROR" } }, 500);
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await waitFor(() => {
        expect(harness.cart.isLoading).toBe(false);
      });

      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-ok", quantity: 1 },
        { productId: "prod-500", quantity: 3 },
      ]);
      expect(harness.cart.itemCount).toBe(1);
      expect(harness.cart.subtotal).toBe(1500);
    });
  });

  describe("(c) Confirmed HTTP 404 and isActive: false prune ONLY invalid entries", () => {
    it("prunes 404 and inactive entries while preserving valid entries in localStorage and state", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([
          { productId: "prod-valid", quantity: 2 },
          { productId: "prod-404", quantity: 1 },
          { productId: "prod-inactive", quantity: 1 },
        ])
      );

      const validProduct = createProduct({
        id: "prod-valid",
        price: 1000,
        stock: 5,
      });
      const inactiveProduct = createProduct({
        id: "prod-inactive",
        isActive: false,
      });

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-valid") {
            return jsonResponse({ product: validProduct }, 200);
          }
          if (url === "/api/products/prod-404") {
            return jsonResponse({ error: { code: "NOT_FOUND" } }, 404);
          }
          if (url === "/api/products/prod-inactive") {
            return jsonResponse({ product: inactiveProduct }, 200);
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await waitFor(() => {
        expect(harness.cart.isLoading).toBe(false);
      });

      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-valid", quantity: 2 },
      ]);
      expect(harness.cart.itemCount).toBe(2);
      expect(harness.cart.subtotal).toBe(2000);
      expect(harness.cart.items.map((item) => item.productId)).toEqual([
        "prod-valid",
      ]);
    });
  });

  describe("(d) Concurrent mergeGuestCart() during in-flight hydration", () => {
    it("aborts/supersedes hydration, sends guest items to /api/cart/merge, and prevents stale overwrite", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: "prod-1", quantity: 2 }])
      );

      const mergedProduct = createProduct({ id: "prod-1", price: 3490 });
      const hydrationDeferred = createDeferred<Response>();
      const hydrationStarted = createDeferred<void>();
      let hydrationSignal: AbortSignal | undefined;
      let capturedMergeBody: unknown = null;

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-1") {
            hydrationSignal = init?.signal ?? undefined;
            hydrationStarted.resolve();
            // Intentionally ignore abort signal here to verify generation guard
            // even if a stale response still resolves after merge completes.
            return hydrationDeferred.promise;
          }
          if (url === "/api/cart/merge" && init?.method === "POST") {
            capturedMergeBody = JSON.parse(String(init.body));
            return jsonResponse(
              {
                items: [
                  {
                    id: "cart-item-1",
                    productId: "prod-1",
                    quantity: 2,
                    lineTotal: 6980,
                    product: mergedProduct,
                  },
                ],
                subtotal: 6980,
                itemCount: 2,
                warnings: [],
              },
              200
            );
          }
          if (url === "/api/cart") {
            return jsonResponse(
              {
                items: [
                  {
                    id: "cart-item-1",
                    productId: "prod-1",
                    quantity: 2,
                    lineTotal: 6980,
                    product: mergedProduct,
                  },
                ],
                subtotal: 6980,
                itemCount: 2,
              },
              200
            );
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await hydrationStarted.promise;

      await act(async () => {
        harness.auth.setUser(DEMO_CUSTOMER);
        await harness.cart.mergeGuestCart();
      });

      expect(hydrationSignal?.aborted).toBe(true);
      expect(capturedMergeBody).toEqual({
        items: [{ productId: "prod-1", quantity: 2 }],
      });
      expect(readStoredGuestCart()).toBeNull();

      // Now resolve the stale hydration promise with a 404 — must NOT touch storage or state
      await act(async () => {
        hydrationDeferred.resolve(
          jsonResponse({ error: { code: "NOT_FOUND" } }, 404)
        );
        await Promise.resolve();
      });

      await waitFor(() => {
        expect(harness.cart.itemCount).toBe(2);
        expect(harness.cart.subtotal).toBe(6980);
      });
      expect(readStoredGuestCart()).toBeNull();
    });
  });

  describe("(e) Concurrent guest addItem() during in-flight hydration", () => {
    it("prevents stale hydration from overwriting newly added item in localStorage or React state", async () => {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: "prod-1", quantity: 1 }])
      );

      const prod1 = createProduct({ id: "prod-1", price: 1000 });
      const prod2 = createProduct({ id: "prod-2", price: 2500 });
      const hydrationDeferred = createDeferred<Response>();
      const hydrationStarted = createDeferred<void>();
      let hydrationSignal: AbortSignal | undefined;

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/products/prod-1") {
            hydrationSignal = init?.signal ?? undefined;
            hydrationStarted.resolve();
            return hydrationDeferred.promise;
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await hydrationStarted.promise;

      await act(async () => {
        const result = await harness.cart.addItem("prod-2", 1, prod2);
        expect(result).toEqual({ ok: true });
      });

      expect(hydrationSignal?.aborted).toBe(true);
      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-1", quantity: 1 },
        { productId: "prod-2", quantity: 1 },
      ]);

      // Settle the stale hydration response — must NOT overwrite prod-2 in storage or React state
      await act(async () => {
        hydrationDeferred.resolve(jsonResponse({ product: prod1 }, 200));
        await Promise.resolve();
      });

      expect(readStoredGuestCart()).toEqual([
        { productId: "prod-1", quantity: 1 },
        { productId: "prod-2", quantity: 1 },
      ]);
      expect(harness.cart.items.some((item) => item.productId === "prod-2")).toBe(
        true
      );
      expect(harness.cart.subtotal).toBe(2500);
    });
  });

  describe("(f) Stale /api/auth/me resolving after setUser(loggedInUser)", () => {
    it("does NOT clobber authenticated user back to null", async () => {
      const authMeDeferred = createDeferred<Response>();
      const authMeStarted = createDeferred<void>();
      let authMeSignal: AbortSignal | undefined;

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            authMeSignal = init?.signal ?? undefined;
            authMeStarted.resolve();
            // Intentionally resolve after setUser even if aborted to verify sequence guard
            return authMeDeferred.promise;
          }
          if (url === "/api/cart") {
            return jsonResponse({ items: [], subtotal: 0, itemCount: 0 }, 200);
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await authMeStarted.promise;

      expect(harness.auth.loading).toBe(true);

      await act(async () => {
        harness.auth.setUser(DEMO_CUSTOMER);
      });

      expect(authMeSignal?.aborted).toBe(true);
      expect(harness.auth.user).toEqual(DEMO_CUSTOMER);
      expect(harness.auth.loading).toBe(false);

      // Now let the stale /api/auth/me resolve with { user: null }
      await act(async () => {
        authMeDeferred.resolve(jsonResponse({ user: null }, 200));
        await Promise.resolve();
      });

      expect(harness.auth.user).toEqual(DEMO_CUSTOMER);
      expect(harness.auth.loading).toBe(false);
    });
  });

  describe("(g) Empty-cart mergeGuestCart() clears mergeInFlightRef for subsequent SPA lifecycle", () => {
    it("allows guest hydration after logout and POST /api/cart/merge on re-login", async () => {
      const guestProduct = createProduct({
        id: "prod-after-logout",
        price: 1990,
        stock: 8,
      });

      let serverCartGetCount = 0;
      const mergeBodies: unknown[] = [];
      let productFetchCount = 0;
      let serverCart = {
        items: [] as Array<{
          id: string;
          productId: string;
          quantity: number;
          lineTotal: number;
          product: CartProductDTO;
        }>,
        subtotal: 0,
        itemCount: 0,
      };

      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url === "/api/auth/me") {
            return jsonResponse({ user: null }, 200);
          }
          if (url === "/api/auth/logout" && init?.method === "POST") {
            return jsonResponse({ ok: true }, 200);
          }
          if (url === "/api/cart") {
            serverCartGetCount += 1;
            return jsonResponse(serverCart, 200);
          }
          if (url === "/api/products/prod-after-logout") {
            productFetchCount += 1;
            return jsonResponse({ product: guestProduct }, 200);
          }
          if (url === "/api/cart/merge" && init?.method === "POST") {
            mergeBodies.push(JSON.parse(String(init.body)));
            serverCart = {
              items: [
                {
                  id: "cart-item-after-logout",
                  productId: guestProduct.id,
                  quantity: 2,
                  lineTotal: guestProduct.price * 2,
                  product: guestProduct,
                },
              ],
              subtotal: guestProduct.price * 2,
              itemCount: 2,
            };
            return jsonResponse(
              {
                ...serverCart,
                warnings: [],
              },
              200
            );
          }
          throw new Error(`Unexpected fetch: ${url}`);
        })
      );

      const harness = renderProviders();
      await waitFor(() => {
        expect(harness.auth.loading).toBe(false);
        expect(harness.cart.isLoading).toBe(false);
      });

      // 1. Login & call mergeGuestCart() with empty localStorage guest cart
      expect(readStoredGuestCart()).toBeNull();
      await act(async () => {
        harness.auth.setUser(DEMO_CUSTOMER);
        await harness.cart.mergeGuestCart();
      });

      await waitFor(() => {
        expect(harness.auth.user).toEqual(DEMO_CUSTOMER);
        expect(harness.cart.isLoading).toBe(false);
      });
      expect(serverCartGetCount).toBeGreaterThanOrEqual(1);
      expect(mergeBodies).toEqual([]);

      // 2. Logout -> user becomes null, seed guest cart, verify hydrateGuestCart hydrates it
      await act(async () => {
        await harness.auth.logout();
      });

      await waitFor(() => {
        expect(harness.auth.user).toBeNull();
        expect(harness.cart.isLoading).toBe(false);
      });

      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify([{ productId: guestProduct.id, quantity: 2 }])
      );

      await act(async () => {
        await harness.cart.refreshCart();
      });

      expect(productFetchCount).toBe(1);
      expect(harness.cart.itemCount).toBe(2);
      expect(harness.cart.subtotal).toBe(guestProduct.price * 2);
      expect(harness.cart.items.map((item) => item.productId)).toEqual([
        guestProduct.id,
      ]);

      // 3. Re-login and call mergeGuestCart() -> POST /api/cart/merge must be called
      await act(async () => {
        harness.auth.setUser(DEMO_CUSTOMER);
        await harness.cart.mergeGuestCart();
      });

      await waitFor(() => {
        expect(harness.auth.user).toEqual(DEMO_CUSTOMER);
        expect(harness.cart.isLoading).toBe(false);
      });

      expect(mergeBodies).toEqual([
        { items: [{ productId: guestProduct.id, quantity: 2 }] },
      ]);
      expect(readStoredGuestCart()).toBeNull();
      expect(harness.cart.itemCount).toBe(2);
      expect(harness.cart.subtotal).toBe(guestProduct.price * 2);
    });
  });
});
