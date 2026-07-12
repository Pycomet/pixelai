import type { GenerationSpec } from "./types";

export const STYLE_PRESETS: Record<string, { label: string; positive: string; negative?: string }> = {
  bold: { label: "Bold & Punchy", positive: "bold vibrant colors, high contrast, dramatic lighting, eye-catching composition" },
  minimal: { label: "Minimal", positive: "clean minimal design, generous negative space, flat modern aesthetic" },
  tech: { label: "Tech", positive: "sleek futuristic tech aesthetic, neon accents, digital interface elements, crisp detail" },
  gaming: { label: "Gaming", positive: "energetic gaming aesthetic, saturated neon-punk palette, dynamic action framing" },
  vlog: { label: "Vlog", positive: "warm lifestyle photography, natural light, authentic candid feel, shallow depth of field" },
  photoreal: { label: "Photoreal", positive: "photorealistic, professional DSLR photo, sharp focus, studio lighting" },
};

export const EMOTION_PRESETS: Record<string, string> = {
  excited: "excited energetic expression, dynamic pose",
  shocked: "shocked wide-eyed expression, dramatic reaction",
  serious: "serious focused expression, confident posture",
  happy: "warm genuine smile, welcoming body language",
  curious: "curious intrigued expression, leaning in",
};

export const NEGATIVE_PROMPT_BASE =
  "blurry, low quality, distorted, deformed, disfigured, watermark, signature, low resolution, oversaturated, amateurish, cluttered composition";

export function buildPrompt(spec: GenerationSpec): { prompt: string; negativePrompt: string } {
  const style = STYLE_PRESETS[spec.stylePreset];
  if (!style) throw new Error(`Unknown style preset: ${spec.stylePreset}`);

  const parts: string[] = [];
  if (spec.title) parts.push(`YouTube thumbnail for a video titled "${spec.title}".`);
  parts.push(spec.subject);
  parts.push(style.positive);
  if (spec.emotionPreset && EMOTION_PRESETS[spec.emotionPreset]) parts.push(EMOTION_PRESETS[spec.emotionPreset]);
  if (spec.overlayText) {
    parts.push(`prominent bold text overlay reading "${spec.overlayText}", large legible typography`);
  }
  parts.push("16:9 composition, thumbnail-optimized framing, high detail");

  const negatives = [NEGATIVE_PROMPT_BASE, style.negative].filter(Boolean).join(", ");
  return { prompt: parts.join(", "), negativePrompt: negatives };
}
