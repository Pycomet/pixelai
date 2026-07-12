import { describe, expect, it } from "vitest";
import { classifyError } from "./errors";

describe("classifyError", () => {
  it("maps abort/timeout errors", () => {
    const e = new DOMException("The operation timed out", "TimeoutError");
    expect(classifyError(e)).toMatchObject({ code: "timeout", status: 504 });
  });
  it("maps content-policy messages", () => {
    expect(classifyError(new Error("Your request was rejected by the safety system"))).toMatchObject({
      code: "content_policy", status: 422,
    });
  });
  it("falls back to provider_error without leaking detail", () => {
    const r = classifyError(new Error("secret key sk-123 invalid"));
    expect(r.code).toBe("provider_error");
    expect(r.message).not.toContain("sk-123");
  });
});
