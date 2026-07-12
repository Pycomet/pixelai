import { describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string) => ({ url: `https://blob.test/${pathname}` })),
  del: vi.fn(async () => undefined),
}));

import { del, put } from "@vercel/blob";
import { deleteGeneratedImage, saveGeneratedImage } from "./blob";

describe("blob storage", () => {
  it("uploads under the user's folder with public access", async () => {
    const { url } = await saveGeneratedImage({
      uid: "u1", generationId: "g1", bytes: new Uint8Array([1]), contentType: "image/png",
    });
    expect(url).toContain("pixelai/u1/g1");
    expect(vi.mocked(put).mock.calls[0][2]).toMatchObject({
      access: "public", contentType: "image/png", addRandomSuffix: true,
    });
  });

  it("deletes by url", async () => {
    await deleteGeneratedImage("https://blob.test/x");
    expect(del).toHaveBeenCalledWith("https://blob.test/x");
  });
});
