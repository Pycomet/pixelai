import { generateImage } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getProvider, isModelAllowed } from "@/lib/ai/registry";
import { buildPrompt, STYLE_PRESETS, EMOTION_PRESETS } from "@/lib/ai/prompt-builder";
import { classifyError } from "@/lib/api/errors";
import { verifyRequest } from "@/lib/auth/verify-request";
import { adminDb } from "@/lib/firebase/admin";
import { buildGenerationDoc } from "@/lib/ai/generation-doc";
import { consumeQuota } from "@/lib/quota/consume";
import { saveGeneratedImage } from "@/lib/storage/blob";

export const maxDuration = 60;

const TIMEOUT_MS = 55_000;

const bodySchema = z.object({
  provider: z.enum(["openai", "replicate", "fal", "stability", "huggingface"]),
  modelId: z.string().min(1).max(200).optional(),
  mode: z.enum(["performance", "quality"]).optional(),
  spec: z.object({
    title: z.string().max(200).optional(),
    subject: z.string().min(3).max(500),
    stylePreset: z.enum(Object.keys(STYLE_PRESETS) as [string, ...string[]]),
    emotionPreset: z.enum(Object.keys(EMOTION_PRESETS) as [string, ...string[]]).optional(),
    overlayText: z.string().max(80).optional(),
  }),
});

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(req: Request) {
  const requestId = crypto.randomUUID().slice(0, 8);

  const authed = await verifyRequest(req);
  if (!authed) return err("unauthenticated", "Sign in to generate images.", 401);

  let parsed;
  try {
    parsed = bodySchema.safeParse(await req.json());
  } catch {
    return err("invalid_input", "Request body must be JSON.", 400);
  }
  if (!parsed.success) return err("invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.", 400);
  const { provider: providerKey, spec, mode } = parsed.data;

  const provider = getProvider(providerKey);
  if (!process.env[provider.envKey]) return err("invalid_input", `${provider.displayName} is not configured.`, 400);
  const modelId = parsed.data.modelId ?? provider.defaultModel[mode ?? "quality"];
  if (!isModelAllowed(providerKey, modelId)) return err("invalid_input", "Unknown model for this provider.", 400);

  try {
    // Quota is consumed only after auth + validation succeed, and before we spend
    // provider time/cost on generation. A thrown error here (or from buildPrompt)
    // falls through to the catch below and is reported via the same error contract.
    const quota = await consumeQuota(authed.uid, 1);
    if (!quota.ok) {
      return err("quota_exceeded", `Daily limit reached. Resets at ${quota.resetAt.toISOString()}.`, 429);
    }

    const { prompt, negativePrompt } = buildPrompt(spec);
    const dims = provider.dimensionFormat === "size" ? { size: "1792x1024" as const } : { aspectRatio: "16:9" as const };
    const started = Date.now();

    const { image } = await generateImage({
      model: provider.createModel(modelId),
      prompt,
      ...dims,
      ...(providerKey !== "openai" ? { seed: Math.floor(Math.random() * 1_000_000) } : {}),
      providerOptions: {
        stability: { negativePrompt },
        huggingface: { negativePrompt },
      },
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const timingMs = Date.now() - started;

    const genRef = adminDb().collection("generations").doc();
    const { url } = await saveGeneratedImage({
      uid: authed.uid,
      generationId: genRef.id,
      bytes: image.uint8Array,
      contentType: image.mediaType ?? "image/png",
    });
    await genRef.set(
      buildGenerationDoc({
        uid: authed.uid,
        prompt,
        spec,
        provider: providerKey,
        modelId,
        dimensions: dims,
        blobUrl: url,
        timingMs,
      }),
    );

    return NextResponse.json({ generationId: genRef.id, url, provider: providerKey, modelId, timingMs });
  } catch (e) {
    const mapped = classifyError(e);
    console.error(`[generate:${requestId}] ${providerKey}/${modelId} failed:`, e);
    return err(mapped.code, mapped.message, mapped.status);
  }
}
