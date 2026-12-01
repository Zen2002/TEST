import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  SAFE_USER_SELECT,
  apiError,
  hashPassword,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";
import { registerSchema } from "@/lib/validators";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", "รูปแบบข้อมูลไม่ถูกต้อง", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      "กรุณากรอกข้อมูลให้ครบถ้วนและถูกต้อง",
      400,
      parsed.error.flatten().fieldErrors
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const name = parsed.data.name.trim();

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    return apiError(
      "EMAIL_EXISTS",
      "อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่นหรือเข้าสู่ระบบ",
      409
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        // Hardcoded CUSTOMER role to prevent client-side privilege escalation
        role: "CUSTOMER",
      },
      select: SAFE_USER_SELECT,
    });

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: "CUSTOMER",
    });

    const response = NextResponse.json({ user }, { status: 201 });
    return setSessionCookie(response, token);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return apiError(
        "EMAIL_EXISTS",
        "อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่นหรือเข้าสู่ระบบ",
        409
      );
    }
    console.error("[api/auth/register] Unexpected error:", error);
    return apiError(
      "INTERNAL_ERROR",
      "เกิดข้อผิดพลาดในการสมัครสมาชิก กรุณาลองใหม่อีกครั้ง",
      500
    );
  }
}
