"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { GUEST_CART_STORAGE_KEY } from "@/lib/constants";
import type {
  CartItemDTO,
  CartProductDTO,
  CartResponseDTO,
} from "@/lib/cart";
import { useAuth } from "@/context/AuthContext";

export interface GuestCartEntry {
  productId: string;
  quantity: number;
}

export type FetchProductResult =
  | { status: "ok"; product: CartProductDTO }
  | { status: "not_found" }
  | { status: "aborted" }
  | { status: "error" };

export interface CartActionResult {
  ok: boolean;
  error?: string;
}

interface CartContextValue {
  items: CartItemDTO[];
  subtotal: number;
  itemCount: number;
  isLoading: boolean;
  isMutating: boolean;
  isDrawerOpen: boolean;
  warnings: string[];
  openDrawer: () => void;
  closeDrawer: () => void;
  dismissWarnings: () => void;
  addItem: (
    productId: string,
    quantity?: number,
    productPreview?: CartProductDTO
  ) => Promise<CartActionResult>;
  updateQuantity: (
    productId: string,
    quantity: number
  ) => Promise<CartActionResult>;
  removeItem: (productId: string) => Promise<CartActionResult>;
  refreshCart: () => Promise<void>;
  mergeGuestCart: () => Promise<string[]>;
}

const CartContext = createContext<CartContextValue | null>(null);

function readGuestCart(): GuestCartEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const dedup = new Map<string, number>();
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === "object" &&
        typeof (entry as GuestCartEntry).productId === "string" &&
        (entry as GuestCartEntry).productId.trim().length > 0 &&
        typeof (entry as GuestCartEntry).quantity === "number" &&
        Number.isInteger((entry as GuestCartEntry).quantity) &&
        (entry as GuestCartEntry).quantity >= 1
      ) {
        const pid = (entry as GuestCartEntry).productId.trim();
        const qty = Math.min(99, (dedup.get(pid) ?? 0) + (entry as GuestCartEntry).quantity);
        dedup.set(pid, qty);
      }
    }
    return Array.from(dedup.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));
  } catch {
    return [];
  }
}

function writeGuestCart(entries: GuestCartEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    if (entries.length === 0) {
      window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        GUEST_CART_STORAGE_KEY,
        JSON.stringify(entries)
      );
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function clearGuestCart(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_CART_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function computeTotals(items: CartItemDTO[]): CartResponseDTO {
  let subtotal = 0;
  let itemCount = 0;
  for (const item of items) {
    subtotal += item.lineTotal;
    itemCount += item.quantity;
  }
  return { items, subtotal, itemCount };
}

export function pruneNotFoundGuestEntries(
  currentEntries: GuestCartEntry[],
  notFoundIds: ReadonlySet<string>
): GuestCartEntry[] {
  if (notFoundIds.size === 0) return currentEntries;
  return currentEntries.filter((entry) => !notFoundIds.has(entry.productId));
}

export async function fetchProductById(
  productId: string,
  signal?: AbortSignal
): Promise<FetchProductResult> {
  if (signal?.aborted) {
    return { status: "aborted" };
  }
  try {
    const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
      cache: "no-store",
      signal,
    });
    if (signal?.aborted) {
      return { status: "aborted" };
    }
    if (res.status === 404) {
      return { status: "not_found" };
    }
    if (!res.ok) {
      return { status: "error" };
    }
    const data = await res.json().catch(() => null);
    if (signal?.aborted) {
      return { status: "aborted" };
    }
    if (!data || typeof data !== "object") {
      return { status: "error" };
    }
    const p = (data as { product?: CartProductDTO }).product;
    if (!p || p.isActive === false) {
      return { status: "not_found" };
    }
    return {
      status: "ok",
      product: {
        id: p.id,
        name: p.name,
        slug: p.slug,
        price: p.price,
        stock: p.stock,
        lowStockThreshold: p.lowStockThreshold,
        imageUrl: p.imageUrl,
        isActive: p.isActive,
        category: p.category,
      },
    };
  } catch (err) {
    if (
      signal?.aborted ||
      (err instanceof Error && err.name === "AbortError") ||
      (typeof DOMException !== "undefined" &&
        err instanceof DOMException &&
        err.name === "AbortError")
    ) {
      return { status: "aborted" };
    }
    return { status: "error" };
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<CartItemDTO[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [itemCount, setItemCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);

  const mergeInFlightRef = useRef<Promise<string[]> | null>(null);
  const hydrationAbortRef = useRef<AbortController | null>(null);
  const hydrationGenRef = useRef(0);
  const userRef = useRef(user);
  userRef.current = user;

  const invalidateGuestHydration = useCallback(() => {
    hydrationGenRef.current += 1;
    if (hydrationAbortRef.current) {
      hydrationAbortRef.current.abort();
      hydrationAbortRef.current = null;
    }
  }, []);

  const applyCartState = useCallback((cart: CartResponseDTO) => {
    setItems(cart.items);
    setSubtotal(cart.subtotal);
    setItemCount(cart.itemCount);
  }, []);

  const fetchServerCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.status === 401) {
        applyCartState({ items: [], subtotal: 0, itemCount: 0 });
        return;
      }
      if (!res.ok) {
        return;
      }
      const data = (await res.json().catch(() => null)) as CartResponseDTO | null;
      if (data && Array.isArray(data.items)) {
        applyCartState(data);
      }
    } catch {
      // Preserve existing cart state on transient or aborted network errors
    }
  }, [applyCartState]);

  const hydrateGuestCart = useCallback(async () => {
    if (mergeInFlightRef.current || userRef.current) {
      return;
    }

    invalidateGuestHydration();
    const gen = hydrationGenRef.current;
    const controller = new AbortController();
    hydrationAbortRef.current = controller;

    const isStale = () =>
      controller.signal.aborted ||
      gen !== hydrationGenRef.current ||
      mergeInFlightRef.current !== null ||
      userRef.current !== null;

    try {
      const entries = readGuestCart();
      if (isStale()) return;

      if (entries.length === 0) {
        applyCartState({ items: [], subtotal: 0, itemCount: 0 });
        return;
      }

      const results = await Promise.all(
        entries.map((entry) =>
          fetchProductById(entry.productId, controller.signal)
        )
      );

      if (isStale() || results.some((r) => r.status === "aborted")) {
        return;
      }

      const notFoundIds = new Set<string>();
      const hydratedItems: CartItemDTO[] = [];
      let hadError = false;

      entries.forEach((entry, idx) => {
        const result = results[idx];
        if (!result) return;
        if (result.status === "not_found") {
          notFoundIds.add(entry.productId);
          return;
        }
        if (result.status === "error") {
          hadError = true;
          return;
        }
        if (result.status !== "ok") {
          return;
        }
        const product = result.product;
        const cappedQty =
          product.stock > 0
            ? Math.min(entry.quantity, product.stock, 99)
            : entry.quantity;
        hydratedItems.push({
          id: product.id,
          productId: product.id,
          quantity: cappedQty,
          lineTotal: product.price * cappedQty,
          product,
        });
      });

      if (isStale()) return;

      if (notFoundIds.size > 0) {
        const latestEntries = readGuestCart();
        const prunedEntries = pruneNotFoundGuestEntries(
          latestEntries,
          notFoundIds
        );
        if (prunedEntries.length !== latestEntries.length) {
          writeGuestCart(prunedEntries);
        }
      }

      if (isStale()) return;

      if (hydratedItems.length > 0 || !hadError) {
        applyCartState(computeTotals(hydratedItems));
      }
    } finally {
      if (hydrationAbortRef.current === controller) {
        hydrationAbortRef.current = null;
      }
    }
  }, [applyCartState, invalidateGuestHydration]);

  const mergeGuestCart = useCallback(async (): Promise<string[]> => {
    invalidateGuestHydration();
    if (mergeInFlightRef.current) {
      return mergeInFlightRef.current;
    }

    const task = (async (): Promise<string[]> => {
      try {
        const guestEntries = readGuestCart();
        if (guestEntries.length === 0) {
          await fetchServerCart();
          return [];
        }

        const res = await fetch("/api/cart/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: guestEntries }),
        });

        if (!res.ok) {
          await fetchServerCart();
          return [];
        }

        const data = await res.json().catch(() => null);
        clearGuestCart();

        if (data && Array.isArray(data.items)) {
          applyCartState({
            items: data.items,
            subtotal: data.subtotal ?? 0,
            itemCount: data.itemCount ?? 0,
          });
        }

        const mergeWarnings: string[] = Array.isArray(data?.warnings)
          ? data.warnings
          : [];
        if (mergeWarnings.length > 0) {
          setWarnings(mergeWarnings);
        }
        return mergeWarnings;
      } catch {
        return [];
      } finally {
        mergeInFlightRef.current = null;
      }
    })();

    mergeInFlightRef.current = task;
    return task;
  }, [applyCartState, fetchServerCart, invalidateGuestHydration]);

  const refreshCart = useCallback(async () => {
    setIsLoading(true);
    try {
      if (user) {
        await fetchServerCart();
      } else {
        await hydrateGuestCart();
      }
    } finally {
      setIsLoading(false);
    }
  }, [user, fetchServerCart, hydrateGuestCart]);

  const userId = user?.id ?? null;

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;
    async function sync() {
      setIsLoading(true);
      try {
        if (userId) {
          invalidateGuestHydration();
          if (mergeInFlightRef.current) {
            await mergeInFlightRef.current;
          } else if (readGuestCart().length > 0) {
            await mergeGuestCart();
          } else {
            await fetchServerCart();
          }
        } else {
          setWarnings([]);
          await hydrateGuestCart();
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void sync();
    return () => {
      cancelled = true;
      invalidateGuestHydration();
    };
  }, [
    userId,
    authLoading,
    invalidateGuestHydration,
    mergeGuestCart,
    fetchServerCart,
    hydrateGuestCart,
  ]);

  const addItem = useCallback(
    async (
      productId: string,
      quantity = 1,
      productPreview?: CartProductDTO
    ): Promise<CartActionResult> => {
      if (quantity < 1 || !Number.isInteger(quantity)) {
        return { ok: false, error: "จำนวนสินค้าต้องอย่างน้อย 1 ชิ้น" };
      }

      setIsMutating(true);
      try {
        if (user) {
          const res = await fetch("/api/cart", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ productId, quantity }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            return {
              ok: false,
              error: data?.error?.message ?? "ไม่สามารถเพิ่มสินค้าลงตะกร้าได้",
            };
          }
          if (data && Array.isArray(data.items)) {
            applyCartState(data);
          }
          return { ok: true };
        }

        // Guest cart mode
        invalidateGuestHydration();
        const existingItem = items.find((i) => i.productId === productId);
        let product: CartProductDTO | null =
          productPreview ?? existingItem?.product ?? null;

        if (!product) {
          const result = await fetchProductById(productId);
          if (result.status === "ok") {
            product = result.product;
          } else if (result.status === "not_found") {
            return { ok: false, error: "ไม่พบสินค้าที่ต้องการ" };
          } else {
            return {
              ok: false,
              error: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง",
            };
          }
        }

        if (!product.isActive) {
          return { ok: false, error: "ไม่พบสินค้าที่ต้องการ" };
        }

        if (product.stock <= 0) {
          return {
            ok: false,
            error: "สินค้าหมดชั่วคราว ไม่สามารถเพิ่มลงตะกร้าได้",
          };
        }

        const currentEntries = readGuestCart();
        const currentEntry = currentEntries.find(
          (e) => e.productId === productId
        );
        const nextQty = (currentEntry?.quantity ?? 0) + quantity;

        if (nextQty > product.stock) {
          return {
            ok: false,
            error: `สินค้าในสต็อกไม่เพียงพอ (คงเหลือ ${product.stock} ชิ้น)`,
          };
        }

        if (nextQty > 99) {
          return { ok: false, error: "จำนวนสินค้าสูงสุด 99 ชิ้นต่อรายการ" };
        }

        const nextEntries = currentEntry
          ? currentEntries.map((e) =>
              e.productId === productId ? { ...e, quantity: nextQty } : e
            )
          : [...currentEntries, { productId, quantity: nextQty }];

        invalidateGuestHydration();
        writeGuestCart(nextEntries);

        const nextItems: CartItemDTO[] = existingItem
          ? items.map((i) =>
              i.productId === productId
                ? {
                    ...i,
                    quantity: nextQty,
                    lineTotal: product.price * nextQty,
                    product,
                  }
                : i
            )
          : [
              ...items,
              {
                id: product.id,
                productId: product.id,
                quantity: nextQty,
                lineTotal: product.price * nextQty,
                product,
              },
            ];

        applyCartState(computeTotals(nextItems));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง",
        };
      } finally {
        setIsMutating(false);
      }
    },
    [user, items, applyCartState, invalidateGuestHydration]
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number): Promise<CartActionResult> => {
      setIsMutating(true);
      try {
        if (user) {
          const res = await fetch(
            `/api/cart/${encodeURIComponent(productId)}`,
            {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ quantity }),
            }
          );
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            return {
              ok: false,
              error: data?.error?.message ?? "ไม่สามารถอัปเดตจำนวนสินค้าได้",
            };
          }
          if (data && Array.isArray(data.items)) {
            applyCartState(data);
          }
          return { ok: true };
        }

        // Guest cart mode
        invalidateGuestHydration();
        const currentEntries = readGuestCart();
        if (quantity <= 0) {
          const filteredEntries = currentEntries.filter(
            (e) => e.productId !== productId
          );
          writeGuestCart(filteredEntries);
          const filteredItems = items.filter((i) => i.productId !== productId);
          applyCartState(computeTotals(filteredItems));
          return { ok: true };
        }

        const targetItem = items.find((i) => i.productId === productId);
        const maxStock = targetItem ? targetItem.product.stock : 99;
        if (quantity > maxStock) {
          return {
            ok: false,
            error: `สินค้าในสต็อกไม่เพียงพอ (คงเหลือ ${maxStock} ชิ้น)`,
          };
        }
        if (quantity > 99) {
          return { ok: false, error: "จำนวนสินค้าสูงสุด 99 ชิ้นต่อรายการ" };
        }

        const nextEntries = currentEntries.map((e) =>
          e.productId === productId ? { ...e, quantity } : e
        );
        writeGuestCart(nextEntries);

        const nextItems = items.map((i) =>
          i.productId === productId
            ? { ...i, quantity, lineTotal: i.product.price * quantity }
            : i
        );
        applyCartState(computeTotals(nextItems));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง",
        };
      } finally {
        setIsMutating(false);
      }
    },
    [user, items, applyCartState, invalidateGuestHydration]
  );

  const removeItem = useCallback(
    async (productId: string): Promise<CartActionResult> => {
      setIsMutating(true);
      try {
        if (user) {
          const res = await fetch(
            `/api/cart/${encodeURIComponent(productId)}`,
            {
              method: "DELETE",
            }
          );
          const data = await res.json().catch(() => null);
          if (!res.ok) {
            return {
              ok: false,
              error: data?.error?.message ?? "ไม่สามารถลบสินค้าออกจากตะกร้าได้",
            };
          }
          if (data && Array.isArray(data.items)) {
            applyCartState(data);
          }
          return { ok: true };
        }

        // Guest cart mode
        invalidateGuestHydration();
        const nextEntries = readGuestCart().filter(
          (e) => e.productId !== productId
        );
        writeGuestCart(nextEntries);
        const nextItems = items.filter((i) => i.productId !== productId);
        applyCartState(computeTotals(nextItems));
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง",
        };
      } finally {
        setIsMutating(false);
      }
    },
    [user, items, applyCartState, invalidateGuestHydration]
  );

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);
  const dismissWarnings = useCallback(() => setWarnings([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      subtotal,
      itemCount,
      isLoading,
      isMutating,
      isDrawerOpen,
      warnings,
      openDrawer,
      closeDrawer,
      dismissWarnings,
      addItem,
      updateQuantity,
      removeItem,
      refreshCart,
      mergeGuestCart,
    }),
    [
      items,
      subtotal,
      itemCount,
      isLoading,
      isMutating,
      isDrawerOpen,
      warnings,
      openDrawer,
      closeDrawer,
      dismissWarnings,
      addItem,
      updateQuantity,
      removeItem,
      refreshCart,
      mergeGuestCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return ctx;
}
