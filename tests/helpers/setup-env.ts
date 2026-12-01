import path from "node:path";

const testDbPath = path.resolve(process.cwd(), "prisma/test.db");
process.env.DATABASE_URL = `file:${testDbPath}`;
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "vitest-jwt-secret-key-at-least-32-bytes!!";
