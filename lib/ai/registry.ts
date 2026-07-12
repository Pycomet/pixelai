import { openai } from "@ai-sdk/openai";
import { replicate } from "@ai-sdk/replicate";
import { fal } from "@ai-sdk/fal";
import type { ImageModel } from "ai";
import { createStabilityImageModel } from "./adapters/stability";
import { createHuggingFaceImageModel } from "./adapters/huggingface";
import { PROVIDER_META, PROVIDER_ORDER } from "./provider-meta";
import type { ProviderMeta } from "./provider-meta";
import type { ProviderKey } from "./types";

export interface ProviderEntry extends ProviderMeta {
  envKey: string;
  createModel(modelId: string): ImageModel;
}

// envKey lives here (server-only registry), not in the client-safe provider-meta module.
const ENV_KEYS: Record<ProviderKey, string> = {
  openai: "OPENAI_API_KEY",
  replicate: "REPLICATE_API_TOKEN",
  fal: "FAL_API_KEY",
  stability: "STABILITY_API_KEY",
  huggingface: "HUGGINGFACE_API_KEY",
};

const CREATE_MODEL: Record<ProviderKey, (modelId: string) => ImageModel> = {
  openai: (id) => openai.image(id),
  replicate: (id) => replicate.image(id),
  fal: (id) => fal.image(id),
  stability: (id) => createStabilityImageModel(id),
  huggingface: (id) => createHuggingFaceImageModel(id),
};

export const PROVIDERS: Record<ProviderKey, ProviderEntry> = Object.fromEntries(
  PROVIDER_ORDER.map((key) => [
    key,
    { ...PROVIDER_META[key], envKey: ENV_KEYS[key], createModel: CREATE_MODEL[key] },
  ]),
) as Record<ProviderKey, ProviderEntry>;

export { PROVIDER_ORDER };

export function getProvider(key: string): ProviderEntry {
  const entry = PROVIDERS[key as ProviderKey];
  if (!entry) throw new Error(`Unknown provider: ${key}`);
  return entry;
}

export function isModelAllowed(provider: ProviderKey, modelId: string): boolean {
  return PROVIDERS[provider].models.some((m) => m.id === modelId);
}

export function enabledProviders(): ProviderKey[] {
  return PROVIDER_ORDER.filter((key) => !!process.env[ENV_KEYS[key]]);
}
