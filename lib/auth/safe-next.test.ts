import { describe, it, expect } from "vitest";
import { safeNextPath } from "./safe-next";

describe("safeNextPath", () => {
  it("passes through valid relative paths starting with /", () => {
    expect(safeNextPath("/dashboard")).toBe("/dashboard");
    expect(safeNextPath("/dashboard?prompt=x")).toBe("/dashboard?prompt=x");
    expect(safeNextPath("/settings/profile")).toBe("/settings/profile");
  });

  it("rejects absolute URLs with https", () => {
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("https://evil.example/path")).toBe("/dashboard");
  });

  it("rejects protocol-relative URLs starting with //", () => {
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example/path")).toBe("/dashboard");
  });

  it("rejects paths starting with /\\", () => {
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
  });

  it("returns /dashboard for null or undefined", () => {
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath(undefined)).toBe("/dashboard");
  });

  it("returns /dashboard for empty string", () => {
    expect(safeNextPath("")).toBe("/dashboard");
  });

  it("returns /dashboard for paths not starting with /", () => {
    expect(safeNextPath("evil.example")).toBe("/dashboard");
    expect(safeNextPath("../dashboard")).toBe("/dashboard");
  });

  it("rejects control-character origin bypass attempts", () => {
    // Tab character
    expect(safeNextPath("/\t/evil.example")).toBe("/dashboard");
    // Newline character
    expect(safeNextPath("/\n/evil.example")).toBe("/dashboard");
    // Carriage return character
    expect(safeNextPath("/\r/evil.example")).toBe("/dashboard");
  });
});
