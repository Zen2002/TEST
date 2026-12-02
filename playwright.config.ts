import fs from "node:fs";
import path from "node:path";
import { chromium, defineConfig, devices } from "@playwright/test";

const E2E_PORT = process.env.E2E_PORT ?? "3005";
const E2E_BASE_URL = `http://127.0.0.1:${E2E_PORT}`;
const E2E_DB_PATH = path.resolve(process.cwd(), "prisma", "e2e.db");
const E2E_DATABASE_URL = `file:${E2E_DB_PATH}`;

function isExecutableFile(candidate: string | undefined): candidate is string {
  if (!candidate) return false;
  try {
    if (!fs.statSync(candidate).isFile()) return false;
    fs.accessSync(candidate, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function detectChromiumExecutable(): string | undefined {
  const candidates: Array<string | undefined> = [];

  try {
    candidates.push(chromium.executablePath());
  } catch {
    // Fallback to well-known system/container Chromium paths below.
  }

  candidates.push(
    "/opt/ms-playwright/chromium-1255/chrome-linux64/chrome",
    "/opt/ms-playwright/chromium-1255/chrome-linux/chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  );

  return candidates.find(isExecutableFile);
}

const detectedChromiumPath = detectChromiumExecutable();

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./tests/helpers/e2e-global-setup.ts",
  use: {
    baseURL: E2E_BASE_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    locale: "th-TH",
    timezoneId: "Asia/Bangkok",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: ["--disable-dev-shm-usage"],
          ...(detectedChromiumPath
            ? { executablePath: detectedChromiumPath }
            : {}),
        },
      },
    },
  ],
  webServer: {
    command: `npx tsx tests/helpers/e2e-prepare-db.ts && npm run start -- -p ${E2E_PORT}`,
    url: E2E_BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      PORT: E2E_PORT,
      DATABASE_URL: E2E_DATABASE_URL,
      COOKIE_SECURE: "false",
      JWT_SECRET:
        process.env.JWT_SECRET ?? "techspace-e2e-secret-key-min-32-chars!",
    },
  },
});
