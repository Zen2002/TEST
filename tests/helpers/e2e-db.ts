import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

export const E2E_DB_PATH = path.resolve(process.cwd(), "prisma", "e2e.db");
export const E2E_DATABASE_URL = `file:${E2E_DB_PATH}`;

/**
 * Safety guard guaranteeing E2E database operations ONLY target prisma/e2e.db
 * and NEVER touch prisma/dev.db or prisma/test.db.
 */
export function assertIsolatedE2EDatabase(
  dbPath: string = E2E_DB_PATH,
  databaseUrl: string = E2E_DATABASE_URL
): void {
  if (!dbPath || !dbPath.trim() || !databaseUrl || !databaseUrl.trim()) {
    throw new Error(
      `E2E database path and URL must be non-empty. Got path="${dbPath}", url="${databaseUrl}"`
    );
  }

  if (
    !databaseUrl.startsWith("file:") ||
    databaseUrl.includes("?") ||
    databaseUrl.includes("#")
  ) {
    throw new Error(
      `E2E database URL must start with "file:" and contain no query/fragment characters. Got url="${databaseUrl}"`
    );
  }

  const rawUrlPath = databaseUrl.slice("file:".length);
  if (!rawUrlPath || !rawUrlPath.trim()) {
    throw new Error(
      `E2E database URL must include a file path after "file:". Got url="${databaseUrl}"`
    );
  }

  const normalizedPath = path.resolve(dbPath);
  const resolvedUrlPath = path.resolve(rawUrlPath);
  const normalizedBaseName = path.basename(normalizedPath);
  const resolvedUrlBaseName = path.basename(resolvedUrlPath);

  if (
    normalizedBaseName === "dev.db" ||
    normalizedBaseName === "test.db" ||
    resolvedUrlBaseName === "dev.db" ||
    resolvedUrlBaseName === "test.db"
  ) {
    throw new Error(
      `Refusing to run E2E DB operation against protected database: path="${normalizedPath}", urlPath="${resolvedUrlPath}"`
    );
  }

  if (normalizedPath !== E2E_DB_PATH || resolvedUrlPath !== E2E_DB_PATH) {
    throw new Error(
      `E2E database path and URL must canonically equal "${E2E_DB_PATH}". Got path="${normalizedPath}", urlPath="${resolvedUrlPath}"`
    );
  }
}

let prismaInstance: PrismaClient | null = null;

export function getE2EPrisma(): PrismaClient {
  assertIsolatedE2EDatabase();
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      datasources: {
        db: {
          url: E2E_DATABASE_URL,
        },
      },
    });
  }
  return prismaInstance;
}

export async function disconnectE2EPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}

/**
 * Cleanly recreates prisma/e2e.db, pushes schema, and runs prisma/seed.ts
 * with DATABASE_URL locked to prisma/e2e.db.
 */
export async function resetAndSeedE2EDatabase(): Promise<void> {
  assertIsolatedE2EDatabase();
  await disconnectE2EPrisma();

  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    fs.rmSync(`${E2E_DB_PATH}${suffix}`, { force: true });
  }

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DATABASE_URL: E2E_DATABASE_URL,
  };

  const npxCommand = process.platform === "win32" ? "npx.cmd" : "npx";

  execFileSync(
    npxCommand,
    ["prisma", "db", "push", "--skip-generate", "--accept-data-loss"],
    {
      cwd: process.cwd(),
      env,
      stdio: "pipe",
    }
  );

  execFileSync(npxCommand, ["tsx", "prisma/seed.ts"], {
    cwd: process.cwd(),
    env,
    stdio: "pipe",
  });
}

export async function clearUserCart(email: string): Promise<void> {
  const prisma = getE2EPrisma();
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true },
  });
  if (!user) return;
  await prisma.cartItem.deleteMany({
    where: { userId: user.id },
  });
}

export async function resetE2ECartState(
  emails: string[] = [
    "customer@techstore.th",
    "suda@techstore.th",
    "admin@techstore.th",
  ]
): Promise<void> {
  for (const email of emails) {
    await clearUserCart(email);
  }
}

export async function cleanupTestUsers(): Promise<void> {
  const prisma = getE2EPrisma();
  await prisma.user.deleteMany({
    where: {
      email: {
        endsWith: "@e2e.test",
      },
    },
  });
}

export interface E2EProductRecord {
  id: string;
  slug: string;
  name: string;
  price: number;
  stock: number;
  lowStockThreshold: number;
}

export async function getProductBySlug(
  slug: string
): Promise<E2EProductRecord> {
  const prisma = getE2EPrisma();
  const product = await prisma.product.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      price: true,
      stock: true,
      lowStockThreshold: true,
    },
  });
  if (!product) {
    throw new Error(`Seeded product not found in prisma/e2e.db: ${slug}`);
  }
  return product;
}

export async function setUserCartItem(
  email: string,
  productSlug: string,
  quantity: number
): Promise<void> {
  const prisma = getE2EPrisma();
  const [user, product] = await Promise.all([
    prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true },
    }),
    getProductBySlug(productSlug),
  ]);

  if (!user) {
    throw new Error(`Seeded user not found in prisma/e2e.db: ${email}`);
  }

  await prisma.cartItem.upsert({
    where: {
      userId_productId: {
        userId: user.id,
        productId: product.id,
      },
    },
    update: { quantity },
    create: {
      userId: user.id,
      productId: product.id,
      quantity,
    },
  });
}
