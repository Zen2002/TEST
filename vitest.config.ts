import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const testDbUrl = `file:${path.resolve(__dirname, "prisma/test.db")}`;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    fileParallelism: false,
    testTimeout: 15000,
    setupFiles: ["./tests/helpers/setup-env.ts"],
    env: {
      DATABASE_URL: testDbUrl,
      JWT_SECRET: "vitest-jwt-secret-key-at-least-32-bytes!!",
      NODE_ENV: "test",
    },
    include: [
      "tests/unit/**/*.test.ts",
      "tests/unit/**/*.test.tsx",
      "tests/api/**/*.test.ts",
    ],
    exclude: ["tests/e2e/**", "node_modules/**", ".next/**"],
  },
});
