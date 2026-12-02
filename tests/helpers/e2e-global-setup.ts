import {
  assertIsolatedE2EDatabase,
  cleanupTestUsers,
  disconnectE2EPrisma,
  getE2EPrisma,
  resetE2ECartState,
} from "./e2e-db";

/**
 * Runs after Playwright's webServer is up.
 * Never unlinks prisma/e2e.db (which is already prepared before next start via
 * tests/helpers/e2e-prepare-db.ts) to prevent Linux SQLite unlinked-inode split-brain.
 */
export default async function globalSetup(): Promise<void> {
  assertIsolatedE2EDatabase();

  const prisma = getE2EPrisma();
  const [productCount, userCount] = await Promise.all([
    prisma.product.count(),
    prisma.user.count(),
  ]);

  if (productCount === 0 || userCount === 0) {
    throw new Error(
      `prisma/e2e.db is not seeded (products=${productCount}, users=${userCount}). Run e2e-prepare-db.ts before starting the server.`
    );
  }

  await cleanupTestUsers();
  await resetE2ECartState();
  await disconnectE2EPrisma();
}
