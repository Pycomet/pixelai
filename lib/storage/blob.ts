import { del, put } from "@vercel/blob";

export async function saveGeneratedImage(args: {
  uid: string; generationId: string; bytes: Uint8Array; contentType: string;
}): Promise<{ url: string }> {
  const ext = args.contentType === "image/webp" ? "webp" : args.contentType === "image/jpeg" ? "jpg" : "png";
  const blob = await put(`pixelai/${args.uid}/${args.generationId}.${ext}`, Buffer.from(args.bytes), {
    access: "public",
    contentType: args.contentType,
    addRandomSuffix: true,
  });
  return { url: blob.url };
}

export async function deleteGeneratedImage(url: string): Promise<void> {
  await del(url);
}
