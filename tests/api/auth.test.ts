import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { signSessionToken, verifySessionToken } from "@/lib/jwt";
import { requireAdmin, requireAuth } from "@/lib/auth";
import { POST as registerHandler } from "@/app/api/auth/register/route";
import { POST as loginHandler } from "@/app/api/auth/login/route";
import { POST as logoutHandler } from "@/app/api/auth/logout/route";
import { GET as meHandler } from "@/app/api/auth/me/route";
import {
  createTestUser,
  ensureTestDatabaseSchema,
  extractSessionCookie,
  makeJsonRequest,
  resetTestDatabase,
} from "../helpers/db";

describe("Auth API, JWT & RBAC Guards", () => {
  beforeAll(() => {
    ensureTestDatabaseSchema();
  });

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe("JWT sign & verify (src/lib/jwt.ts)", () => {
    it("round-trips a valid session payload", async () => {
      const token = await signSessionToken({
        sub: "user_123",
        email: "customer@techstore.th",
        name: "สมชาย ใจดี",
        role: "CUSTOMER",
      });

      const verified = await verifySessionToken(token);
      expect(verified).toEqual({
        sub: "user_123",
        email: "customer@techstore.th",
        name: "สมชาย ใจดี",
        role: "CUSTOMER",
      });
    });

    it("returns null for tampered or malformed tokens", async () => {
      expect(await verifySessionToken("not.a.jwt")).toBeNull();
      expect(await verifySessionToken("")).toBeNull();

      const valid = await signSessionToken({
        sub: "user_123",
        email: "a@b.th",
        name: "Test",
        role: "CUSTOMER",
      });
      const tampered = `${valid.slice(0, -4)}xxxx`;
      expect(await verifySessionToken(tampered)).toBeNull();
    });
  });

  describe("POST /api/auth/register", () => {
    it("registers a new CUSTOMER, omits passwordHash, and sets HttpOnly session cookie", async () => {
      const req = makeJsonRequest("/api/auth/register", "POST", {
        name: "สมหญิง ทดสอบ",
        email: "somying@test.th",
        password: "Password123!",
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(201);

      const data = await res.json();
      expect(data.user.email).toBe("somying@test.th");
      expect(data.user.name).toBe("สมหญิง ทดสอบ");
      expect(data.user.role).toBe("CUSTOMER");
      expect(data.user.passwordHash).toBeUndefined();

      const rawSetCookie = res.headers.get("set-cookie") ?? "";
      expect(rawSetCookie).toContain("techstore_session=");
      expect(rawSetCookie.toLowerCase()).toContain("httponly");
      expect(rawSetCookie.toLowerCase()).toContain("samesite=lax");
      expect(rawSetCookie).toContain("Path=/");
    });

    it("prevents privilege escalation when client sends role: ADMIN", async () => {
      const req = makeJsonRequest("/api/auth/register", "POST", {
        name: "Hacker",
        email: "hacker@test.th",
        password: "Password123!",
        role: "ADMIN",
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(201);

      const data = await res.json();
      expect(data.user.role).toBe("CUSTOMER");

      const dbUser = await prisma.user.findUnique({
        where: { email: "hacker@test.th" },
      });
      expect(dbUser?.role).toBe("CUSTOMER");
    });

    it("rejects duplicate email case-insensitively with 409 EMAIL_EXISTS", async () => {
      await createTestUser({ email: "dup@test.th" });

      const req = makeJsonRequest("/api/auth/register", "POST", {
        name: "Duplicate User",
        email: "DUP@TEST.TH",
        password: "Password123!",
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(409);
      const data = await res.json();
      expect(data.error.code).toBe("EMAIL_EXISTS");
    });

    it("rejects invalid input with 400 VALIDATION_ERROR", async () => {
      const req = makeJsonRequest("/api/auth/register", "POST", {
        name: "A",
        email: "bad-email",
        password: "123",
      });

      const res = await registerHandler(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("POST /api/auth/login", () => {
    it("logs in with valid credentials and sets session cookie", async () => {
      await createTestUser({
        email: "customer@techstore.th",
        password: "Customer1234!",
        name: "สมชาย ใจดี",
        role: "CUSTOMER",
      });

      const req = makeJsonRequest("/api/auth/login", "POST", {
        email: "CUSTOMER@techstore.th",
        password: "Customer1234!",
      });

      const res = await loginHandler(req);
      expect(res.status).toBe(200);

      const data = await res.json();
      expect(data.user.email).toBe("customer@techstore.th");
      expect(data.user.role).toBe("CUSTOMER");
      expect(data.user.passwordHash).toBeUndefined();
      expect(extractSessionCookie(res)).not.toBeNull();
    });

    it("rejects wrong password and unknown email with 401 INVALID_CREDENTIALS", async () => {
      await createTestUser({
        email: "customer@techstore.th",
        password: "Customer1234!",
      });

      const wrongPassRes = await loginHandler(
        makeJsonRequest("/api/auth/login", "POST", {
          email: "customer@techstore.th",
          password: "WrongPassword!",
        })
      );
      expect(wrongPassRes.status).toBe(401);
      expect((await wrongPassRes.json()).error.code).toBe(
        "INVALID_CREDENTIALS"
      );
      expect(extractSessionCookie(wrongPassRes)).toBeNull();

      const unknownRes = await loginHandler(
        makeJsonRequest("/api/auth/login", "POST", {
          email: "nobody@techstore.th",
          password: "Customer1234!",
        })
      );
      expect(unknownRes.status).toBe(401);
      expect((await unknownRes.json()).error.code).toBe("INVALID_CREDENTIALS");
    });
  });

  describe("GET /api/auth/me & POST /api/auth/logout", () => {
    it("returns { user: null } for unauthenticated or invalid cookie", async () => {
      const noCookieRes = await meHandler(
        makeJsonRequest("/api/auth/me", "GET")
      );
      expect(noCookieRes.status).toBe(200);
      expect(await noCookieRes.json()).toEqual({ user: null });

      const badCookieRes = await meHandler(
        makeJsonRequest(
          "/api/auth/me",
          "GET",
          undefined,
          "techstore_session=invalid-token"
        )
      );
      expect(badCookieRes.status).toBe(200);
      expect(await badCookieRes.json()).toEqual({ user: null });
    });

    it("returns current user for valid session cookie and null if user is deleted", async () => {
      const regRes = await registerHandler(
        makeJsonRequest("/api/auth/register", "POST", {
          name: "สุดา ทดสอบ",
          email: "suda@test.th",
          password: "Password123!",
        })
      );
      const cookie = extractSessionCookie(regRes);
      expect(cookie).not.toBeNull();

      const meRes = await meHandler(
        makeJsonRequest("/api/auth/me", "GET", undefined, cookie)
      );
      expect(meRes.status).toBe(200);
      const meData = await meRes.json();
      expect(meData.user.email).toBe("suda@test.th");
      expect(meData.user.passwordHash).toBeUndefined();

      // Delete user from DB — /api/auth/me should return null
      await prisma.user.delete({ where: { email: "suda@test.th" } });
      const afterDeleteRes = await meHandler(
        makeJsonRequest("/api/auth/me", "GET", undefined, cookie)
      );
      expect(afterDeleteRes.status).toBe(200);
      expect(await afterDeleteRes.json()).toEqual({ user: null });
    });

    it("clears session cookie on POST /api/auth/logout", async () => {
      const res = await logoutHandler();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });

      const setCookie = res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("techstore_session=");
      expect(setCookie).toContain("Max-Age=0");
    });
  });

  describe("requireAuth() & requireAdmin() RBAC guards", () => {
    it("enforces authentication and ADMIN role correctly", async () => {
      await createTestUser({
        email: "customer@test.th",
        password: "Password123!",
        role: "CUSTOMER",
      });
      await createTestUser({
        email: "admin@test.th",
        password: "Password123!",
        role: "ADMIN",
      });

      const custLogin = await loginHandler(
        makeJsonRequest("/api/auth/login", "POST", {
          email: "customer@test.th",
          password: "Password123!",
        })
      );
      const custCookie = extractSessionCookie(custLogin);

      const adminLogin = await loginHandler(
        makeJsonRequest("/api/auth/login", "POST", {
          email: "admin@test.th",
          password: "Password123!",
        })
      );
      const adminCookie = extractSessionCookie(adminLogin);

      // Unauthenticated
      const unauthReq = makeJsonRequest("/api/test", "GET");
      const unauthCheck = await requireAuth(unauthReq);
      expect(unauthCheck.user).toBeNull();
      expect(unauthCheck.error?.status).toBe(401);
      expect((await unauthCheck.error?.json()).error.code).toBe("UNAUTHORIZED");

      const unauthAdmin = await requireAdmin(unauthReq);
      expect(unauthAdmin.user).toBeNull();
      expect(unauthAdmin.error?.status).toBe(401);

      // Customer
      const custReq = makeJsonRequest("/api/test", "GET", undefined, custCookie);
      const custAuth = await requireAuth(custReq);
      expect(custAuth.error).toBeNull();
      expect(custAuth.user?.role).toBe("CUSTOMER");

      const custAdmin = await requireAdmin(custReq);
      expect(custAdmin.user).toBeNull();
      expect(custAdmin.error?.status).toBe(403);
      expect((await custAdmin.error?.json()).error.code).toBe("FORBIDDEN");

      // Admin
      const adminReq = makeJsonRequest("/api/test", "GET", undefined, adminCookie);
      const adminCheck = await requireAdmin(adminReq);
      expect(adminCheck.error).toBeNull();
      expect(adminCheck.user?.role).toBe("ADMIN");
    });
  });
});
