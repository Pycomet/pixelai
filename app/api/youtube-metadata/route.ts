import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRequest } from "@/lib/auth/verify-request";

const TIMEOUT_MS = 10_000;
const ALLOWED_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

const bodySchema = z.object({
  url: z.string().min(1).max(500),
});

function extractVideoId(url: string): string | null {
  const trimmed = url.trim();

  // Parse URL with hostname validation
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  // Validate hostname against allowlist
  const hostname = parsed.hostname || "";
  if (!ALLOWED_HOSTS.includes(hostname)) {
    return null;
  }

  let videoId: string | null = null;

  // Extract video ID based on hostname and path/search
  if (hostname === "youtu.be") {
    // youtu.be/<id>
    videoId = parsed.pathname.slice(1);
  } else {
    // youtube.com variants
    const pathname = parsed.pathname;

    if (pathname.startsWith("/watch")) {
      // /watch?v=<id>
      videoId = parsed.searchParams.get("v");
    } else if (pathname.startsWith("/shorts/")) {
      // /shorts/<id>
      videoId = pathname.slice(8); // Remove "/shorts/"
    } else if (pathname.startsWith("/embed/")) {
      // /embed/<id>
      videoId = pathname.slice(7); // Remove "/embed/"
    }
  }

  // Validate video ID format
  if (videoId && VIDEO_ID_PATTERN.test(videoId)) {
    return videoId;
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

    if (!response.ok) {
      return err("invalid_input", "Video not found.", 400);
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
