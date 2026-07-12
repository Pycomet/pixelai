import type { ApiErrorCode } from "@/lib/ai/types";

export function classifyError(err: unknown): { code: ApiErrorCode; message: string; status: number } {
  const msg = err instanceof Error ? err.message : String(err);
  const name = err instanceof Error ? err.name : "";
  if (name === "TimeoutError" || name === "AbortError" || /timed? ?out/i.test(msg))
    return { code: "timeout", message: "The provider took too long. Try again or pick a faster model.", status: 504 };
  if (/safety|content.polic|moderation|nsfw/i.test(msg))
    return { code: "content_policy", message: "The prompt was rejected by the provider's content policy.", status: 422 };
  if (/rate.?limit|429/i.test(msg))
    return { code: "provider_error", message: "The provider is rate-limiting requests. Try again shortly.", status: 502 };
  return { code: "provider_error", message: "Image generation failed. Please try again.", status: 502 };
}
