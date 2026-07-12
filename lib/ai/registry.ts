import { openai } from "@ai-sdk/openai";
import { replicate } from "@ai-sdk/replicate";
import { fal } from "@ai-sdk/fal";
import type { ImageModel } from "ai";
import { createStabilityImageModel } from "./adapters/stability";
import { createHuggingFaceImageModel } from "./adapters/huggingface";
import type { ModelConfig, ModelMode, ProviderKey } from "./types";

export interface ProviderEntry {
  key: ProviderKey;
  displayName: string;
  dimensionFormat: "size" | "aspectRatio";
  envKey: string;
  models: ModelConfig[];
  defaultModel: Record<ModelMode, string>;
  createModel(modelId: string): ImageModel;
}

export const PROVIDERS: Record<ProviderKey, ProviderEntry> = {
  openai: {
    key: "openai",
    displayName: "OpenAI",
    dimensionFormat: "size",
    envKey: "OPENAI_API_KEY",
    models: [
      { id: "gpt-image-1", label: "GPT Image 1", supportsImg2Img: false },
      { id: "dall-e-3", label: "DALL·E 3", supportsImg2Img: false },
    ],
    defaultModel: { performance: "dall-e-3", quality: "gpt-image-1" },
    createModel: (id) => openai.image(id),
  },
  replicate: {
    key: "replicate",
    displayName: "Replicate",
    dimensionFormat: "aspectRatio",
    envKey: "REPLICATE_API_TOKEN",
    models: [
      { id: "black-forest-labs/flux-schnell", label: "FLUX Schnell", supportsImg2Img: false },
      { id: "black-forest-labs/flux-1.1-pro", label: "FLUX 1.1 Pro", supportsImg2Img: false },
    ],
    defaultModel: { performance: "black-forest-labs/flux-schnell", quality: "black-forest-labs/flux-1.1-pro" },
    createModel: (id) => replicate.image(id),
  },
  fal: {
    key: "fal",
    displayName: "Fal",
    dimensionFormat: "aspectRatio",
    envKey: "FAL_API_KEY",
    models: [
      { id: "fal-ai/flux/schnell", label: "FLUX Schnell", supportsImg2Img: true },
      { id: "fal-ai/flux-pro/v1.1", label: "FLUX Pro 1.1", supportsImg2Img: true },
    ],
    defaultModel: { performance: "fal-ai/flux/schnell", quality: "fal-ai/flux-pro/v1.1" },
    createModel: (id) => fal.image(id),
  },
  stability: {
    key: "stability",
    displayName: "Stability AI",
    dimensionFormat: "aspectRatio",
    envKey: "STABILITY_API_KEY",
    models: [{ id: "sd3.5-large", label: "SD 3.5 Large", supportsImg2Img: false }],
    defaultModel: { performance: "sd3.5-large", quality: "sd3.5-large" },
    createModel: (id) => createStabilityImageModel(id),
  },
  huggingface: {
    key: "huggingface",
    displayName: "HuggingFace",
    dimensionFormat: "size",
    envKey: "HUGGINGFACE_API_KEY",
    models: [
      { id: "stabilityai/stable-diffusion-xl-base-1.0", label: "SDXL", supportsImg2Img: false },
      { id: "black-forest-labs/FLUX.1-schnell", label: "FLUX.1 Schnell", supportsImg2Img: false },
    ],
    defaultModel: {
      performance: "black-forest-labs/FLUX.1-schnell",
      quality: "stabilityai/stable-diffusion-xl-base-1.0",
    },
    createModel: (id) => createHuggingFaceImageModel(id),
  },
};

export const PROVIDER_ORDER: ProviderKey[] = ["openai", "replicate", "fal", "stability", "huggingface"];

export function getProvider(key: string): ProviderEntry {
  const entry = PROVIDERS[key as ProviderKey];
  if (!entry) throw new Error(`Unknown provider: ${key}`);
  return entry;
}

export function isModelAllowed(provider: ProviderKey, modelId: string): boolean {
  return PROVIDERS[provider].models.some((m) => m.id === modelId);
}

export function enabledProviders(): ProviderKey[] {
  return PROVIDER_ORDER.filter((key) => !!process.env[PROVIDERS[key].envKey]);
}
