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
    expect(vi.mocked(put).mock.calls[0][0]).toBe("pixelai/u1/g1.png");
    expect(Buffer.isBuffer(vi.mocked(put).mock.calls[0][1])).toBe(true);
    expect(vi.mocked(put).mock.calls[0][2]).toMatchObject({
      access: "public", contentType: "image/png", addRandomSuffix: true,
    });
  });

  it("maps image/webp to .webp extension", async () => {
    vi.mocked(put).mockClear();
    const { url } = await saveGeneratedImage({
      uid: "u1", generationId: "g2", bytes: new Uint8Array([2]), contentType: "image/webp",
    });
    expect(url).toContain("pixelai/u1/g2");
    expect(vi.mocked(put).mock.calls[0][0]).toBe("pixelai/u1/g2.webp");
    expect(Buffer.isBuffer(vi.mocked(put).mock.calls[0][1])).toBe(true);
    expect(vi.mocked(put).mock.calls[0][2]).toMatchObject({
      access: "public", contentType: "image/webp", addRandomSuffix: true,
    });
  });

  it("maps image/jpeg to .jpg extension", async () => {
    vi.mocked(put).mockClear();
    const { url } = await saveGeneratedImage({
      uid: "u1", generationId: "g3", bytes: new Uint8Array([3]), contentType: "image/jpeg",
    });
    expect(url).toContain("pixelai/u1/g3");
    expect(vi.mocked(put).mock.calls[0][0]).toBe("pixelai/u1/g3.jpg");
    expect(Buffer.isBuffer(vi.mocked(put).mock.calls[0][1])).toBe(true);
    expect(vi.mocked(put).mock.calls[0][2]).toMatchObject({
      access: "public", contentType: "image/jpeg", addRandomSuffix: true,
    });
  });

  it("deletes by url", async () => {
    await deleteGeneratedImage("https://blob.test/x");
    expect(del).toHaveBeenCalledWith("https://blob.test/x");
  });
});
