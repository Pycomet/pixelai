import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/verify-request", () => ({ verifyRequest: vi.fn() }));

import { verifyRequest } from "@/lib/auth/verify-request";
import { POST } from "./route";

const makeReq = (body: unknown) =>
  new Request("http://test/api/youtube-metadata", { method: "POST", body: JSON.stringify(body) });

describe("POST /api/youtube-metadata", () => {
  beforeEach(() => {
    vi.mocked(verifyRequest).mockResolvedValue({ uid: "u1" });
    vi.stubEnv("FEATURE_YT_IMPORT", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 401 without valid auth", async () => {
    vi.mocked(verifyRequest).mockResolvedValue(null);
    const res = await POST(makeReq({ url: "https://youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error.code).toBe("unauthenticated");
  });

  it("returns 404 when feature flag is off", async () => {
    vi.stubEnv("FEATURE_YT_IMPORT", "");
    const res = await POST(makeReq({ url: "https://youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
    expect(json.error.message).toBe("Not found.");
  });

  it("returns 400 for invalid URL", async () => {
    const res = await POST(makeReq({ url: "not-a-youtube-url" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 400 for URL that is too long", async () => {
    const longUrl = "https://youtube.com/watch?v=" + "a".repeat(501);
    const res = await POST(makeReq({ url: longUrl }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 400 for missing URL", async () => {
    const res = await POST(makeReq({}));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("returns 200 with metadata for valid YouTube URL", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("oembed")) {
          return new Response(
            JSON.stringify({
              title: "Test Video",
              author_name: "Test Channel",
              thumbnail_url: "https://i.ytimg.com/vi/abc123def45/hqdefault.jpg",
            }),
            { status: 200 }
          );
        }
        return new Response("Not found", { status: 404 });
      })
    );

    const res = await POST(makeReq({ url: "https://youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toBe("Test Video");
    expect(json.author).toBe("Test Channel");
    expect(json.thumbnailUrl).toMatch(/i\.ytimg\.com/);
  });

  it("returns 400 when oEmbed returns 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Not found", { status: 404 }))
    );

    const res = await POST(makeReq({ url: "https://youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
    expect(json.error.message).toBe("Video not found.");
  });

  it("returns 502 when fetch throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network error");
      })
    );

    const res = await POST(makeReq({ url: "https://youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(502);
    const json = await res.json();
    expect(json.error.code).toBe("provider_error");
  });

  it("accepts youtu.be shortlink format", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("oembed")) {
          return new Response(
            JSON.stringify({
              title: "Short Link Test",
              author_name: "Test Channel",
              thumbnail_url: "https://i.ytimg.com/vi/abc123def45/hqdefault.jpg",
            }),
            { status: 200 }
          );
        }
        return new Response("Not found", { status: 404 });
      })
    );

    const res = await POST(makeReq({ url: "https://youtu.be/abc123def45" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toBe("Short Link Test");
  });

  it("rejects evilyoutube.com subdomain bypass", async () => {
    const res = await POST(makeReq({ url: "https://evilyoutube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
    expect(json.error.message).toBe("Invalid YouTube URL.");
  });

  it("rejects redirect bypass attempts", async () => {
    const res = await POST(makeReq({ url: "https://evil.com/redirect?u=youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("rejects youtube.com.evil.com superdomain bypass", async () => {
    const res = await POST(makeReq({ url: "https://youtube.com.evil.com/watch?v=abc123def45" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
  });

  it("accepts m.youtube.com mobile format", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("oembed")) {
          return new Response(
            JSON.stringify({
              title: "Mobile Test",
              author_name: "Test Channel",
              thumbnail_url: "https://i.ytimg.com/vi/abc123def45/hqdefault.jpg",
            }),
            { status: 200 }
          );
        }
        return new Response("Not found", { status: 404 });
      })
    );

    const res = await POST(makeReq({ url: "https://m.youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.title).toBe("Mobile Test");
  });

  it("returns 400 when oEmbed returns 500", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Server error", { status: 500 }))
    );

    const res = await POST(makeReq({ url: "https://youtube.com/watch?v=abc123def45" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.code).toBe("invalid_input");
    expect(json.error.message).toBe("Video not found.");
  });
});
