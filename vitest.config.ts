import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["**/*.test.ts"],
          // lib/quota tests need the Firestore emulator — run them via `pnpm test:quota`.
          // e2e/ holds Playwright specs, not vitest tests.
          exclude: ["**/node_modules/**", "**/.next/**", "hooks/**", "lib/quota/**", "e2e/**"],
        },
      },
      {
        // Emulator-backed tests, excluded from the default run (see `test` vs
        // `test:quota` scripts in package.json).
        extends: true,
        test: {
          name: "quota",
          environment: "node",
          include: ["lib/quota/**/*.test.ts"],
          exclude: ["**/node_modules/**", "**/.next/**"],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          include: ["**/*.test.tsx", "hooks/**/*.test.{ts,tsx}"],
          exclude: ["**/node_modules/**", "**/.next/**", "e2e/**"],
        },
      },
    ],
  },
});
