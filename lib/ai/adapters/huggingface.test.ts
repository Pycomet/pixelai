import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHuggingFaceImageModel } from "./huggingface";

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

describe("huggingface adapter", () => {
  beforeEach(() => {
    process.env.HUGGINGFACE_API_KEY = "hf_test";
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(PNG_BYTES, { status: 200, headers: { "content-type": "image/png" } }),
    ));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("POSTs to the model inference URL with inputs payload", async () => {
    const model = createHuggingFaceImageModel("stabilityai/stable-diffusion-xl-base-1.0");
    const result = await model.doGenerate({
      prompt: "a red fox",
      n: 1,
      size: "1344x768",
      aspectRatio: undefined,
      seed: undefined,
      files: undefined,
      mask: undefined,
      providerOptions: {},
    });
    expect(result.images[0]).toBeInstanceOf(Uint8Array);
    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(String(url)).toContain("stabilityai/stable-diffusion-xl-base-1.0");
    expect(init.headers.Authorization).toBe("Bearer hf_test");
    expect(JSON.parse(init.body).inputs).toBe("a red fox");
  });

  it("surfaces cold-start/unavailable errors", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("model loading", { status: 503 }));
    const model = createHuggingFaceImageModel("stabilityai/stable-diffusion-xl-base-1.0");
    await expect(
      model.doGenerate({
        prompt: "x",
        n: 1,
        size: undefined,
        aspectRatio: undefined,
        seed: undefined,
        files: undefined,
        mask: undefined,
        providerOptions: {},
      }),
    ).rejects.toThrow(/huggingface/i);
  });
});
