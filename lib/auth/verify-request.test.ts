import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/admin", () => ({
  adminAuth: vi.fn(),
}));

import { adminAuth } from "@/lib/firebase/admin";
import { verifyRequest } from "./verify-request";

const makeReq = (headers?: Record<string, string>) => new Request("http://test/api/generate", { headers });

describe("verifyRequest", () => {
  let verifyIdToken: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    verifyIdToken = vi.fn();
    vi.mocked(adminAuth).mockReturnValue({ verifyIdToken } as unknown as ReturnType<typeof adminAuth>);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("grants dev bypass when AUTH_DEV_BYPASS=1 and not production", async () => {
    vi.stubEnv("AUTH_DEV_BYPASS", "1");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", undefined as unknown as string);

    const result = await verifyRequest(makeReq());

    expect(result).toEqual({ uid: "dev-user" });
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("denies dev bypass when NODE_ENV=production even with AUTH_DEV_BYPASS=1", async () => {
    vi.stubEnv("AUTH_DEV_BYPASS", "1");
    vi.stubEnv("NODE_ENV", "production");

    const result = await verifyRequest(makeReq());

    expect(result).toBeNull();
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("denies dev bypass when VERCEL_ENV=production even with AUTH_DEV_BYPASS=1", async () => {
    vi.stubEnv("AUTH_DEV_BYPASS", "1");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "production");

    const result = await verifyRequest(makeReq());

    expect(result).toBeNull();
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("falls through to header path when AUTH_DEV_BYPASS is unset", async () => {
    vi.stubEnv("AUTH_DEV_BYPASS", undefined as unknown as string);
    vi.stubEnv("NODE_ENV", "test");

    const result = await verifyRequest(makeReq());

    expect(result).toBeNull();
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("returns null when there is no Authorization header", async () => {
    const result = await verifyRequest(makeReq());

    expect(result).toBeNull();
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("returns null for a malformed Authorization header", async () => {
    const result = await verifyRequest(makeReq({ authorization: "Token abc" }));

    expect(result).toBeNull();
    expect(verifyIdToken).not.toHaveBeenCalled();
  });

  it("returns the uid for a valid Bearer token", async () => {
    verifyIdToken.mockResolvedValue({ uid: "u9" });

    const result = await verifyRequest(makeReq({ authorization: "Bearer tok" }));

    expect(result).toEqual({ uid: "u9" });
    expect(verifyIdToken).toHaveBeenCalledWith("tok");
  });

  it("returns null when verifyIdToken rejects", async () => {
    verifyIdToken.mockRejectedValue(new Error("invalid token"));

    const result = await verifyRequest(makeReq({ authorization: "Bearer bad" }));

    expect(result).toBeNull();
  });
});
