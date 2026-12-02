"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";

interface LoginFormProps {
  redirectPath: string | null;
}

export function LoginForm({ redirectPath }: LoginFormProps) {
  const router = useRouter();
  const { setUser } = useAuth();
  const { mergeGuestCart } = useCart();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const registerHref = redirectPath
    ? `/register?redirect=${encodeURIComponent(redirectPath)}`
    : "/register";

  function handleFillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(
          data?.error?.message ?? "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"
        );
        return;
      }

      if (data?.user) {
        setUser(data.user);
      }
      await mergeGuestCart();

      const target =
        redirectPath ?? (data?.user?.role === "ADMIN" ? "/admin" : "/");
      router.push(target);
      router.refresh();
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
      <div className="mb-6 text-center">
        <Link
          href="/"
          className="text-xs font-semibold uppercase tracking-widest text-zinc-500 hover:text-zinc-900"
        >
          TechSpace Thailand
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
          เข้าสู่ระบบ
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          ยินดีต้อนรับกลับสู่ TechSpace Thailand
        </p>
      </div>

      {error && (
        <div
          role="alert"
          data-testid="login-error"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-sm font-medium text-zinc-700"
          >
            อีเมล
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            data-testid="login-email"
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-sm font-medium text-zinc-700"
          >
            รหัสผ่าน
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            data-testid="login-password"
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          data-testid="login-submit"
          className="w-full rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-zinc-600">
        ยังไม่มีบัญชี?{" "}
        <Link
          href={registerHref}
          className="font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-700"
        >
          สมัครสมาชิก
        </Link>
      </p>

      <div
        data-testid="demo-accounts-card"
        className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
          บัญชีทดลองใช้งาน (Demo Accounts)
        </p>
        <div className="mt-3 space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-900">
                <ShieldCheck className="h-3.5 w-3.5 text-zinc-700" />
                <span>ผู้ดูแลระบบ (Admin)</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-zinc-500">
                admin@techstore.th / Admin1234!
              </p>
            </div>
            <button
              type="button"
              data-testid="demo-fill-admin"
              onClick={() => handleFillDemo("admin@techstore.th", "Admin1234!")}
              className="shrink-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100"
            >
              ใช้บัญชี Admin
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-900">
                <User className="h-3.5 w-3.5 text-zinc-700" />
                <span>ลูกค้าทั่วไป (Customer)</span>
              </div>
              <p className="mt-0.5 truncate text-xs text-zinc-500">
                customer@techstore.th / Customer1234!
              </p>
            </div>
            <button
              type="button"
              data-testid="demo-fill-customer"
              onClick={() =>
                handleFillDemo("customer@techstore.th", "Customer1234!")
              }
              className="shrink-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100"
            >
              ใช้บัญชีลูกค้า
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
