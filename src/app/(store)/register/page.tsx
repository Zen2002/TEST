import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getSafeRedirectPath } from "@/lib/format";

export const metadata: Metadata = {
  title: "สมัครสมาชิก — TechSpace Thailand",
};

interface RegisterPageProps {
  searchParams: Promise<{ redirect?: string | string[] }>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const params = await searchParams;
  const rawRedirect = Array.isArray(params.redirect)
    ? params.redirect[0]
    : params.redirect;
  const safeRedirect = rawRedirect
    ? getSafeRedirectPath(rawRedirect, "/")
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <RegisterForm redirectPath={safeRedirect} />
    </main>
  );
}
