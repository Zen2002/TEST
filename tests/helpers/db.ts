import { execSync } from "node:child_process";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { hashPassword, COOKIE_NAME, type UserRole } from "@/lib/auth";

export const TEST_DATABASE_URL = `file:${path.resolve(
  process.cwd(),
  "prisma/test.db"
)}`;

let schemaReady = false;

export function ensureTestDatabaseSchema(): void {
  if (schemaReady) return;
  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: TEST_DATABASE_URL,
    },
    stdio: "pipe",
  });
  schemaReady = true;
}

export async function resetTestDatabase(): Promise<void> {
  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

export async function createTestUser(overrides?: {
  email?: string;
  password?: string;
  name?: string;
  role?: UserRole;
}) {
  const email = (
    overrides?.email ?? `user-${Date.now()}-${Math.random().toString(36).slice(2)}@test.th`
  )
    .trim()
    .toLowerCase();
  const password = overrides?.password ?? "Password123!";
  const name = overrides?.name ?? "ผู้ใช้ทดสอบ";
  const role: UserRole = overrides?.role ?? "CUSTOMER";
  const passwordHash = await hashPassword(password);

  return prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      role,
    },
  });
}

export function extractSessionCookie(response: Response): string | null {
  const headersWithGetSetCookie = response.headers as Headers & {
    getSetCookie?: () => string[];
  };
  const setCookies =
    typeof headersWithGetSetCookie.getSetCookie === "function"
      ? headersWithGetSetCookie.getSetCookie()
      : (() => {
          const single = response.headers.get("set-cookie");
          return single ? [single] : [];
        })();

  for (const cookieStr of setCookies) {
    const firstPair = cookieStr.split(";")[0]?.trim();
    if (firstPair && firstPair.startsWith(`${COOKIE_NAME}=`)) {
      return firstPair;
    }
  }
  return null;
}

export function makeJsonRequest(
  urlPath: string,
  method: string,
  body?: unknown,
  cookie?: string | null
): Request {
  const headers = new Headers();
  if (body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (cookie) {
    headers.set("cookie", cookie);
  }
  return new Request(`http://localhost:3000${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}
