import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/client", () => ({
  auth: { currentUser: { getIdToken: vi.fn(async () => "id-token") } },
}));

import { useGeneration } from "./use-generation";

const spec = { subject: "a red fox", stylePreset: "tech" };

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useGeneration", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("runs providers independently — one failure doesn't block the other", async () => {
    const openaiDeferred = createDeferred<Response>();
    vi.mocked(fetch).mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init!.body));
      if (body.provider === "openai") return openaiDeferred.promise;
      return new Response(
        JSON.stringify({ generationId: "g1", url: "https://blob.test/a.png", provider: body.provider, modelId: "m", timingMs: 1200 }),
        { status: 200 },
      );
    });

    const { result } = renderHook(() => useGeneration());

    let p: Promise<void>;
    act(() => {
      p = result.current.generate(spec, ["openai", "replicate"], "quality");
    });

    // replicate resolves immediately while openai is still pending
    await waitFor(() => {
      expect(result.current.runs.replicate?.status).toBe("done");
    });
    expect(result.current.runs.openai?.status).toBe("loading");

    // now let openai settle (as a failure)
    openaiDeferred.resolve(new Response(JSON.stringify({ error: { code: "provider_error", message: "boom" } }), { status: 502 }));
    await act(() => p);

    expect(result.current.runs.openai?.status).toBe("error");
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

  it("drops stale settles from a batch superseded by a newer generate() call", async () => {
    const openaiDeferred = createDeferred<Response>();
    vi.mocked(fetch).mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init!.body));
      if (body.provider === "openai") return openaiDeferred.promise;
      return new Response(
        JSON.stringify({ generationId: "g2", url: "https://blob.test/b.png", provider: body.provider, modelId: "m", timingMs: 5 }),
        { status: 200 },
      );
    });

    const { result } = renderHook(() => useGeneration());

    // Batch A: openai, stuck in flight.
    let pA: Promise<void>;
    act(() => {
      pA = result.current.generate(spec, ["openai"], "quality");
    });
    await waitFor(() => {
      expect(result.current.runs.openai?.status).toBe("loading");
    });

    // Batch B supersedes A before A's fetch settles, using a different provider.
    let pB: Promise<void>;
    await act(async () => {
      pB = result.current.generate(spec, ["replicate"], "quality");
      await pB;
    });

    await waitFor(() => {
      expect(result.current.runs.replicate?.status).toBe("done");
    });
    // Batch B's generate() reset runs, so openai (batch A) shouldn't be present.
    expect(result.current.runs.openai).toBeUndefined();

    // Now let batch A's late settle land — it must not resurrect stale state.
    openaiDeferred.resolve(
      new Response(
        JSON.stringify({ generationId: "g1", url: "https://blob.test/a.png", provider: "openai", modelId: "m", timingMs: 1200 }),
        { status: 200 },
      ),
    );
    await act(() => pA);

    expect(result.current.runs.openai).toBeUndefined();
    expect(result.current.runs.replicate?.status).toBe("done");
    expect(result.current.isGenerating).toBe(false);
  });
});
