import type { ImageModelV4, ImageModelV4CallOptions } from "@ai-sdk/provider";

const STABILITY_URL = "https://api.stability.ai/v2beta/stable-image/generate/sd3";

/**
 * Custom AI SDK image-model adapter for Stability AI's Stable Image Generate API.
 *
 * Targets @ai-sdk/provider's ImageModelV4 (specificationVersion "v4"), the version
 * installed in this repo (@ai-sdk/provider@4.0.3). `ai`'s `ImageModel` type is
 * `string | ImageModelV4 | ImageModelV3 | ImageModelV2`, so an ImageModelV4 object
 * is directly assignable to the registry's `ImageModel` return type.
 */
export function createStabilityImageModel(modelId: string): ImageModelV4 {
  return {
    specificationVersion: "v4",
    provider: "stability",
    modelId,
    maxImagesPerCall: 1,
    async doGenerate(options: ImageModelV4CallOptions) {
      const apiKey = process.env.STABILITY_API_KEY;
      if (!apiKey) throw new Error("STABILITY_API_KEY is not set");

      const form = new FormData();
      form.set("prompt", options.prompt ?? "");
      form.set("model", modelId);
      form.set("output_format", "png");
      if (options.aspectRatio) form.set("aspect_ratio", options.aspectRatio);
      if (options.seed !== undefined) form.set("seed", String(options.seed));
      const negative = (options.providerOptions?.stability as { negativePrompt?: string } | undefined)
        ?.negativePrompt;
      if (negative) form.set("negative_prompt", negative);

      const res = await fetch(STABILITY_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "image/*" },
        body: form,
        signal: options.abortSignal,
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(`Stability API error ${res.status}: ${detail.slice(0, 300)}`);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      return {
        images: [bytes],
        warnings: [],
        response: { timestamp: new Date(), modelId, headers: undefined },
      };
    },
  };
}
