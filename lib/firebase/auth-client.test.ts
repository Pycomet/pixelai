import { describe, expect, it } from "vitest";
import { buildUserDocPayload } from "./auth-client";

describe("buildUserDocPayload", () => {
  it("initializes plan and quota fields for new users", () => {
    const p = buildUserDocPayload(
      { uid: "u1", displayName: "Al", email: "a@b.c", photoURL: null } as never,
      undefined,
    );
    expect(p.plan).toBe("free");
    expect(p.quotaUsedToday).toBe(0);
    expect(p.displayName).toBe("Al");
  });

  it("does not overwrite plan or quota for existing users", () => {
    const p = buildUserDocPayload(
      { uid: "u1", displayName: "Al", email: "a@b.c", photoURL: null } as never,
      { plan: "pro", quotaUsedToday: 7 },
    );
    expect(p.plan).toBeUndefined();
    expect(p.quotaUsedToday).toBeUndefined();
  });
});
