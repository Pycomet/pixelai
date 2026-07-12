import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRequest } from "@/lib/auth/verify-request";

const TIMEOUT_MS = 10_000;

const bodySchema = z.object({
  url: z.string().min(1).max(500),
});

// Regex patterns that match common forms of a YouTube URL
const YT_URL_PATTERNS = [
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?(?:.*&)?v=([A-Za-z0-9_-]{11})/,
  /(?:https?:\/\/)?(?:www\.)?youtu\.be\/([A-Za-z0-9_-]{11})/,
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
  /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
  /(?:https?:\/\/)?(?:m\.)?youtube\.com\/watch\?(?:.*&)?v=([A-Za-z0-9_-]{11})/,
];

function extractVideoId(url: string): string | null {
  const trimmed = url.trim();
  for (const pattern of YT_URL_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function getThumbnailUrl(videoId: string, quality: "maxresdefault" | "hqdefault" = "maxresdefault"): string {
  return `https://i.ytimg.com/vi/${videoId}/${quality}.jpg`;
}

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(req: Request) {
  const authed = await verifyRequest(req);
  if (!authed) return err("unauthenticated", "Sign in to fetch YouTube metadata.", 401);

  if (process.env.FEATURE_YT_IMPORT !== "1") {
    return err("invalid_input", "Not found.", 404);
  }

  let parsed;
  try {
    parsed = bodySchema.safeParse(await req.json());
  } catch {
    return err("invalid_input", "Request body must be JSON.", 400);
  }
  if (!parsed.success) return err("invalid_input", parsed.error.issues[0]?.message ?? "Invalid URL.", 400);

  const { url } = parsed.data;

  try {
    const videoId = extractVideoId(url);
    if (!videoId) {
      return err("invalid_input", "Invalid YouTube URL.", 400);
    }

    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oEmbedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;

    let response: Response;
    try {
      response = await fetch(oEmbedUrl, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (/timeout/i.test(message) || /abort/i.test(message)) {
        return err("provider_error", "YouTube took too long to respond.", 502);
      }
      return err("provider_error", "Could not reach YouTube.", 502);
    }

    if (response.status === 404) {
      return err("invalid_input", "Video not found.", 400);
    }

    if (!response.ok) {
      return err("provider_error", `YouTube returned HTTP ${response.status}.`, 502);
    }

    let payload: {
      title: string;
      author_name?: string;
      thumbnail_url?: string;
    };

    try {
      payload = await response.json();
    } catch {
      return err("provider_error", "Could not parse YouTube response.", 502);
    }

    if (!payload.title) {
      return err("provider_error", "YouTube returned metadata without a title.", 502);
    }

    const thumbnailUrl = getThumbnailUrl(videoId, "maxresdefault");

    return NextResponse.json({
      title: payload.title,
      author: payload.author_name ?? "",
      thumbnailUrl,
    });
  } catch (e) {
    console.error("[youtube-metadata] Error:", e);
    return err("provider_error", "Failed to fetch YouTube metadata.", 502);
  }
}
