import type { ModelConfig, ModelMode, ProviderKey } from "./types";

/**
 * Client-safe provider metadata. This module must import ONLY from "./types" —
 * no provider SDKs (@ai-sdk/openai, @ai-sdk/replicate, @ai-sdk/fal, adapters) —
 * so "use client" components can read provider display info without bundling
 * the full server-side adapter chain.
 */
export interface ProviderMeta {
  key: ProviderKey;
  displayName: string;
  dimensionFormat: "size" | "aspectRatio";
  models: ModelConfig[];
  defaultModel: Record<ModelMode, string>;
}

export const PROVIDER_ORDER: ProviderKey[] = ["openai", "replicate", "fal", "stability", "huggingface"];

export const PROVIDER_META: Record<ProviderKey, ProviderMeta> = {
  openai: {
    key: "openai",
    displayName: "OpenAI",
    dimensionFormat: "size",
    models: [
      { id: "gpt-image-1", label: "GPT Image 1", supportsImg2Img: false },
      { id: "dall-e-3", label: "DALL·E 3", supportsImg2Img: false },
    ],
    defaultModel: { performance: "dall-e-3", quality: "gpt-image-1" },
  },
  replicate: {
    key: "replicate",
    displayName: "Replicate",
    dimensionFormat: "aspectRatio",
    models: [
      { id: "black-forest-labs/flux-schnell", label: "FLUX Schnell", supportsImg2Img: false },
      { id: "black-forest-labs/flux-1.1-pro", label: "FLUX 1.1 Pro", supportsImg2Img: false },
    ],
    defaultModel: { performance: "black-forest-labs/flux-schnell", quality: "black-forest-labs/flux-1.1-pro" },
  },
  fal: {
    key: "fal",
    displayName: "Fal",
    dimensionFormat: "aspectRatio",
    models: [
      { id: "fal-ai/flux/schnell", label: "FLUX Schnell", supportsImg2Img: true },
      { id: "fal-ai/flux-pro/v1.1", label: "FLUX Pro 1.1", supportsImg2Img: true },
    ],
    defaultModel: { performance: "fal-ai/flux/schnell", quality: "fal-ai/flux-pro/v1.1" },
  },
  stability: {
    key: "stability",
    displayName: "Stability AI",
    dimensionFormat: "aspectRatio",
    models: [{ id: "sd3.5-large", label: "SD 3.5 Large", supportsImg2Img: false }],
    defaultModel: { performance: "sd3.5-large", quality: "sd3.5-large" },
  },
  huggingface: {
    key: "huggingface",
    displayName: "HuggingFace",
    dimensionFormat: "size",
    models: [
      { id: "stabilityai/stable-diffusion-xl-base-1.0", label: "SDXL", supportsImg2Img: false },
      { id: "black-forest-labs/FLUX.1-schnell", label: "FLUX.1 Schnell", supportsImg2Img: false },
    ],
    defaultModel: {
      performance: "black-forest-labs/FLUX.1-schnell",
      quality: "stabilityai/stable-diffusion-xl-base-1.0",
    },
  },
};
