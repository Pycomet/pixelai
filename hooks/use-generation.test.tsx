import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/client", () => ({
  auth: { currentUser: { getIdToken: vi.fn(async () => "id-token") } },
}));

import { useGeneration } from "./use-generation";

const spec = { subject: "a red fox", stylePreset: "tech" };

describe("useGeneration", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("runs providers independently — one failure doesn't block the other", async () => {
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      const body = JSON.parse(String(init!.body));
      if (body.provider === "openai")
        return new Response(JSON.stringify({ error: { code: "provider_error", message: "boom" } }), { status: 502 });
      return new Response(
        JSON.stringify({ generationId: "g1", url: "https://blob.test/a.png", provider: body.provider, modelId: "m", timingMs: 1200 }),
        { status: 200 },
      );
    });

    const { result } = renderHook(() => useGeneration());
    await act(() => result.current.generate(spec, ["openai", "replicate"], "quality"));

    await waitFor(() => {
      expect(result.current.runs.replicate?.status).toBe("done");
      expect(result.current.runs.openai?.status).toBe("error");
    });
    expect(result.current.runs.replicate?.result?.url).toBe("https://blob.test/a.png");
    expect(result.current.isGenerating).toBe(false);
  });

  it("sends the bearer token", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ generationId: "g", url: "u", provider: "fal", modelId: "m", timingMs: 1 })),
    );
    const { result } = renderHook(() => useGeneration());
    await act(() => result.current.generate(spec, ["fal"], "performance"));
    const init = vi.mocked(fetch).mock.calls[0][1]!;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer id-token");
  });
});
