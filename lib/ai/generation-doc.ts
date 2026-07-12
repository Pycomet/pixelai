import type { GenerationSpec, ProviderKey } from "@/lib/ai/types";

/**
 * The exact shape persisted to the `generations` Firestore collection by
 * `app/api/generate/route.ts`. Both the write side (the route) and the read
 * side (the history gallery) must agree on this shape — import it from here
 * on both ends so the compiler enforces the seam instead of the two sides
 * drifting silently.
 */
export interface GenerationDoc {
  uid: string;
  prompt: string;
  spec: GenerationSpec;
  provider: ProviderKey;
  modelId: string;
  dimensions: { size: "1792x1024" } | { aspectRatio: "16:9" };
  blobUrl: string;
  timingMs: number;
  status: "succeeded";
  createdAt: Date;
}

export function buildGenerationDoc(params: {
  uid: string;
  prompt: string;
  spec: GenerationSpec;
  provider: ProviderKey;
  modelId: string;
  dimensions: { size: "1792x1024" } | { aspectRatio: "16:9" };
  blobUrl: string;
  timingMs: number;
}): GenerationDoc {
  return {
    uid: params.uid,
    prompt: params.prompt,
    spec: params.spec,
    provider: params.provider,
    modelId: params.modelId,
    dimensions: params.dimensions,
    blobUrl: params.blobUrl,
    timingMs: params.timingMs,
    status: "succeeded",
    createdAt: new Date(),
  };
}
