"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { auth } from "@/lib/firebase/client";
import { toast } from "sonner";
import type { GenerationSpec } from "@/lib/ai/types";

export interface YouTubeImportResult {
  title: string;
  spec: Partial<GenerationSpec> | null;
}

export function YouTubeImport({
  onImport,
}: {
  onImport: (result: YouTubeImportResult) => void;
}) {
  const [url, setUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleImport = async () => {
    if (!url.trim()) {
      toast.error("Please enter a YouTube URL");
      return;
    }

    setIsLoading(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        toast.error("Not authenticated");
        setIsLoading(false);
        return;
      }

      // Step 1: Fetch YouTube metadata
      const metadataRes = await fetch("/api/youtube-metadata", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      if (!metadataRes.ok) {
        const error = await metadataRes.json();
        toast.error(error.error?.message || "Failed to fetch YouTube metadata");
        setIsLoading(false);
        return;
      }

      const { title } = await metadataRes.json();

      // Step 2: Infer from title (optional)
      let spec: Partial<GenerationSpec> | null = null;
      try {
        const inferRes = await fetch("/api/infer-from-title", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ title }),
        });

        if (inferRes.ok) {
          const inferred = await inferRes.json();
          spec = {
            subject: inferred.subject,
            stylePreset: inferred.stylePreset,
            emotionPreset: inferred.emotionPreset,
            overlayText: inferred.overlayText,
          };
        } else if (inferRes.status !== 404) {
          // 404 means feature flag off, silently skip
          // Other errors should still show a warning
          toast.warning("Could not infer from title, but fetched metadata");
        }
      } catch {
        toast.warning("Could not infer from title, but fetched metadata");
      }

      // Call the callback with both title and spec
      onImport({ title, spec });
      setUrl("");
      toast.success("Video imported successfully");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unknown error";
      toast.error(`Import failed: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4 bg-muted/30">
      <div>
        <Label htmlFor="youtube-url" className="text-sm font-medium">
          Import from YouTube
        </Label>
        <p className="text-xs text-muted-foreground mt-1">
          Paste a YouTube URL to fetch the title and auto-fill form fields
        </p>
      </div>

      <div className="flex gap-2">
        <Input
          id="youtube-url"
          type="text"
          placeholder="https://youtube.com/watch?v=..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={isLoading}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleImport();
            }
          }}
        />
        <Button
          onClick={handleImport}
          disabled={isLoading || !url.trim()}
          size="sm"
        >
          {isLoading ? "Importing..." : "Import"}
        </Button>
      </div>
    </div>
  );
}
