import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  apiError,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type UserRole,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "กรุณากรอกอีเมลและรหัสผ่าน",
      400,
      parsed.error.flatten().fieldErrors
    );
  }

  const email = parsed.data.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return apiError("INVALID_CREDENTIALS", "อีเมลหรือรหัสผ่านไม่ถูกต้อง", 401);
  }

  const safeUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    createdAt: user.createdAt,
  };

  const token = await signSessionToken({
    sub: safeUser.id,
    email: safeUser.email,
    name: safeUser.name,
    role: safeUser.role,
  });

  const response = NextResponse.json({ user: safeUser }, { status: 200 });
  return setSessionCookie(response, token);
}
