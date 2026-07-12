import { describe, expect, it } from "vitest";
import { buildPrompt, STYLE_PRESETS, EMOTION_PRESETS } from "./prompt-builder";

describe("buildPrompt", () => {
  it("composes subject, style, and emotion into the prompt", () => {
    const { prompt, negativePrompt } = buildPrompt({
      subject: "a developer reviewing code at night",
      stylePreset: "tech",
      emotionPreset: "excited",
      overlayText: "AI CODE REVIEW",
    });
    expect(prompt).toContain("a developer reviewing code at night");
    expect(prompt).toContain(STYLE_PRESETS.tech.positive);
    expect(prompt).toContain(EMOTION_PRESETS.excited);
    expect(prompt).toMatch(/AI CODE REVIEW/);
    expect(negativePrompt.length).toBeGreaterThan(10);
  });

  it("throws on unknown style preset", () => {
    expect(() => buildPrompt({ subject: "x", stylePreset: "vaporwave" })).toThrow(/unknown style/i);
  });

  it("omits overlay-text instruction when absent", () => {
    const { prompt } = buildPrompt({ subject: "cat", stylePreset: "minimal" });
    expect(prompt).not.toMatch(/text overlay/i);
  });
});
