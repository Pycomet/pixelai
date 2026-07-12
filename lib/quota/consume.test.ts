import { beforeEach, describe, expect, it } from "vitest";
import { adminDb } from "@/lib/firebase/admin";
import { consumeQuota } from "./consume";

// Requires FIRESTORE_EMULATOR_HOST — run via `pnpm test:quota`.
describe("consumeQuota", () => {
  beforeEach(async () => {
    await adminDb().doc("users/u1").set({ plan: "free", quotaUsedToday: 0, quotaResetAt: null });
  });

  it("increments usage and reports remaining", async () => {
    const r = await consumeQuota("u1", 3);
    expect(r).toEqual({ ok: true, remaining: 7 });
    const snap = await adminDb().doc("users/u1").get();
    expect(snap.get("quotaUsedToday")).toBe(3);
  });

  it("rejects when the cap would be exceeded", async () => {
    await adminDb().doc("users/u1").set({ plan: "free", quotaUsedToday: 9, quotaResetAt: null }, { merge: true });
    const r = await consumeQuota("u1", 2);
    expect(r.ok).toBe(false);
  });

  it("lazily resets when quotaResetAt has passed", async () => {
    await adminDb().doc("users/u1").set(
      { quotaUsedToday: 10, quotaResetAt: new Date(Date.now() - 60_000) }, { merge: true },
    );
    const r = await consumeQuota("u1", 1);
    expect(r).toEqual({ ok: true, remaining: 9 });
  });

  it("creates quota fields for a missing user doc", async () => {
    const r = await consumeQuota("brand-new-uid", 1);
    expect(r).toEqual({ ok: true, remaining: 9 });
  });

  it("clamps negative quotaUsedToday to 0", async () => {
    await adminDb().doc("users/u1").set({ plan: "free", quotaUsedToday: -1000000, quotaResetAt: null }, { merge: true });
    const r = await consumeQuota("u1", 1);
    expect(r).toEqual({ ok: true, remaining: 9 });
    const snap = await adminDb().doc("users/u1").get();
    expect(snap.get("quotaUsedToday")).toBe(1);
  });
});
