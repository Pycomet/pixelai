"use client";
import { Button } from "@/components/ui/button";

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 p-16 text-center">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-muted-foreground">
        An unexpected error occurred{error.digest ? ` (ref ${error.digest})` : ""}. Your generations are safe in History.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
