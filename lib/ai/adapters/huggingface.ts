import type { ImageModelV4, ImageModelV4CallOptions } from "@ai-sdk/provider";

export function createHuggingFaceImageModel(modelId: string): ImageModelV4 {
  return {
    specificationVersion: "v4",
    provider: "huggingface",
    modelId,
    maxImagesPerCall: 1,
    async doGenerate(options: ImageModelV4CallOptions) {
      const apiKey = process.env.HUGGINGFACE_API_KEY;
      if (!apiKey) throw new Error("HUGGINGFACE_API_KEY is not set");

      const [width, height] = options.size ? options.size.split("x").map(Number) : [1344, 768];
      const negative = (options.providerOptions?.huggingface as { negativePrompt?: string } | undefined)?.negativePrompt;

      const res = await fetch(`https://router.huggingface.co/hf-inference/models/${modelId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          inputs: options.prompt ?? "",
          parameters: { width, height, ...(negative ? { negative_prompt: negative } : {}) },
        }),
        signal: options.abortSignal,
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new Error(`HuggingFace API error ${res.status}: ${detail.slice(0, 300)}`);
      }
      const bytes = new Uint8Array(await res.arrayBuffer());
      return { images: [bytes], warnings: [], response: { timestamp: new Date(), modelId, headers: undefined } };
    },
  };
}
