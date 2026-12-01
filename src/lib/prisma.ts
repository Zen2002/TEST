import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaPragmasPromise: Promise<void> | undefined;
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma: PrismaClient =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export function ensureSqlitePragmas(): Promise<void> {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return Promise.resolve();
  }

  if (!globalForPrisma.prismaPragmasPromise) {
    globalForPrisma.prismaPragmasPromise = (async () => {
      try {
        // Set busy_timeout FIRST so concurrent WAL mode switches wait cleanly
        await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 5000;");
        await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
      } catch (err) {
        // Reset promise so a later call can retry if DB wasn't ready during early import
        globalForPrisma.prismaPragmasPromise = undefined;
        if (process.env.NODE_ENV === "development") {
          console.warn("[prisma] SQLite PRAGMA init skipped:", err);
        }
      }
    })();
  }

  return globalForPrisma.prismaPragmasPromise;
}

// Kick off safely on first server import (no-op during `next build`)
if (process.env.NEXT_PHASE !== "phase-production-build") {
  void ensureSqlitePragmas();
}
