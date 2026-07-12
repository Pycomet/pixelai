import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/verify-request", () => ({ verifyRequest: vi.fn() }));
vi.mock("@/lib/quota/consume", () => ({ consumeQuota: vi.fn() }));
vi.mock("@/lib/storage/blob", () => ({ saveGeneratedImage: vi.fn(async () => ({ url: "https://blob.test/img.png" })) }));
vi.mock("@/lib/firebase/admin", () => ({
  adminDb: vi.fn(() => ({ collection: () => ({ doc: () => ({ id: "gen123", set: vi.fn(async () => undefined) }) }) })),
}));
vi.mock("ai", () => ({
  generateImage: vi.fn(async () => ({
    image: { uint8Array: new Uint8Array([1]), mediaType: "image/png" },
  })),
}));

import { generateImage } from "ai";
import { verifyRequest } from "@/lib/auth/verify-request";
import { consumeQuota } from "@/lib/quota/consume";
import { PROVIDERS } from "@/lib/ai/registry";
import { POST } from "./route";

const validBody = {
  provider: "replicate",
  spec: { subject: "a red fox", stylePreset: "tech" },
};
const makeReq = (body: unknown) =>
  new Request("http://test/api/generate", { method: "POST", body: JSON.stringify(body) });

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.mocked(verifyRequest).mockResolvedValue({ uid: "u1" });
    vi.mocked(consumeQuota).mockResolvedValue({ ok: true, remaining: 9 });
    process.env.REPLICATE_API_TOKEN = "r8-test";
  });

  it("returns 401 without valid auth", async () => {
    vi.mocked(verifyRequest).mockResolvedValue(null);
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe("unauthenticated");
  });

  it("returns 400 on invalid body", async () => {
    const res = await POST(makeReq({ provider: "nope", spec: {} }));
    expect(res.status).toBe(400);
  });

  it("returns 429 when quota is exhausted", async () => {
    vi.mocked(consumeQuota).mockResolvedValue({ ok: false, resetAt: new Date() });
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe("quota_exceeded");
  });

  it("generates, persists, and returns the blob url", async () => {
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.url).toBe("https://blob.test/img.png");
    expect(json.provider).toBe("replicate");
    expect(vi.mocked(generateImage).mock.calls[0][0]).toMatchObject({ aspectRatio: "16:9" });
  });

  it("maps generation failures through classifyError", async () => {
    vi.mocked(generateImage).mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(504);
  });

  it("returns 502 with a generic provider_error when consumeQuota throws", async () => {
    vi.mocked(consumeQuota).mockRejectedValue(new Error("firestore transaction contention on users/u1"));
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.error.code).toBe("provider_error");
    expect(json.error.message).not.toContain("firestore");
    expect(json.error.message).not.toContain("contention");
  });

  it("mode=performance selects the provider's performance default model", async () => {
    const spy = vi.spyOn(PROVIDERS.replicate, "createModel");
    const res = await POST(makeReq({ ...validBody, mode: "performance" }));
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledWith(PROVIDERS.replicate.defaultModel.performance);
    spy.mockRestore();
  });

  it("defaults to the quality model when mode is omitted", async () => {
    const spy = vi.spyOn(PROVIDERS.replicate, "createModel");
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledWith(PROVIDERS.replicate.defaultModel.quality);
    spy.mockRestore();
  });
});
