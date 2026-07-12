"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ProviderSelect } from "@/components/generator/provider-select";
import { ResultCard } from "@/components/generator/result-card";
import { ThumbnailForm } from "@/components/generator/thumbnail-form";
import { YouTubeImport, type YouTubeImportResult } from "@/components/generator/youtube-import";
import { useGeneration } from "@/hooks/use-generation";
import type { GenerationSpec, ModelMode, ProviderKey } from "@/lib/ai/types";

export function Generator() {
  const searchParams = useSearchParams();
  const prefillSubject = searchParams.get("prompt") ?? "";

  const [selectedProviders, setSelectedProviders] = useState<ProviderKey[]>([]);
  const [configuredProviders, setConfiguredProviders] = useState<ProviderKey[] | null>(null);
  const [featureYtImport, setFeatureYtImport] = useState(false);
  const [formPrefill, setFormPrefill] = useState<Partial<GenerationSpec> | undefined>();
  const hasSetDefault = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/providers")
      .then((res) => res.json() as Promise<{ providers: ProviderKey[]; featureYtImport?: boolean }>)
      .then((data) => {
        if (cancelled) return;
        setConfiguredProviders(data.providers);
        setFeatureYtImport(data.featureYtImport ?? false);
        if (hasSetDefault.current) return;
        hasSetDefault.current = true;
        setSelectedProviders(data.providers.slice(0, 2));
      })
      .catch(() => {
        if (cancelled) return;
        // No configured providers reachable; leave selection empty for the user to set manually.
        setConfiguredProviders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const { runs, isGenerating, generate, retry, reset } = useGeneration();

  const handleSubmit = useCallback(
    (spec: GenerationSpec, mode: ModelMode) => {
      if (isGenerating || selectedProviders.length === 0) return;
      void generate(spec, selectedProviders, mode);
    },
    [generate, isGenerating, selectedProviders],
  );

  const handleYouTubeImport = useCallback((result: YouTubeImportResult) => {
    setFormPrefill({
      title: result.title,
      subject: result.spec?.subject,
      stylePreset: result.spec?.stylePreset,
      emotionPreset: result.spec?.emotionPreset,
      overlayText: result.spec?.overlayText,
    });
  }, []);

  const hasResults = Object.keys(runs).length > 0;

  return (
    <>
      <div className="flex flex-col gap-6">
        {featureYtImport && <YouTubeImport onImport={handleYouTubeImport} />}
        <ThumbnailForm
          defaultSubject={prefillSubject}
          disabled={isGenerating}
          onSubmit={handleSubmit}
          prefill={formPrefill}
        />

        <div className="flex flex-col gap-2 border-t pt-4">
          <span className="text-sm font-medium">Providers</span>
          <ProviderSelect
            value={selectedProviders}
            onChange={setSelectedProviders}
            configured={configuredProviders}
          />
        </div>

        {hasResults && (
          <Button variant="outline" onClick={reset} disabled={isGenerating}>
            New generation
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {selectedProviders.length === 0 ? (
          <p className="text-sm text-muted-foreground">Select at least one provider to generate a thumbnail.</p>
        ) : (
          selectedProviders.map((provider) => (
            <ResultCard
              key={provider}
              provider={provider}
              run={runs[provider] ?? { status: "idle" }}
              onRetry={() => retry(provider)}
            />
          ))
        )}
      </div>
    </>
  );
}
