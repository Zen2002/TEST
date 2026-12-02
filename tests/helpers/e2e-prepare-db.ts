import {
  assertIsolatedE2EDatabase,
  disconnectE2EPrisma,
  resetAndSeedE2EDatabase,
} from "./e2e-db";

async function main(): Promise<void> {
  assertIsolatedE2EDatabase();
  await resetAndSeedE2EDatabase();
  await disconnectE2EPrisma();
}

main().catch((error) => {
  console.error("[e2e-prepare-db] Failed to prepare prisma/e2e.db:", error);
  process.exit(1);
});
