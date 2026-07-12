"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ProviderRunState } from "@/hooks/use-generation";
import { PROVIDER_META } from "@/lib/ai/provider-meta";
import type { ProviderKey } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

export function ResultCard({
  provider,
  run,
  onRetry,
}: {
  provider: ProviderKey;
  run: ProviderRunState;
  onRetry: () => void;
}) {
  const displayName = PROVIDER_META[provider].displayName;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (run.status !== "loading" || !run.startedAt) return;
    const startedAt = run.startedAt;
    const tick = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [run.status, run.startedAt]);

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-card p-3 text-card-foreground ring-1 ring-foreground/10">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{displayName}</span>
        {run.status === "done" && run.result && (
          <Badge variant="secondary">{run.result.timingMs}ms</Badge>
        )}
      </div>

      {run.status === "idle" && (
        <div className="flex aspect-video items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
          Waiting to generate
        </div>
      )}

      {run.status === "loading" && (
        <div className="flex flex-col gap-2">
          <Skeleton className="aspect-video w-full" />
          <span className="text-xs text-muted-foreground">Generating… {elapsed}s</span>
        </div>
      )}

      {run.status === "done" && run.result && (
        <div className="flex flex-col gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={run.result.url}
            alt={`${displayName} generated thumbnail`}
            className="aspect-video w-full rounded-lg object-cover"
          />
          <a
            href={run.result.url}
            download
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-fit")}
          >
            Download
          </a>
        </div>
      )}

      {run.status === "error" && (
        <div className="flex flex-col gap-2">
          <div className="flex aspect-video items-center justify-center rounded-lg bg-destructive/10 p-3 text-center text-xs text-destructive">
            {run.error?.message ?? "Generation failed."}
          </div>
          <Button size="sm" variant="outline" onClick={onRetry} className="w-fit">
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}
