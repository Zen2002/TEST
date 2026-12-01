import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  COOKIE_NAME,
  SESSION_MAX_AGE,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
  type UserRole,
} from "@/lib/jwt";

export { COOKIE_NAME, signSessionToken, verifySessionToken };
export type { SessionPayload, UserRole };

const BCRYPT_ROUNDS = 10;

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: Date;
}

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  createdAt: true,
} as const;

export type AuthGuardResult =
  | { user: SafeUser; error: null }
  | { user: null; error: NextResponse };

export function apiError(
  code: string,
  message: string,
  status: number,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function getSessionCookieOptions() {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.COOKIE_SECURE === "true",
  };
}

export function setSessionCookie(
  response: NextResponse,
  token: string
): NextResponse {
  response.cookies.set({
    ...getSessionCookieOptions(),
    value: token,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set({
    ...getSessionCookieOptions(),
    value: "",
    maxAge: 0,
  });
  return response;
}

export function parseCookieValue(
  cookieHeader: string,
  name: string
): string | null {
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    if (key === name) {
      const value = trimmed.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export async function getTokenFromRequest(
  request?: Request
): Promise<string | null> {
  if (request) {
    const header = request.headers.get("cookie");
    if (header) {
      const fromHeader = parseCookieValue(header, COOKIE_NAME);
      if (fromHeader) return fromHeader;
    }
  }

  try {
    const store = await cookies();
    return store.get(COOKIE_NAME)?.value ?? null;
  } catch {
    // Outside Next.js request AsyncLocalStorage (e.g., direct Vitest call without Cookie header)
    return null;
  }
}

export async function getSessionUser(
  request?: Request
): Promise<SafeUser | null> {
  const token = await getTokenFromRequest(request);
  if (!token) return null;

  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: SAFE_USER_SELECT,
  });
  if (!user) return null;

  return {
    ...user,
    role: user.role as UserRole,
  };
}

export async function requireAuth(request?: Request): Promise<AuthGuardResult> {
  const user = await getSessionUser(request);
  if (!user) {
    return {
      user: null,
      error: apiError("UNAUTHORIZED", "กรุณาเข้าสู่ระบบก่อนดำเนินการ", 401),
    };
  }
  return { user, error: null };
}

export async function requireAdmin(
  request?: Request
): Promise<AuthGuardResult> {
  const auth = await requireAuth(request);
  if (auth.error) {
    return auth;
  }
  if (auth.user.role !== "ADMIN") {
    return {
      user: null,
      error: apiError("FORBIDDEN", "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้", 403),
    };
  }
  return { user: auth.user, error: null };
}
