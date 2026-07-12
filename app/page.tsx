"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const [prompt, setPrompt] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    if (user) {
      router.push(`/dashboard?prompt=${encodeURIComponent(prompt)}`);
    } else {
      router.push(`/login?next=${encodeURIComponent(`/dashboard?prompt=${encodeURIComponent(prompt)}`)}`);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-3xl w-full space-y-8">
          {/* Hero Section */}
          <div className="space-y-4 text-center">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight">
              Elevate Your Visual Storytelling with{" "}
              <span className="text-primary">AI-Powered Thumbnails</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Our cutting-edge AI thumbnail generator takes the guesswork out of
              design, allowing you to focus on creating great content while
              maintaining a polished online presence.
            </p>
          </div>

          {/* Prompt Input */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Describe your thumbnail idea..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                className="flex-1 px-4 py-2 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              <Button type="submit" disabled={!prompt.trim()}>
                Generate
              </Button>
            </div>
          </form>

          {/* CTA Button */}
          <div className="flex justify-center">
            <Link href="/dashboard">
              <Button size="lg" variant="outline">
                Go to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
