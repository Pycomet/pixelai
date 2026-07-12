import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStabilityImageModel } from "./stability";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

describe("stability adapter", () => {
  beforeEach(() => {
    process.env.STABILITY_API_KEY = "sk-stability-test";
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(PNG_BYTES, { status: 200, headers: { "content-type": "image/png" } }),
    ));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("calls the Stability REST API and returns image bytes", async () => {
    const model = createStabilityImageModel("sd3.5-large");
    const result = await model.doGenerate({
      prompt: "a red fox",
      n: 1,
      aspectRatio: "16:9",
      size: undefined,
      seed: 42,
      files: undefined,
      mask: undefined,
      providerOptions: {},
    });
    expect(result.images).toHaveLength(1);
    expect(result.images[0]).toBeInstanceOf(Uint8Array);
    const call = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(call[0])).toContain("api.stability.ai");
    expect(call[1].headers.Authorization).toBe("Bearer sk-stability-test");
  });

  it("throws a descriptive error on non-200 responses", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ errors: ["invalid prompt"] }), { status: 400 }),
    );
    const model = createStabilityImageModel("sd3.5-large");
    await expect(
      model.doGenerate({ prompt: "x", n: 1, size: undefined, aspectRatio: "16:9", seed: undefined, files: undefined, mask: undefined, providerOptions: {} }),
    ).rejects.toThrow(/stability/i);
  });
});
