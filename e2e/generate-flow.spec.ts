import { expect, test } from "@playwright/test";

test("generate flow renders a result card", async ({ page }) => {
  await page.route("**/api/providers", (r) =>
    r.fulfill({ json: { providers: ["replicate"] } }),
  );
  await page.route("**/api/generate", (r) =>
    r.fulfill({
      json: {
        generationId: "g1",
        url: "https://placehold.co/640x360.png",
        provider: "replicate",
        modelId: "m",
        timingMs: 1234,
      },
    }),
  );
  await page.goto("/dashboard");
  await page.getByLabel(/subject/i).fill("a developer reviewing code at night");
  await page.getByRole("button", { name: /generate/i }).click();
  await expect(page.getByRole("img", { name: /replicate/i })).toBeVisible({ timeout: 15_000 });
});
