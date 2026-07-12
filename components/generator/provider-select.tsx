"use client";

import { PROVIDER_META, PROVIDER_ORDER } from "@/lib/ai/provider-meta";
import type { ProviderKey } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

export function ProviderSelect({
  value,
  onChange,
  configured,
}: {
  value: ProviderKey[];
  onChange: (value: ProviderKey[]) => void;
  configured: ProviderKey[] | null;
}) {
  const loading = configured === null;

  function toggle(provider: ProviderKey, checked: boolean) {
    onChange(checked ? [...value, provider] : value.filter((p) => p !== provider));
  }

  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Providers">
      {PROVIDER_ORDER.map((key) => {
        const entry = PROVIDER_META[key];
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
