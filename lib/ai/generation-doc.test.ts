import { describe, expect, it } from "vitest";
import { buildGenerationDoc } from "./generation-doc";

describe("buildGenerationDoc", () => {
  it("builds the exact shape persisted to the generations collection", () => {
    const doc = buildGenerationDoc({
      uid: "u1",
      prompt: "a red fox, tech style",
      spec: { subject: "a red fox", stylePreset: "tech" },
      provider: "replicate",
      modelId: "some-model",
      dimensions: { aspectRatio: "16:9" },
      blobUrl: "https://blob.test/img.png",
      timingMs: 1234,
    });

    expect(doc.uid).toBe("u1");
    expect(doc.prompt).toBe("a red fox, tech style");
    expect(doc.spec).toEqual({ subject: "a red fox", stylePreset: "tech" });
    expect(doc.provider).toBe("replicate");
    expect(doc.modelId).toBe("some-model");
    expect(doc.dimensions).toEqual({ aspectRatio: "16:9" });
    expect(doc.blobUrl).toBe("https://blob.test/img.png");
    expect(doc.timingMs).toBe(1234);
    expect(doc.status).toBe("succeeded");
    expect(doc.createdAt).toBeInstanceOf(Date);
  });

  it("preserves the full GenerationSpec, including optional fields", () => {
    const doc = buildGenerationDoc({
      uid: "u1",
      prompt: "p",
      spec: {
        title: "My title",
        subject: "a red fox",
        stylePreset: "tech",
        emotionPreset: "calm",
        overlayText: "Hello",
      },
      provider: "openai",
      modelId: "m",
      dimensions: { size: "1792x1024" },
      blobUrl: "https://blob.test/img2.png",
      timingMs: 42,
    });

    expect(doc.spec).toEqual({
      title: "My title",
      subject: "a red fox",
      stylePreset: "tech",
      emotionPreset: "calm",
      overlayText: "Hello",
    });
  });
});
