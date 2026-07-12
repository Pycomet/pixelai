import { NextResponse } from "next/server";
import { verifyRequest } from "@/lib/auth/verify-request";
import { adminDb } from "@/lib/firebase/admin";
import { deleteGeneratedImage } from "@/lib/storage/blob";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authed = await verifyRequest(_req);
  if (!authed) return NextResponse.json({ error: { code: "unauthenticated", message: "Sign in." } }, { status: 401 });

  try {
    const { id } = await params;
    const ref = adminDb().collection("generations").doc(id);
    const snap = await ref.get();
    if (!snap.exists || snap.get("uid") !== authed.uid)
      return NextResponse.json({ error: { code: "invalid_input", message: "Not found." } }, { status: 404 });

    const blobUrl = snap.get("blobUrl") as string | undefined;
    if (blobUrl) await deleteGeneratedImage(blobUrl);
    await ref.delete();
    return NextResponse.json({ ok: true });
  } catch (e) {
    const requestId = Math.random().toString(36).slice(2, 9);
    console.error(`[delete:${requestId}]`, e);
    return NextResponse.json(
      { error: { code: "provider_error", message: "Delete failed. Please try again." } },
      { status: 502 }
    );
  }
}
