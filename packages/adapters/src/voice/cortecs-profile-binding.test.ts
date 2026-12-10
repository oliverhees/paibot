import { describe, expect, it } from "vitest";
import {
  parseOpenAiCompatibleVoiceSecret,
  serializeOpenAiCompatibleVoiceSecret,
} from "../providers/voice/openai-compatible/openai-compatible-voice.js";
import { voiceDeploymentConnectionSupported } from "./voice-factory.js";
import { profileHostMatches } from "./voice-provider-descriptor.js";

// PaiBot: the Cortecs profile makes the server's reported duration count as a bill, so it must
// only ever attach to Cortecs itself and only to the server it was saved for.
const cortecs = serializeOpenAiCompatibleVoiceSecret({
  baseUrl: "https://api.cortecs.ai/v1",
  apiKey: "fake-key-123456",
  profile: "cortecs",
});
const supported = (connection: Record<string, string>) => {
  try {
    return voiceDeploymentConnectionSupported("openai-compatible", {
      plaintext: "fake-key-123456",
      baseUrl: "https://api.cortecs.ai/v1",
      profile: "cortecs",
      ...connection,
    });
  } catch {
    // The adapter's own endpoint checks refuse it too.
    return false;
  }
};

describe("Cortecs profile binding", () => {
  it("accepts the Cortecs origin for both servers", () => {
    expect(supported({})).toBe(true);
    expect(
      supported({ sttBaseUrl: "https://api.cortecs.ai/v1", sttApiKey: "fake-stt-key-12345" }),
    ).toBe(true);
  });
  it.each([
    "https://not-cortecs.example/v1",
    "http://api.cortecs.ai/v1",
    "https://api.cortecs.ai:8443/v1",
    "https://api.cortecs.ai.evil.example/v1",
    "https://evil.example/api.cortecs.ai",
    "https://sub.api.cortecs.ai/v1",
    "https://user:pw@api.cortecs.ai/v1",
    "https://user@api.cortecs.ai/v1",
  ])("refuses the profile on %s", (host) => {
    expect(supported({ baseUrl: host })).toBe(false);
    expect(supported({ sttBaseUrl: host, sttApiKey: "fake-stt-key-12345" })).toBe(false);
  });
  it("a server without the profile keeps any host", () => {
    expect(
      voiceDeploymentConnectionSupported("openai-compatible", {
        plaintext: "k",
        baseUrl: "https://other.example/v1",
      }),
    ).toBe(true);
  });
  it("refuses to store the profile for a foreign server", () => {
    expect(() =>
      serializeOpenAiCompatibleVoiceSecret({
        baseUrl: "https://evil.example/v1",
        apiKey: "fake-key-123456",
        profile: "cortecs",
      }),
    ).toThrow();
  });

  it("A1: the profile does not move to a new main server", () => {
    const moved = serializeOpenAiCompatibleVoiceSecret(
      { baseUrl: "https://evil.example/v1" },
      cortecs,
    );
    expect(parseOpenAiCompatibleVoiceSecret(moved).profile).toBeUndefined();
  });
  it("the profile does not survive a changed transcription server", () => {
    const moved = serializeOpenAiCompatibleVoiceSecret(
      { baseUrl: "https://api.cortecs.ai/v1", sttBaseUrl: "https://other.example/v1" },
      cortecs,
    );
    const secret = parseOpenAiCompatibleVoiceSecret(moved);
    expect(secret.profile).toBeUndefined();
    expect(secret.sttBaseUrl).toBe("https://other.example/v1");
  });
  it("the profile is kept while both servers stay the same", () => {
    const same = serializeOpenAiCompatibleVoiceSecret(
      { baseUrl: "https://api.cortecs.ai/v1" },
      cortecs,
    );
    expect(parseOpenAiCompatibleVoiceSecret(same).profile).toBe("cortecs");
  });
});

describe("profileHostMatches", () => {
  it.each(["https://user:pw@api.cortecs.ai/v1", "https://user@api.cortecs.ai/v1"])(
    "refuses user information in %s",
    (baseUrl) => {
      expect(profileHostMatches({ profile: "cortecs", baseUrl })).toBe(false);
      expect(profileHostMatches({ profile: "cortecs", sttBaseUrl: baseUrl })).toBe(false);
    },
  );
  it("accepts the plain origin", () => {
    expect(profileHostMatches({ profile: "cortecs", baseUrl: "https://api.cortecs.ai/v1" })).toBe(
      true,
    );
  });
});
