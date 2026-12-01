import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSafeRedirectPath } from "@/lib/format";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ — TechSpace Thailand",
};

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawRedirect = Array.isArray(params.redirect)
    ? params.redirect[0]
    : params.redirect;
  const safeRedirect = rawRedirect
    ? getSafeRedirectPath(rawRedirect, "/")
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <LoginForm redirectPath={safeRedirect} />
    </main>
  );
}
