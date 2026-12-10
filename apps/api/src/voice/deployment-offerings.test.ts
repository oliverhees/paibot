import { describe, expect, it } from "vitest";
import { deploymentVoiceFromEnv } from "./deployment-config.js";
import {
  deploymentVoiceEnvironment,
  deploymentVoiceOfferingsEuResident,
} from "./deployment-offerings.js";

const FAKE_KEY = "fake-secret-key-do-not-leak";
const mistralPricing = {
  synthesize: {
    model: "voxtral-mini-tts-3-0",
    unit: "characters",
    microsPerUnit: 10,
    maxRequestMicros: 100000,
    source: "https://pricing.example/tts",
    version: "v1",
  },
  transcribe: {
    model: "voxtral-mini-transcribe-3-0",
    unit: "seconds",
    microsPerUnit: 20,
    maxRequestMicros: 100000,
    source: "https://pricing.example/stt",
    version: "v1",
  },
};
const cortecsPricing = {
  synthesize: { ...mistralPricing.synthesize, model: "tts-model", microsPerUnit: 15 },
  transcribe: { ...mistralPricing.transcribe, model: "stt-model", microsPerUnit: 25 },
};
const evidence = { evidence: "https://pricing.example/eu", checkedAt: "2026-12-10" };
const connections = {
  mistral: { provider: "mistral", plaintext: FAKE_KEY },
  cortecs: {
    provider: "openai-compatible",
    plaintext: FAKE_KEY,
    baseUrl: "https://api.cortecs.ai/v1",
    profile: "cortecs",
  },
};
const mistralOffering = {
  id: "mistral-voxtral",
  label: "Voxtral",
  connection: "mistral",
  default: true,
  voices: [
    { id: "voice-a", label: "Anna", language: "de" },
    { id: "voice-b", label: "Ben" },
  ],
  defaultVoice: "voice-a",
  pricing: mistralPricing,
  euResidency: evidence,
};
const cortecsOffering = {
  id: "cortecs-open",
  connection: "cortecs",
  voices: [{ id: "voice-c", label: "Clara" }],
  defaultVoice: "voice-c",
  pricing: cortecsPricing,
};
function env(offerings: unknown[], conns: unknown = connections, extra = {}) {
  return {
    DEPLOYMENT_VOICE_OFFERINGS: JSON.stringify({ offerings }),
    DEPLOYMENT_VOICE_CONNECTIONS: JSON.stringify(conns),
    ...extra,
  };
}
const legacy = JSON.stringify({
  provider: "scripted",
  allowUnmeteredUsage: true,
  connection: { plaintext: FAKE_KEY },
  voiceId: "legacy-voice",
  pricing: {
    synthesize: { ...mistralPricing.synthesize, model: "m" },
    transcribe: { ...mistralPricing.transcribe, model: "m" },
  },
});
const mutate = (patch: Record<string, unknown>) => ({ ...mistralOffering, ...patch });

describe("deployment speech catalog", () => {
  it("reads several offerings and resolves the default one into the policy the speech path uses", () => {
    const result = deploymentVoiceEnvironment(env([mistralOffering, cortecsOffering]));
    expect(result.catalog?.offerings.map((o) => o.id)).toEqual(["mistral-voxtral", "cortecs-open"]);
    expect(result.catalog?.default.id).toBe("mistral-voxtral");
    expect(result.deploymentVoice).toBe(result.catalog?.default.policy);
    expect(result.deploymentVoice).toMatchObject({
      provider: "mistral",
      voiceId: "voice-a",
      connection: { plaintext: FAKE_KEY },
    });
    const other = result.catalog?.offerings[1]?.policy;
    expect(other).toMatchObject({
      provider: "openai-compatible",
      voiceId: "voice-c",
      connection: { baseUrl: "https://api.cortecs.ai/v1", profile: "cortecs" },
    });
  });
  it("every resolved policy names its audience", () => {
    for (const source of [env([mistralOffering]), { DEPLOYMENT_VOICE: legacy }]) {
      expect(deploymentVoiceEnvironment(source).deploymentVoice?.audience).toBeDefined();
    }
    expect(deploymentVoiceFromEnv(legacy)?.audience).toBe("all");
  });
  it("keeps the offering id in every cost record's pricing version", () => {
    const { deploymentVoice, catalog } = deploymentVoiceEnvironment(env([mistralOffering]));
    expect(deploymentVoice?.offeringId).toBe("mistral-voxtral");
    expect(deploymentVoice?.pricing.synthesize.version).toBe("deployment-voice:mistral-voxtral:v1");
    expect(deploymentVoice?.pricing.transcribe.version).toBe("deployment-voice:mistral-voxtral:v1");
    expect(catalog?.offerings[0]?.voices).toHaveLength(2);
  });
  it("is empty when nothing is configured", () => {
    expect(deploymentVoiceEnvironment({})).toEqual({ audience: "all" });
  });

  describe("rejects", () => {
    it("a duplicate id", () => {
      expect(() =>
        deploymentVoiceEnvironment(
          env([mistralOffering, { ...cortecsOffering, id: mistralOffering.id }]),
        ),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    });
    it("no default offering", () => {
      expect(() =>
        deploymentVoiceEnvironment(env([mutate({ default: undefined }), cortecsOffering])),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    });
    it("two default offerings", () => {
      expect(() =>
        deploymentVoiceEnvironment(env([mistralOffering, { ...cortecsOffering, default: true }])),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    });
    it("an empty catalog", () => {
      expect(() => deploymentVoiceEnvironment(env([]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
    });
    it.each([0, -1, undefined])("the price %s in either direction", (value) => {
      for (const operation of ["synthesize", "transcribe"] as const) {
        const pricing = {
          ...mistralPricing,
          [operation]: { ...mistralPricing[operation], microsPerUnit: value },
        };
        expect(() => deploymentVoiceEnvironment(env([mutate({ pricing })]))).toThrow(
          "Invalid DEPLOYMENT_VOICE_OFFERINGS",
        );
      }
    });
    it("a missing price block", () => {
      expect(() =>
        deploymentVoiceEnvironment(
          env([mutate({ pricing: { synthesize: mistralPricing.synthesize } })]),
        ),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    });
    it("a provider that is not hosted-capable", () => {
      expect(() =>
        deploymentVoiceEnvironment(
          env([mutate({ connection: "other" })], {
            other: { provider: "openai", plaintext: FAKE_KEY },
          }),
        ),
      ).toThrow("Invalid DEPLOYMENT_VOICE_CONNECTIONS");
    });
    it("a model the provider cannot be asked for, and a unit its recognition does not report", () => {
      const spaced = {
        ...cortecsPricing,
        synthesize: { ...cortecsPricing.synthesize, model: "model with spaces" },
      };
      expect(() =>
        deploymentVoiceEnvironment(env([{ ...cortecsOffering, default: true, pricing: spaced }])),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
      const wrongUnit = {
        ...mistralPricing,
        transcribe: { ...mistralPricing.transcribe, unit: "characters" },
      };
      expect(() => deploymentVoiceEnvironment(env([mutate({ pricing: wrongUnit })]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
    });
    it.each(["constructor", "__proto__", "toString", "hasOwnProperty"])(
      "the inherited name %s as a connection",
      (name) => {
        expect(() => deploymentVoiceEnvironment(env([mutate({ connection: name })]))).toThrow(
          "Invalid DEPLOYMENT_VOICE_OFFERINGS",
        );
      },
    );
    it("an id with capital letters, so a and A are never two offerings", () => {
      expect(() => deploymentVoiceEnvironment(env([mutate({ id: "A" })]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
      expect(() =>
        deploymentVoiceEnvironment(env([mutate({ id: "a" }), { ...cortecsOffering, id: "A" }])),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    });
    it("an unknown connection", () => {
      expect(() => deploymentVoiceEnvironment(env([mutate({ connection: "nope" })]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
    });
    it("a default voice that is not in the list, or an empty list", () => {
      expect(() => deploymentVoiceEnvironment(env([mutate({ defaultVoice: "ghost" })]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
      expect(() => deploymentVoiceEnvironment(env([mutate({ voices: [] })]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
    });
    it("an unmetered recognition model without explicit consent per offering", () => {
      const unmetered = { ...cortecsOffering, default: true, connection: "plain" };
      // a Cortecs address without the profile is refused, so this one is another server.
      const plain = {
        ...connections,
        plain: {
          ...connections.cortecs,
          baseUrl: "https://speech.example.test/v1",
          profile: undefined,
        },
      };
      expect(() => deploymentVoiceEnvironment(env([unmetered], plain))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
      expect(
        deploymentVoiceEnvironment(env([{ ...unmetered, allowUnmeteredUsage: true }], plain))
          .deploymentVoice,
      ).toBeDefined();
    });
    it("a malformed evidence date, and unknown fields", () => {
      expect(() =>
        deploymentVoiceEnvironment(
          env([mutate({ euResidency: { evidence: "https://x.example", checkedAt: "yesterday" } })]),
        ),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
      expect(() => deploymentVoiceEnvironment(env([mutate({ extra: 1 })]))).toThrow(
        "Invalid DEPLOYMENT_VOICE_OFFERINGS",
      );
    });
    it("offerings without connections, and invalid JSON, without echoing any input", () => {
      for (const source of [
        { DEPLOYMENT_VOICE_OFFERINGS: JSON.stringify({ offerings: [mistralOffering] }) },
        { ...env([mistralOffering]), DEPLOYMENT_VOICE_CONNECTIONS: `{${FAKE_KEY}` },
        { ...env([mistralOffering]), DEPLOYMENT_VOICE_OFFERINGS: `{${FAKE_KEY}` },
        env([mutate({ pricing: {} })]),
      ]) {
        try {
          deploymentVoiceEnvironment(source);
          expect.unreachable();
        } catch (error) {
          expect(String((error as Error).message)).not.toContain(FAKE_KEY);
          expect(String((error as Error).message)).toMatch(/^Invalid DEPLOYMENT_VOICE_/);
        }
      }
    });
  });

  describe("fallback to DEPLOYMENT_VOICE", () => {
    it("becomes the single default offering with unchanged cost records and open audience", () => {
      const result = deploymentVoiceEnvironment({ DEPLOYMENT_VOICE: legacy });
      expect(result.catalog?.offerings).toHaveLength(1);
      expect(result.catalog?.default.id).toBe("deployment");
      expect(result.deploymentVoice?.voiceId).toBe("legacy-voice");
      expect(result.deploymentVoice?.pricing.synthesize.version).toBe("v1");
      expect(result.audience).toBe("all");
    });
    it("is refused next to a catalog, so one variable is always the source of truth", () => {
      expect(() =>
        deploymentVoiceEnvironment({ ...env([mistralOffering]), DEPLOYMENT_VOICE: legacy }),
      ).toThrow(/^Invalid DEPLOYMENT_VOICE_OFFERINGS: DEPLOYMENT_VOICE is also set$/);
    });
  });

  describe("audience", () => {
    it("defaults to credit plans for a catalog and to everyone for the single legacy setting", () => {
      expect(deploymentVoiceEnvironment(env([mistralOffering])).audience).toBe("credit-plan");
      expect(
        deploymentVoiceEnvironment({ DEPLOYMENT_VOICE: legacy }).deploymentVoice?.audience,
      ).toBe("all");
      expect(deploymentVoiceEnvironment(env([mistralOffering])).deploymentVoice?.audience).toBe(
        "credit-plan",
      );
    });
    it("can be opened to every account, or fixed to credit plans, and rejects anything else", () => {
      const open = deploymentVoiceEnvironment(
        env([mistralOffering], connections, { DEPLOYMENT_VOICE_AUDIENCE: "all" }),
      );
      expect(open.deploymentVoice?.audience).toBe("all");
      const closed = deploymentVoiceEnvironment({
        DEPLOYMENT_VOICE: legacy,
        DEPLOYMENT_VOICE_AUDIENCE: "credit-plan",
      });
      expect(closed.deploymentVoice?.audience).toBe("credit-plan");
      expect(() =>
        deploymentVoiceEnvironment(
          env([mistralOffering], connections, { DEPLOYMENT_VOICE_AUDIENCE: "everyone" }),
        ),
      ).toThrow("Invalid DEPLOYMENT_VOICE_AUDIENCE");
    });
  });
});

describe("Cortecs profile only on the Cortecs origin", () => {
  const foreign = "https://not-cortecs.example/v1";
  it("refuses a foreign server in a catalog connection, for either endpoint", () => {
    for (const patch of [
      { baseUrl: foreign },
      { sttBaseUrl: foreign, sttApiKey: "fake-stt-key" },
    ]) {
      expect(() =>
        deploymentVoiceEnvironment(
          env([{ ...cortecsOffering, default: true }], {
            cortecs: { ...connections.cortecs, ...patch },
          }),
        ),
      ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    }
  });
  it("refuses a foreign server in the single DEPLOYMENT_VOICE", () => {
    const single = (baseUrl: string) =>
      JSON.stringify({
        provider: "openai-compatible",
        connection: { plaintext: FAKE_KEY, baseUrl, profile: "cortecs" },
        voiceId: "voice-c",
        pricing: cortecsPricing,
      });
    expect(deploymentVoiceFromEnv(single("https://api.cortecs.ai/v1"))).toBeDefined();
    expect(() => deploymentVoiceFromEnv(single(foreign))).toThrow("Invalid DEPLOYMENT_VOICE");
  });
});

describe("EU label for hosted speech", () => {
  it("holds only when every offering carries evidence", () => {
    const both = deploymentVoiceEnvironment(
      env([mistralOffering, { ...cortecsOffering, euResidency: evidence }]),
    );
    expect(deploymentVoiceOfferingsEuResident(both.catalog)).toBe(true);
  });
  it("fails when any offering lacks evidence", () => {
    const mixed = deploymentVoiceEnvironment(env([mistralOffering, cortecsOffering]));
    expect(deploymentVoiceOfferingsEuResident(mixed.catalog)).toBe(false);
  });
  it("fails without a catalog and for the legacy fallback", () => {
    expect(deploymentVoiceOfferingsEuResident(undefined)).toBe(false);
    const fallback = deploymentVoiceEnvironment({ DEPLOYMENT_VOICE: legacy });
    expect(deploymentVoiceOfferingsEuResident(fallback.catalog)).toBe(false);
  });
});
