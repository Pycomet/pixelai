import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PROVIDERS, PROVIDER_ORDER, getProvider, isModelAllowed, enabledProviders } from "./registry";

describe("provider registry", () => {
  const envSnapshot: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of PROVIDER_ORDER) {
      const envKey = PROVIDERS[key].envKey;
      envSnapshot[envKey] = process.env[envKey];
    }
  });

  afterEach(() => {
    for (const [envKey, value] of Object.entries(envSnapshot)) {
      if (value === undefined) delete process.env[envKey];
      else process.env[envKey] = value;
    }
  });

  it("has an entry for every ordered provider with a valid default model", () => {
    for (const key of PROVIDER_ORDER) {
      const p = PROVIDERS[key];
      expect(p.key).toBe(key);
      expect(p.models.length).toBeGreaterThan(0);
      const ids = p.models.map((m) => m.id);
      expect(ids).toContain(p.defaultModel.performance);
      expect(ids).toContain(p.defaultModel.quality);
    }
  });

  it("getProvider throws on unknown keys", () => {
    expect(() => getProvider("midjourney")).toThrow(/unknown provider/i);
  });

  it("isModelAllowed rejects models not in the registry", () => {
    expect(isModelAllowed("openai", "dall-e-1-fake")).toBe(false);
    expect(isModelAllowed("replicate", PROVIDERS.replicate.defaultModel.quality)).toBe(true);
  });

  it("enabledProviders reflects env keys", () => {
    process.env.OPENAI_API_KEY = "sk-test";
    delete process.env.REPLICATE_API_TOKEN;
    const enabled = enabledProviders();
    expect(enabled).toContain("openai");
    expect(enabled).not.toContain("replicate");
  });
});
