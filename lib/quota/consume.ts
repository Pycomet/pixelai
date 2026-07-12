import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { planCap } from "./plans";

function nextUtcMidnight(now: Date): Date {
  const d = new Date(now);
  d.setUTCHours(24, 0, 0, 0);
  return d;
}

export async function consumeQuota(
  uid: string,
  count: number,
): Promise<{ ok: true; remaining: number } | { ok: false; resetAt: Date }> {
  const ref = adminDb().doc(`users/${uid}`);
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const now = new Date();
    const data = snap.exists ? snap.data()! : {};
    const resetAtRaw = data.quotaResetAt as Timestamp | Date | null | undefined;
    const resetAt = resetAtRaw instanceof Timestamp ? resetAtRaw.toDate() : resetAtRaw ?? null;

    let used = Math.max(0, (data.quotaUsedToday as number) ?? 0);
    // Only wipe usage when a known reset time has passed; a null/missing
    // quotaResetAt just gets a schedule assigned without resetting usage.
    let nextReset = resetAt ?? nextUtcMidnight(now);
    if (resetAt && resetAt <= now) {
      used = 0;
      nextReset = nextUtcMidnight(now);
    }

    const cap = planCap(data.plan as string | undefined);
    if (used + count > cap) return { ok: false as const, resetAt: nextReset };

    tx.set(ref, { plan: data.plan ?? "free", quotaUsedToday: used + count, quotaResetAt: nextReset }, { merge: true });
    return { ok: true as const, remaining: cap - used - count };
  });
}
