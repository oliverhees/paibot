// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees
// Author: Oliver Hees (https://paibot.de), created 2026-12-10

import { serializeOpenAiCompatibleVoiceSecret } from "@paibot/adapters";
import type { Actor } from "@paibot/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VoiceDeps } from "../calls/voice.js";
import {
  effectiveVoiceStatus,
  loadVoiceCredential,
  persistVoiceCredential,
} from "../calls/voice.js";
import { deploymentVoiceRecipients } from "./deployment-consent.js";
import { deploymentVoiceEnvironment } from "./deployment-offerings.js";

// Only these two fields of the actor are read by the code under test.
const actor = { userId: "member-example", spaceId: "space-example" } as Actor;
const price = (model: string, unit: string) => ({
  model,
  unit,
  microsPerUnit: 10,
  maxRequestMicros: 100000,
  source: "https://pricing.example/speech",
  version: "v1",
});
const offering = {
  id: "voxtral-heidi",
  label: "Voxtral",
  connection: "router",
  default: true,
  voices: [{ id: "voice-example", label: "Heidi", language: "de" }],
  defaultVoice: "voice-example",
  pricing: {
    synthesize: price("voxtral-mini-tts-3.0", "characters"),
    transcribe: price("voxtral-mini-transcribe-3.0", "seconds"),
  },
  routedTo: "mistral",
};
const connections = {
  router: {
    provider: "openai-compatible",
    plaintext: "fake-secret-key-do-not-leak",
    baseUrl: "https://api.cortecs.ai/v1",
    profile: "cortecs",
  },
};
const environment = (patch: Record<string, unknown> = {}) =>
  deploymentVoiceEnvironment({
    DEPLOYMENT_VOICE_OFFERINGS: JSON.stringify({ offerings: [{ ...offering, ...patch }] }),
    DEPLOYMENT_VOICE_CONNECTIONS: JSON.stringify(connections),
    DEPLOYMENT_VOICE_AUDIENCE: "all",
  });

/** The resolved policy of the standard offering; a configuration without one fails the test. */
function policyOf(patch: Record<string, unknown> = {}) {
  const policy = environment(patch).deploymentVoice;
  if (!policy) throw new Error("expected a deployment voice policy");
  return policy;
}

afterEach(() => vi.unstubAllEnvs());

describe("hosted speech names its real recipient", () => {
  it("discloses Cortecs with its privacy link and where it forwards, never Self-hosted", () => {
    const policy = policyOf();
    const [recipient, ...others] = deploymentVoiceRecipients(policy, {
      synthesize: true,
      transcribe: true,
    });
    expect(others).toHaveLength(0);
    expect(recipient).toMatchObject({
      name: "Cortecs (https://api.cortecs.ai)",
      use: "voice",
      detail: "Forwards to speech providers, currently Mistral",
      privacyUrl: "https://cortecs.ai/privacy-policy",
    });
    expect(JSON.stringify(recipient)).not.toMatch(/Self-hosted|fake-secret/);
  });

  it("says nothing about the provider behind the router unless the catalog records it", () => {
    const policy = policyOf({ routedTo: undefined });
    const [recipient] = deploymentVoiceRecipients(policy, { synthesize: true, transcribe: false });
    expect(recipient?.detail).toBe("Forwards to speech providers");
    expect(recipient?.detail).not.toMatch(/Mistral/);
  });

  it("asks again when the recorded target changes", () => {
    const withTarget = deploymentVoiceRecipients(policyOf(), {
      synthesize: true,
      transcribe: false,
    })[0];
    const without = deploymentVoiceRecipients(policyOf({ routedTo: undefined }), {
      synthesize: true,
      transcribe: false,
    })[0];
    expect(withTarget?.key).not.toBe(without?.key);
  });

  it("refuses a target the disclosure cannot name, or one without a router profile", () => {
    expect(() => environment({ routedTo: "unknown-provider" })).toThrow(
      "Invalid DEPLOYMENT_VOICE_OFFERINGS",
    );
    expect(() =>
      deploymentVoiceEnvironment({
        DEPLOYMENT_VOICE_OFFERINGS: JSON.stringify({
          offerings: [{ ...offering, connection: "direct" }],
        }),
        DEPLOYMENT_VOICE_CONNECTIONS: JSON.stringify({
          direct: { provider: "mistral", plaintext: "fake-secret-key-do-not-leak" },
        }),
      }),
    ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
  });
});

describe("hosted speech display", () => {
  // A partial Prisma and secret store: only the calls these paths make are answered. The cast
  // goes through `unknown` because the full client type has hundreds of members.
  const deps = (admin: boolean): VoiceDeps =>
    ({
      env: {
        deploymentVoice: environment().deploymentVoice,
        adminEmails: admin ? ["op@example.com"] : [],
      },
      prisma: {
        // No deployment settings row: the speech allowance is unlimited.
        space: { findUnique: vi.fn().mockResolvedValue({ organizationId: "org-example" }) },
        deploymentSettings: { findUnique: vi.fn().mockResolvedValue(null) },
        organization: { findUnique: vi.fn().mockResolvedValue(null) },
        spaceSettingOverride: { findUnique: vi.fn().mockResolvedValue(null) },
        userVoicePreference: { findFirst: vi.fn().mockResolvedValue(null) },
        spaceVoicePreference: { findFirst: vi.fn().mockResolvedValue(null) },
        userModelCredential: { findFirst: vi.fn().mockResolvedValue(null) },
        user: {
          findUnique: vi.fn().mockResolvedValue({ email: "op@example.com", emailVerified: true }),
        },
      },
      secrets: { load: vi.fn() },
    }) as unknown as VoiceDeps;

  it("shows members the router label and the voice name, not the real provider", async () => {
    vi.stubEnv("MODEL_CREDIT_PROVIDER_LABEL", "PaiBot Router");
    const status = await effectiveVoiceStatus(deps(false), actor);
    expect(status.hosted).toEqual({ providerLabel: "PaiBot Router", voiceLabel: "Heidi" });
    expect(JSON.stringify(status)).not.toMatch(/Cortecs|Mistral/i);
  });

  it("shows the operator the real provider as well", async () => {
    vi.stubEnv("MODEL_CREDIT_PROVIDER_LABEL", "PaiBot Router");
    const status = await effectiveVoiceStatus(deps(true), actor);
    expect(status.hosted).toMatchObject({
      providerLabel: "PaiBot Router",
      operatorProvider: "Cortecs / Mistral",
    });
  });

  it("keeps today's status when the deployment sets no label", async () => {
    vi.stubEnv("MODEL_CREDIT_PROVIDER_LABEL", "");
    expect((await effectiveVoiceStatus(deps(true), actor)).hosted).toBeUndefined();
  });
});

describe("no own speech connection to a reserved provider", () => {
  // A partial Prisma and secret store: only the calls these paths make are answered. The one
  // cast goes through `unknown` because the full client type has hundreds of members.
  const voiceDeps = (admin: boolean, saved?: string): VoiceDeps =>
    ({
      prisma: {
        userModelCredential: { findFirst: vi.fn().mockResolvedValue(null) },
        user: {
          findUnique: vi.fn().mockResolvedValue({ email: "op@example.com", emailVerified: true }),
        },
        userVoiceCredential: {
          findFirst: vi
            .fn()
            .mockResolvedValue(
              saved ? { id: "cred-example", provider: "openai-compatible", secretId: "s1" } : null,
            ),
        },
        userVoicePreference: { findFirst: vi.fn().mockResolvedValue(null) },
        spaceSettingOverride: { findUnique: vi.fn().mockResolvedValue(null) },
        secret: {
          findFirst: vi.fn().mockResolvedValue(saved ? { id: "s1", ciphertext: "c" } : null),
        },
        deploymentSettings: { findUnique: vi.fn().mockResolvedValue({ ownerUserId: "owner" }) },
      },
      secrets: { load: vi.fn().mockResolvedValue(saved) },
      env: { adminEmails: admin ? ["op@example.com"] : [] },
    }) as unknown as VoiceDeps;
  const connect = (admin: boolean, input: Record<string, string>, saved?: string) =>
    persistVoiceCredential(voiceDeps(admin, saved), actor, {
      provider: "openai-compatible",
      plaintext: "fake-member-key",
      ...input,
    });
  /** A connection saved before the host was reserved: own server, transcription on Cortecs. */
  const legacy = serializeOpenAiCompatibleVoiceSecret({
    baseUrl: "https://speech.example.test/v1",
    sttBaseUrl: "https://api.cortecs.ai/v1",
    apiKey: "fake-member-key-1234567890",
    sttApiKey: "fake-member-stt-key-1234567890",
  });
  const normal = serializeOpenAiCompatibleVoiceSecret({
    baseUrl: "https://speech.example.test/v1",
    sttBaseUrl: "https://stt.example.test/v1",
    apiKey: "fake-member-key-1234567890",
  });
  const load = (admin: boolean, saved: string) =>
    loadVoiceCredential(voiceDeps(admin, saved), actor, "openai-compatible");

  it.each([
    ["baseUrl", "https://api.cortecs.ai/v1"],
    ["sttBaseUrl", "https://api.cortecs.ai/v1"],
    ["baseUrl", "https://eu.api.cortecs.ai/v1"],
  ])("refuses a member's %s on %s", async (field, url) => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    await expect(
      connect(false, { baseUrl: "https://speech.example.test/v1", [field]: url }),
    ).rejects.toMatchObject({ code: "model_provider_operator_only" });
  });

  it("lets an operator through to the normal checks", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    await expect(connect(true, { baseUrl: "https://api.cortecs.ai/v1" })).rejects.not.toMatchObject(
      {
        code: "model_provider_operator_only",
      },
    );
  });

  it("changes nothing for a deployment that reserves no provider", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    await expect(
      connect(false, { baseUrl: "https://api.cortecs.ai/v1" }),
    ).rejects.not.toMatchObject({
      code: "model_provider_operator_only",
    });
  });

  it("refuses an update that only inherits a transcription address on the reserved host", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    await expect(
      connect(false, { baseUrl: "https://speech2.example.test/v1" }, legacy),
    ).rejects.toMatchObject({ code: "model_provider_operator_only" });
  });

  it("leaves an update of a normal self-hosted connection alone", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    await expect(
      connect(false, { baseUrl: "https://speech2.example.test/v1" }, normal),
    ).rejects.not.toMatchObject({ code: "model_provider_operator_only" });
  });

  it("does not use a saved connection on the reserved host for a member", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    expect(await load(false, legacy)).toBeNull();
  });

  it("still uses it for the operator, and uses normal connections for everyone", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "cortecs");
    expect(await load(true, legacy)).toMatchObject({ deployment: false });
    expect(await load(false, normal)).toMatchObject({ deployment: false });
  });

  it("uses every saved connection when no provider is reserved", async () => {
    vi.stubEnv("PAIBOT_OPERATOR_ONLY_PROVIDERS", "");
    expect(await load(false, legacy)).toMatchObject({ deployment: false });
  });
});

describe("a Cortecs address needs the Cortecs profile", () => {
  const start = (connection: Record<string, unknown>) =>
    deploymentVoiceEnvironment({
      DEPLOYMENT_VOICE_OFFERINGS: JSON.stringify({
        offerings: [{ ...offering, routedTo: undefined, allowUnmeteredUsage: true }],
      }),
      DEPLOYMENT_VOICE_CONNECTIONS: JSON.stringify({
        router: { provider: "openai-compatible", plaintext: "fake-secret-key", ...connection },
      }),
      DEPLOYMENT_VOICE_AUDIENCE: "all",
    });

  it.each([
    "https://api.cortecs.ai/v1",
    "https://API.Cortecs.AI:443/v1",
    "https://eu.api.cortecs.ai/v1",
    "https://api.cortecs.ai./v1",
  ])("stops the server for %s without the profile, without echoing the input", (baseUrl) => {
    expect(() => start({ baseUrl })).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    try {
      start({ baseUrl });
    } catch (error) {
      expect(String(error)).not.toMatch(/cortecs|fake-secret/i);
    }
  });

  it("stops for a Cortecs transcription address alone, and for the single DEPLOYMENT_VOICE", () => {
    expect(() =>
      start({ baseUrl: "https://speech.example.test/v1", sttBaseUrl: "https://api.cortecs.ai/v1" }),
    ).toThrow("Invalid DEPLOYMENT_VOICE_OFFERINGS");
    expect(() =>
      deploymentVoiceEnvironment({
        DEPLOYMENT_VOICE: JSON.stringify({
          provider: "openai-compatible",
          connection: { plaintext: "fake-secret-key", baseUrl: "https://api.cortecs.ai/v1" },
          voiceId: "voice-example",
          allowUnmeteredUsage: true,
          pricing: offering.pricing,
        }),
      }),
    ).toThrow("Invalid DEPLOYMENT_VOICE");
  });

  it("accepts the same address with the profile, and other servers without it", () => {
    expect(() => start({ baseUrl: "https://api.cortecs.ai/v1", profile: "cortecs" })).not.toThrow();
    expect(() => start({ baseUrl: "https://speech.example.test/v1" })).not.toThrow();
  });
});
