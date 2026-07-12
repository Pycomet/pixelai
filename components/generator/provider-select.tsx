"use client";

import { useEffect, useState } from "react";
import { PROVIDERS, PROVIDER_ORDER } from "@/lib/ai/registry";
import type { ProviderKey } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

export function ProviderSelect({
  value,
  onChange,
}: {
  value: ProviderKey[];
  onChange: (value: ProviderKey[]) => void;
}) {
  const [configured, setConfigured] = useState<ProviderKey[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/providers")
      .then((res) => res.json() as Promise<{ providers: ProviderKey[] }>)
      .then((data) => {
        if (!cancelled) setConfigured(data.providers);
      })
      .catch(() => {
        if (!cancelled) setConfigured([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loading = configured === null;

  function toggle(provider: ProviderKey, checked: boolean) {
    onChange(checked ? [...value, provider] : value.filter((p) => p !== provider));
  }

  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Providers">
      {PROVIDER_ORDER.map((key) => {
        const entry = PROVIDERS[key];
        const isConfigured = !loading && configured.includes(key);
        const disabled = loading || !isConfigured;

        return (
          <label
            key={key}
            title={!loading && !isConfigured ? "No API key configured for this provider" : undefined}
            className={cn(
              "flex items-center gap-2 text-sm",
              disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
            )}
          >
            <input
              type="checkbox"
              className="size-4 rounded border border-input accent-primary"
              checked={value.includes(key)}
              disabled={disabled}
              onChange={(e) => toggle(key, e.target.checked)}
            />
            <span>{entry.displayName}</span>
            {!loading && !isConfigured && (
              <span className="text-xs text-muted-foreground">(no API key)</span>
            )}
          </label>
        );
      })}
    </div>
  );
}
