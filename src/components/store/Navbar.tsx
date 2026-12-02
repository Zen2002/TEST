"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  Menu,
  X,
  LogOut,
  Shield,
  Package,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

export function Navbar() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { itemCount, openDrawer } = useCart();

  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileMenuOpen(false);
    if (trimmed) {
      router.push(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/products");
    }
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      setMobileMenuOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand & Main Nav */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2 text-base font-semibold tracking-tight text-zinc-900"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-white">
              TS
            </span>
            <span className="hidden sm:inline">TechSpace</span>
          </Link>

          <nav
            aria-label="เมนูหลัก"
            className="hidden items-center gap-5 md:flex"
          >
            <Link
              href="/"
              className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
            >
              หน้าแรก
            </Link>
            <Link
              href="/products"
              className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
            >
              สินค้าทั้งหมด
            </Link>
          </nav>
        </div>

        {/* Center: Search */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden max-w-md flex-1 md:block"
          role="search"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาคีย์บอร์ด หูฟัง อุปกรณ์ตั้งโต๊ะ..."
              aria-label="ค้นหาสินค้า"
              data-testid="navbar-search-input"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-4 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-zinc-900 focus:bg-white focus:outline-none"
            />
          </div>
        </form>

        {/* Right: Cart & Auth */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={openDrawer}
            data-testid="cart-button"
            aria-label={`ตะกร้าสินค้า (${itemCount} ชิ้น)`}
            className="relative inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">ตะกร้า</span>
            <span
              data-testid="cart-badge"
              className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-zinc-900 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white"
            >
              {itemCount}
            </span>
          </button>

          {/* Desktop Auth Menu */}
          <div className="hidden items-center gap-2 md:flex">
            {authLoading ? (
              <div className="h-9 w-28 animate-pulse rounded-xl bg-zinc-100" />
            ) : user ? (
              <>
                <span
                  data-testid="nav-user-name"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-50 px-3 py-2 text-sm font-medium text-zinc-700"
                >
                  <UserIcon className="h-3.5 w-3.5 text-zinc-500" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </span>

                <Link
                  href="/orders"
                  data-testid="nav-orders-link"
                  className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                >
                  <Package className="h-4 w-4" />
                  <span>คำสั่งซื้อ</span>
                </Link>

                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    data-testid="nav-admin-link"
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-900 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>แอดมิน</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  data-testid="nav-logout-button"
                  className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                  <span>ออกจากระบบ</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  data-testid="nav-login-link"
                  className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                >
                  เข้าสู่ระบบ
                </Link>
                <Link
                  href="/register"
                  data-testid="nav-register-link"
                  className="rounded-xl bg-zinc-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
                >
                  สมัครสมาชิก
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="เปิดเมนู"
            className="inline-flex items-center justify-center rounded-xl border border-zinc-200 p-2 text-zinc-700 hover:bg-zinc-50 md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 pb-4 pt-3 md:hidden">
          <form onSubmit={handleSearchSubmit} className="mb-3" role="search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาสินค้า Gadget..."
                aria-label="ค้นหาสินค้า"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-4 text-sm text-zinc-900 focus:border-zinc-900 focus:bg-white focus:outline-none"
              />
            </div>
          </form>

          <div className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              หน้าแรก
            </Link>
            <Link
              href="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              สินค้าทั้งหมด
            </Link>
            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
            >
              ตะกร้าสินค้า ({itemCount})
            </Link>

            <div className="my-2 border-t border-zinc-100" />

            {user ? (
              <>
                <p className="px-3 py-1 text-xs font-medium text-zinc-500">
                  {user.name} ({user.email})
                </p>
                <Link
                  href="/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  ประวัติคำสั่งซื้อ
                </Link>
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
                  >
                    ระบบหลังบ้าน (แอดมิน)
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  ออกจากระบบ
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-xl border border-zinc-200 px-3 py-2 text-center text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  เข้าสู่ระบบ
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-xl bg-zinc-900 px-3 py-2 text-center text-sm font-medium text-white hover:bg-zinc-800"
                >
                  สมัครสมาชิก
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
