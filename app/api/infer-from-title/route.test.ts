import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";

vi.mock("@/lib/auth/verify-request", () => ({ verifyRequest: vi.fn() }));
vi.mock("ai", () => ({
  generateObject: vi.fn(),
}));
vi.mock("@ai-sdk/openai", () => ({
  openai: vi.fn(() => ({ id: "gpt-4o-mini" })),
}));

import { verifyRequest } from "@/lib/auth/verify-request";
import { generateObject } from "ai";
import { POST } from "./route";

const makeReq = (body: unknown) =>
  new Request("http://test/api/infer-from-title", { method: "POST", body: JSON.stringify(body) });

describe("POST /api/infer-from-title", () => {
  beforeEach(() => {
    vi.mocked(verifyRequest).mockResolvedValue({ uid: "u1" });
    vi.stubEnv("FEATURE_YT_IMPORT", "1");
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 401 without valid auth", async () => {
    vi.mocked(verifyRequest).mockResolvedValue(null);
    const res = await POST(makeReq({ title: "Test Video Title" }));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe("unauthenticated");
  });

  it("returns 404 when feature flag is off", async () => {
    vi.stubEnv("FEATURE_YT_IMPORT", "");
    const res = await POST(makeReq({ title: "Test Video Title" }));
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
    expect(json.error.message).toBe("Not found.");
  });

  it("returns 400 for title that is too short", async () => {
    const res = await POST(makeReq({ title: "ab" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 400 for title that is too long", async () => {
    const longTitle = "a".repeat(201);
    const res = await POST(makeReq({ title: longTitle }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 400 for missing title", async () => {
    const res = await POST(makeReq({}));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 400 for invalid input even when OPENAI_API_KEY is not set", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(makeReq({ title: "ab" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 502 when OPENAI_API_KEY is not set and input is valid", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    const res = await POST(makeReq({ title: "Test Video Title" }));
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.error.code).toBe("provider_error");
    expect(json.error.message).toContain("not configured");
  });

  it("returns 200 with inferred spec for valid title", async () => {
    vi.mocked(generateObject).mockResolvedValueOnce({
      object: {
        subject: "person with shocked expression",
        stylePreset: "MrBeast/high-energy",
        emotionPreset: "shocked",
        overlayText: "UNBELIEVABLE",
      },
    } as unknown as Awaited<ReturnType<typeof generateObject>>);

    const res = await POST(makeReq({ title: "I Survived 100 Days in the Wild" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.subject).toBe("person with shocked expression");
    expect(json.stylePreset).toBe("MrBeast/high-energy");
    expect(json.emotionPreset).toBe("shocked");
    expect(json.overlayText).toBe("UNBELIEVABLE");
  });

  it("returns 200 without emotionPreset when not provided by model", async () => {
    vi.mocked(generateObject).mockResolvedValueOnce({
      object: {
        subject: "person with surprised expression",
        stylePreset: "tutorial/clean",
      },
    } as unknown as Awaited<ReturnType<typeof generateObject>>);

    const res = await POST(makeReq({ title: "How to Build a Website" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.subject).toBe("person with surprised expression");
    expect(json.stylePreset).toBe("tutorial/clean");
    expect(json.emotionPreset).toBeUndefined();
  });

  it("returns 200 without overlayText when not provided by model", async () => {
    vi.mocked(generateObject).mockResolvedValueOnce({
      object: {
        subject: "coding interface",
        stylePreset: "tech-explainer",
      },
    } as unknown as Awaited<ReturnType<typeof generateObject>>);

    const res = await POST(makeReq({ title: "Advanced TypeScript" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.subject).toBe("coding interface");
    expect(json.stylePreset).toBe("tech-explainer");
    expect(json.overlayText).toBeUndefined();
  });

  it("returns 502 when generateObject throws", async () => {
    vi.mocked(generateObject).mockRejectedValueOnce(new Error("API error"));

    const res = await POST(makeReq({ title: "Test Video Title" }));
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.error.code).toBe("provider_error");
  });
});
