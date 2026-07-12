import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { z } from "zod";
import { verifyRequest } from "@/lib/auth/verify-request";
import { EMOTION_PRESETS, STYLE_PRESETS } from "@/lib/ai/prompt-builder";

const bodySchema = z.object({
  title: z.string().min(3).max(200),
});

const inferenceSchema = z.object({
  subject: z.string().min(1),
  stylePreset: z.enum(Object.keys(STYLE_PRESETS) as [string, ...string[]]),
  emotionPreset: z.enum(Object.keys(EMOTION_PRESETS) as [string, ...string[]]).optional(),
  overlayText: z.string().max(80).optional(),
});

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(req: Request) {
  const authed = await verifyRequest(req);
  if (!authed) return err("unauthenticated", "Sign in to infer from title.", 401);

  if (process.env.FEATURE_YT_IMPORT !== "1") {
    return err("invalid_input", "Not found.", 404);
  }

  if (!process.env.OPENAI_API_KEY) {
    return err("provider_error", "Title inference is not configured.", 502);
  }

  let parsed;
  try {
    parsed = bodySchema.safeParse(await req.json());
  } catch {
    return err("invalid_input", "Request body must be JSON.", 400);
  }
  if (!parsed.success) return err("invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.", 400);

  const { title } = parsed.data;

  try {
    const { object } = await generateObject({
      model: openai("gpt-4o-mini"),
      schema: inferenceSchema,
      system: `You are an expert YouTube thumbnail strategist. Given a video title, you identify the best visual elements to make a high-CTR thumbnail.

Guidelines:
- "subject" should describe a concrete, photographable scene or subject (avoid abstract descriptions)
- Choose the style preset that best matches the video's niche and energy
- Choose the emotion that would make a viewer most likely to click
- "overlayText" should be a punchy 1-6 word hook — not just a repeat of the title`,
      prompt: `Video title: "${title}"

Infer the best thumbnail subject, style preset, emotion preset, and overlay text for this YouTube video.`,
      temperature: 0.4,
      abortSignal: AbortSignal.timeout(10_000),
    });

    return NextResponse.json({
      subject: object.subject,
      stylePreset: object.stylePreset,
      emotionPreset: object.emotionPreset,
      overlayText: object.overlayText,
    });
  } catch (e) {
    console.error("[infer-from-title] Error:", e);
    return err("provider_error", "Failed to infer from title. Please try again.", 502);
  }
}
