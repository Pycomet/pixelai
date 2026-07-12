"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { EMOTION_PRESETS, STYLE_PRESETS } from "@/lib/ai/prompt-builder";
import type { GenerationSpec, ModelMode } from "@/lib/ai/types";

const NO_EMOTION = "none";

export function ThumbnailForm({
  defaultSubject = "",
  disabled,
  onSubmit,
  prefill,
}: {
  defaultSubject?: string;
  disabled?: boolean;
  onSubmit: (spec: GenerationSpec, mode: ModelMode) => void;
  prefill?: Partial<GenerationSpec>;
}) {
  const [subject, setSubject] = useState(defaultSubject);
  const [title, setTitle] = useState("");
  const [stylePreset, setStylePreset] = useState<string>(Object.keys(STYLE_PRESETS)[0] ?? "");
  const [emotionPreset, setEmotionPreset] = useState<string>(NO_EMOTION);
  const [overlayText, setOverlayText] = useState("");
  const [mode, setMode] = useState<ModelMode>("performance");

  useEffect(() => {
    if (!prefill) return;

    // Apply prefill values to form fields via requestAnimationFrame to defer updates
    // This allows React to batch all state updates into a single render cycle
    requestAnimationFrame(() => {
      if (prefill.subject) setSubject(prefill.subject);
      if (prefill.title) setTitle(prefill.title);
      if (prefill.stylePreset) setStylePreset(prefill.stylePreset);
      if (prefill.emotionPreset) setEmotionPreset(prefill.emotionPreset);
      if (prefill.overlayText) setOverlayText(prefill.overlayText);
    });
  }, [prefill]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject.trim() || !stylePreset) return;

    onSubmit(
      {
        subject: subject.trim(),
        stylePreset,
        title: title.trim() || undefined,
        emotionPreset: emotionPreset === NO_EMOTION ? undefined : emotionPreset,
        overlayText: overlayText.trim() || undefined,
      },
      mode,
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="thumbnail-subject">Subject</Label>
        <Textarea
          id="thumbnail-subject"
          required
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder="A streamer reacting in shock to a jumpscare"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="thumbnail-title">Video title (optional)</Label>
        <Input
          id="thumbnail-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="I Survived 100 Days..."
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="thumbnail-style">Style</Label>
        <Select value={stylePreset} onValueChange={(value) => setStylePreset(value ?? "")} required>
          <SelectTrigger id="thumbnail-style" className="w-full">
            <SelectValue placeholder="Choose a style" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(STYLE_PRESETS).map(([key, preset]) => (
              <SelectItem key={key} value={key}>
                {preset.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="thumbnail-emotion">Emotion (optional)</Label>
        <Select value={emotionPreset} onValueChange={(value) => setEmotionPreset(value ?? NO_EMOTION)}>
          <SelectTrigger id="thumbnail-emotion" className="w-full">
            <SelectValue placeholder="None" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_EMOTION}>None</SelectItem>
            {Object.entries(EMOTION_PRESETS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="thumbnail-overlay">Overlay text (optional)</Label>
        <Input
          id="thumbnail-overlay"
          value={overlayText}
          onChange={(event) => setOverlayText(event.target.value)}
          placeholder="EXTREME CHALLENGE"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Mode</Label>
        <Tabs value={mode} onValueChange={(value) => setMode(value as ModelMode)}>
          <TabsList className="w-full">
            <TabsTrigger value="performance" className="flex-1">
              Performance
            </TabsTrigger>
            <TabsTrigger value="quality" className="flex-1">
              Quality
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Button type="submit" disabled={disabled}>
        Generate
      </Button>
    </form>
  );
}
