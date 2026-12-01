import { SignJWT, jwtVerify } from "jose";

export const COOKIE_NAME = "techstore_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days (604800 seconds)

export type UserRole = "CUSTOMER" | "ADMIN";

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

const DEV_FALLBACK_SECRET = "techstore-dev-jwt-secret-key-min-32-bytes!!";

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET?.trim() || DEV_FALLBACK_SECRET;
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    const sub = payload.sub;
    const email = payload.email;
    const name = payload.name;
    const role = payload.role;

    if (
      typeof sub !== "string" ||
      sub.length === 0 ||
      typeof email !== "string" ||
      typeof name !== "string" ||
      (role !== "CUSTOMER" && role !== "ADMIN")
    ) {
      return null;
    }

    return { sub, email, name, role };
  } catch {
    return null;
  }
}
