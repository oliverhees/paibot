import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { aiRecipient } from "./ai-consent.js";

afterEach(() => vi.unstubAllGlobals());

/** The recipient for an input that must name one; a missing one fails the test with a clear message. */
function requireRecipient(input: Parameters<typeof aiRecipient>[0]) {
  const recipient = aiRecipient(input);
  if (!recipient) throw new Error("expected a recipient");
  return recipient;
}

describe("mobile AI recipient disclosure", () => {
  it("identifies the gateways, Cortecs among them, without querying or changing their routing", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const provider of ["openrouter", "vercel-ai-gateway", "cortecs"]) {
      const recipient = aiRecipient({ provider, use: "model" });
      expect(recipient?.detail).toBe("Forwards to model providers");
      expect(recipient?.privacyUrl).toBeTruthy();
      expect(recipient).not.toHaveProperty("payloadFields");
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it("adds no detail for direct providers", () => {
    expect(aiRecipient({ provider: "openai", use: "model" })?.detail).toBe("");
  });
  it("supports custom endpoints without exposing secrets or inventing a provider policy", () => {
    const recipient = aiRecipient({
      provider: "openai-compatible",
      use: "model",
      baseUrl: "https://user:password@example.com/private?token=secret",
    })!;
    expect(recipient.name).toContain("https://example.com");
    expect(JSON.stringify(recipient)).not.toMatch(/password|private|token|secret/);
    expect(recipient.privacyUrl).toBeUndefined();
    expect(
      aiRecipient({
        provider: "openai-compatible",
        use: "model",
        baseUrl: "https://example.com/other",
      })?.key,
    ).not.toBe(recipient.key);
  });
  it("supports local models without a hosted dependency", () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(
      aiRecipient({ provider: "local", use: "model", baseUrl: "http://127.0.0.1:11434/v1" })?.name,
    ).toContain("http://127.0.0.1:11434");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("a Cortecs speech connection is Cortecs, with its link and where it forwards", () => {
    const base = {
      provider: "openai-compatible",
      use: "voice",
      baseUrl: "https://api.cortecs.ai/v1",
    } as const;
    const plain = requireRecipient(base);
    const router = requireRecipient({ ...base, profile: "cortecs", routedTo: "mistral" });
    expect(plain.name).toContain("Self-hosted");
    expect(router).toMatchObject({
      name: "Cortecs (https://api.cortecs.ai)",
      detail: "Forwards to speech providers, currently Mistral",
      privacyUrl: "https://cortecs.ai/privacy-policy",
    });
    expect(router.key).not.toBe(plain.key);
    expect(aiRecipient({ ...base, profile: "cortecs" })?.detail).toBe(
      "Forwards to speech providers",
    );
  });
  it("keeps the approval key of recipients without a profile as it was", () => {
    // sha256 of the key input from before the profile existed.
    expect(aiRecipient({ provider: "openai", use: "model" })?.key).toBe(
      createHash("sha256")
        .update(JSON.stringify(["model", "openai", ""]))
        .digest("hex"),
    );
  });
});
