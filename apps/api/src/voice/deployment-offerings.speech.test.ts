import * as adapters from "@paibot/adapters";
import type { Actor } from "@paibot/contracts";
import type * as Database from "@paibot/db";
import { admitSpeech, organizationHasCreditPlan, remainingSpeechAllowance } from "@paibot/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VoiceDeps } from "../calls/voice.js";
import { effectiveVoiceStatus, loadVoiceCredential, synthesizeVoice } from "../calls/voice.js";
import { deploymentVoiceEnvironment } from "./deployment-offerings.js";

vi.mock("@paibot/db", async (original) => ({
  ...(await original<typeof Database>()),
  admitSpeech: vi.fn(async () => "speech-call"),
  settleSpeech: vi.fn(async () => {}),
  remainingSpeechAllowance: vi.fn(async () => 1000000n),
  organizationHasCreditPlan: vi.fn(async () => true),
}));

const price = (model: string, unit: string) => ({
  model,
  unit,
  microsPerUnit: 10,
  maxRequestMicros: 100000,
  source: "https://pricing.example/speech",
  version: "v1",
});
const offering = (id: string, voice: string, isDefault: boolean) => ({
  id,
  connection: "mistral",
  default: isDefault,
  voices: [{ id: voice, label: voice }],
  defaultVoice: voice,
  pricing: {
    synthesize: price("voxtral-mini-tts-3-0", "characters"),
    transcribe: price("voxtral-mini-transcribe-3-0", "seconds"),
  },
});
function source(extra: Record<string, string> = {}) {
  return {
    DEPLOYMENT_VOICE_OFFERINGS: JSON.stringify({
      offerings: [
        offering("not-default", "voice-other", false),
        offering("standard", "voice-std", true),
      ],
    }),
    DEPLOYMENT_VOICE_CONNECTIONS: JSON.stringify({
      mistral: { provider: "mistral", plaintext: "fake-server-key" },
    }),
    ...extra,
  };
}
const actor = { userId: "test-user", spaceId: "test-space" } as Actor;
function deps(env: Record<string, string>) {
  const recipient = adapters.aiRecipient({ provider: "mistral", use: "voice" })!;
  return {
    env: { deploymentVoice: deploymentVoiceEnvironment(source(env)).deploymentVoice },
    prisma: {
      spaceSettingOverride: { findUnique: vi.fn().mockResolvedValue(null) },
      userVoicePreference: { findFirst: vi.fn().mockResolvedValue(null) },
      spaceVoicePreference: { findFirst: vi.fn().mockResolvedValue(null) },
      userVoiceCredential: { findFirst: vi.fn().mockResolvedValue(null) },
      secret: { findFirst: vi.fn().mockResolvedValue(null) },
      aiDataConsent: { findMany: vi.fn(async () => [{ recipientKey: recipient.key }]) },
    },
    secrets: { load: vi.fn() },
  } as unknown as VoiceDeps;
}
beforeEach(() => {
  vi.mocked(remainingSpeechAllowance).mockResolvedValue(1000000n);
  vi.mocked(organizationHasCreditPlan).mockReset().mockResolvedValue(true);
  vi.mocked(admitSpeech).mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe("hosted speech catalog in the speech path", () => {
  it("serves the default offering's provider, voice and model, not another offering's", async () => {
    const loaded = await loadVoiceCredential(deps({}), actor);
    expect(loaded).toMatchObject({
      deployment: true,
      cred: { provider: "mistral", voiceId: "voice-std", speechModel: "voxtral-mini-tts-3-0" },
    });
  });

  it("writes the offering id into the cost record", async () => {
    const synthesize = vi.fn(async () => ({ mimeType: "audio/mpeg", bytes: new Uint8Array([1]) }));
    vi.spyOn(adapters, "createVoiceProvider").mockReturnValue({ synthesize } as never);
    await synthesizeVoice(deps({}), actor, { text: "Synthetic speech" });
    expect(admitSpeech).toHaveBeenCalledWith(
      expect.anything(),
      actor,
      "mistral",
      "synthesize",
      expect.objectContaining({ version: "deployment-voice:standard:v1" }),
    );
  });

  describe("audience", () => {
    it("serves a credit plan and asks the plan check for the actor's space", async () => {
      expect(await loadVoiceCredential(deps({}), actor)).not.toBeNull();
      expect(organizationHasCreditPlan).toHaveBeenCalledWith(expect.anything(), "test-space");
    });
    it("serves no hosted speech to an account without a credit plan", async () => {
      vi.mocked(organizationHasCreditPlan).mockResolvedValue(false);
      const d = deps({});
      expect(await loadVoiceCredential(d, actor)).toBeNull();
      expect(
        await loadVoiceCredential(d, actor, undefined, undefined, undefined, "transcribe"),
      ).toBeNull();
      expect(await effectiveVoiceStatus(d, actor)).toMatchObject({ ready: false });
    });
    it("a failing plan lookup gives no speech and spends nothing", async () => {
      vi.mocked(organizationHasCreditPlan).mockRejectedValue(new Error("database down"));
      const outcome = await loadVoiceCredential(deps({}), actor).then(
        (value) => value,
        () => "refused",
      );
      expect(outcome === null || outcome === "refused").toBe(true);
      expect(admitSpeech).not.toHaveBeenCalled();
    });
    it("a policy without an audience is treated as needing a plan", async () => {
      vi.mocked(organizationHasCreditPlan).mockResolvedValue(false);
      const d = deps({});
      d.env!.deploymentVoice = { ...d.env!.deploymentVoice!, audience: undefined as never };
      expect(await loadVoiceCredential(d, actor)).toBeNull();
    });
    it("serves every account when the operator opens it, without a plan lookup", async () => {
      vi.mocked(organizationHasCreditPlan).mockResolvedValue(false);
      const d = deps({ DEPLOYMENT_VOICE_AUDIENCE: "all" });
      expect(await loadVoiceCredential(d, actor)).not.toBeNull();
      expect(organizationHasCreditPlan).not.toHaveBeenCalled();
    });
  });
});
