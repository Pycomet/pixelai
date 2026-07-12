"use client";
import { useCallback, useRef, useState } from "react";
import type { GenerationResult, GenerationSpec, ModelMode, ProviderKey } from "@/lib/ai/types";
import { auth } from "@/lib/firebase/client";

export type ProviderRunState = {
  status: "idle" | "loading" | "done" | "error";
  result?: GenerationResult;
  error?: { code: string; message: string };
  startedAt?: number;
};

export function useGeneration() {
  const [runs, setRuns] = useState<Partial<Record<ProviderKey, ProviderRunState>>>({});
  const lastArgs = useRef<{ spec: GenerationSpec; mode: ModelMode } | null>(null);

  const runOne = useCallback(async (provider: ProviderKey, spec: GenerationSpec, mode: ModelMode) => {
    setRuns((r) => ({ ...r, [provider]: { status: "loading", startedAt: Date.now() } }));
    try {
      const token = await auth.currentUser?.getIdToken();
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ provider, spec, mode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRuns((r) => ({ ...r, [provider]: { status: "error", error: json.error ?? { code: "provider_error", message: "Failed" } } }));
      } else {
        setRuns((r) => ({ ...r, [provider]: { status: "done", result: json } }));
      }
    } catch {
      setRuns((r) => ({ ...r, [provider]: { status: "error", error: { code: "provider_error", message: "Network error" } } }));
    }
  }, []);

  const generate = useCallback(
    async (spec: GenerationSpec, providers: ProviderKey[], mode: ModelMode) => {
      lastArgs.current = { spec, mode };
      setRuns(Object.fromEntries(providers.map((p) => [p, { status: "loading", startedAt: Date.now() }])));
      await Promise.allSettled(providers.map((p) => runOne(p, spec, mode)));
    },
    [runOne],
  );

  const retry = useCallback(
    async (provider: ProviderKey) => {
      if (lastArgs.current) await runOne(provider, lastArgs.current.spec, lastArgs.current.mode);
    },
    [runOne],
  );

  const isGenerating = Object.values(runs).some((r) => r?.status === "loading");
  const reset = useCallback(() => setRuns({}), []);

  return { runs, isGenerating, generate, retry, reset };
}
