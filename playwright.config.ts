import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "pnpm dev --port 3100",
    port: 3100,
    reuseExistingServer: !process.env.CI,
    env: {
      // Server-side bypass (lib/auth/verify-request.ts): API routes skip
      // Firebase ID token verification.
      AUTH_DEV_BYPASS: "1",
      // Client-side bypass (components/auth/auth-gate.tsx,
      // contexts/auth-context.tsx, lib/firebase/client.ts): the app renders
      // without a signed-in Firebase user and without real Firebase env
      // vars configured. Dev/e2e only — never set in production.
      NEXT_PUBLIC_AUTH_DEV_BYPASS: "1",
    },
  },
});
