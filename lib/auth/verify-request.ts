import { adminAuth } from "@/lib/firebase/admin";

export async function verifyRequest(req: Request): Promise<{ uid: string } | null> {
  if (
    process.env.AUTH_DEV_BYPASS === "1" &&
    process.env.NODE_ENV !== "production" &&
    process.env.VERCEL_ENV !== "production"
  ) {
    return { uid: "dev-user" };
  }
  const header = req.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) return null;
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid };
  } catch {
    return null;
  }
}
