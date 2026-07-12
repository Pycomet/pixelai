import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    // `environmentMatchGlobs` was removed in Vitest 4; per-glob environment
    // overrides now go through `projects`. Keeps the original intent: jsdom
    // for *.test.tsx and anything under hooks/, node everywhere else.
    projects: [
      {
        extends: true,
        test: {
          environment: "jsdom",
          include: ["**/*.test.tsx", "hooks/**"],
        },
      },
    ],
  },
  resolve: { alias: { "@": path.resolve(__dirname, ".") } },
});
