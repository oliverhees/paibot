import { describe, expect, it, vi } from "vitest";
import { voiceTranscriptionUsageUnit } from "../../../voice/voice-factory.js";
import {
  OpenAiCompatibleVoiceProvider,
  parseOpenAiCompatibleVoiceSecret,
  serializeOpenAiCompatibleVoiceSecret,
} from "./openai-compatible-voice.js";

const ctx = {
  operationId: "voice",
  traceId: "voice",
  spaceId: "w",
  userId: "u",
  signal: new AbortController().signal,
};

const base = {
  baseUrl: "https://api.cortecs.ai/v1",
  apiKey: "fake-cortecs-key",
  ttsModel: "tts-model",
  sttModel: "stt-model",
};
const cortecs = serializeOpenAiCompatibleVoiceSecret({ ...base, profile: "cortecs" });
const plain = serializeOpenAiCompatibleVoiceSecret(base);

function provider(fetchMock: ReturnType<typeof vi.fn>) {
  return new OpenAiCompatibleVoiceProvider({ fetch: fetchMock as unknown as typeof fetch });
}

function init(fetchMock: ReturnType<typeof vi.fn>) {
  return fetchMock.mock.calls[0]?.[1] as RequestInit;
}

const transcribeRequest = (apiKey: string) => ({
  audio: new Uint8Array([1]),
  mimeType: "audio/webm",
  language: "de",
  apiKey,
});

// Shape of a real Cortecs reply (call of 10.12.2026): `usage.type` is "duration", `seconds` the billed time, `cost` micro-euros.
const durationUsage = (seconds: unknown) => ({
  type: "duration",
  seconds,
  cost: 128,
  cost_details: { prompt_audio_cost: 128, routing_fee_cost: 5, total_cost_excl_tax: 133 },
});

function transcriptionReply(usage: unknown, headers: Record<string, string> = {}) {
  return vi.fn().mockResolvedValue(Response.json({ text: " hallo ", usage }, { headers }));
}

describe("Cortecs profile in the speech secret", () => {
  it("is stored only when asked for and read back", () => {
    expect(parseOpenAiCompatibleVoiceSecret(cortecs).profile).toBe("cortecs");
    expect(parseOpenAiCompatibleVoiceSecret(plain).profile).toBeUndefined();
    expect(plain).not.toContain("profile");
  });

  it("drops an unknown profile name instead of storing it", () => {
    const secret = JSON.parse(plain);
    expect(
      parseOpenAiCompatibleVoiceSecret(JSON.stringify({ ...secret, profile: "other" })).profile,
    ).toBeUndefined();
  });

  it("keeps the profile when the same server is saved again with blank fields", () => {
    const again = serializeOpenAiCompatibleVoiceSecret({ baseUrl: base.baseUrl }, cortecs);
    expect(parseOpenAiCompatibleVoiceSecret(again).profile).toBe("cortecs");
  });
});

describe("Cortecs profile: transcription usage", () => {
  it("reports the audio duration in seconds and the request id", async () => {
    const fetchMock = transcriptionReply(durationUsage(12.5), { "x-request-id": "r1" });
    const result = await provider(fetchMock).transcribe(transcribeRequest(cortecs), ctx);
    expect(result).toEqual({
      text: "hallo",
      usage: { model: "stt-model", unit: "seconds", units: 12.5 },
      providerRequestId: "r1",
    });
  });

  // Real replies of 10.12.2026: a one-word clip came back with 0 seconds and cost 0, other clips with whole seconds.
  it("takes the real reply of a ten second clip", async () => {
    const body = {
      text: " hallo ",
      usage: durationUsage(10),
      language: null,
      duration: null,
      words: null,
      segments: [],
    };
    const result = await provider(vi.fn().mockResolvedValue(Response.json(body))).transcribe(
      transcribeRequest(cortecs),
      ctx,
    );
    expect(result).toEqual({
      text: "hallo",
      usage: { model: "stt-model", unit: "seconds", units: 10 },
    });
  });

  it("accepts zero seconds, which Cortecs bills as zero", async () => {
    const body = {
      text: "Ja.",
      usage: { type: "duration", seconds: 0.0, cost: 0, cost_details: {} },
      language: null,
      duration: null,
      words: null,
      segments: [],
    };
    const result = await provider(vi.fn().mockResolvedValue(Response.json(body))).transcribe(
      transcribeRequest(cortecs),
      ctx,
    );
    expect(result).toEqual({
      text: "Ja.",
      usage: { model: "stt-model", unit: "seconds", units: 0 },
    });
  });

  it.each([
    ["negative", durationUsage(-3)],
    ["longer than any upload", durationUsage(4 * 60 * 60 + 1)],
    ["not a number", durationUsage("12")],
    ["null", durationUsage(null)],
    ["not finite", durationUsage(Number.POSITIVE_INFINITY)],
    ["of another usage type", { ...durationUsage(12.5), type: "tokens" }],
    ["without a usage type", { seconds: 12.5, cost: 128 }],
    ["only the retired field name", { audio_duration_seconds: 12.5 }],
    ["missing", {}],
    ["no usage object", undefined],
  ])("leaves usage out when the duration is %s", async (_name, usage) => {
    const result = await provider(transcriptionReply(usage)).transcribe(
      transcribeRequest(cortecs),
      ctx,
    );
    expect(result).toEqual({ text: "hallo" });
  });

  it("does not report usage for a server without the profile", async () => {
    const result = await provider(
      transcriptionReply(durationUsage(12.5), { "x-request-id": "r1" }),
    ).transcribe(transcribeRequest(plain), ctx);
    expect(result).toEqual({ text: "hallo" });
  });

  it("measures in seconds only with the profile", () => {
    const connection = { plaintext: "k", baseUrl: base.baseUrl };
    expect(
      voiceTranscriptionUsageUnit("openai-compatible", "any-model", {
        ...connection,
        profile: "cortecs",
      }),
    ).toBe("seconds");
    expect(voiceTranscriptionUsageUnit("openai-compatible", "any-model", connection)).toBe(
      undefined,
    );
    expect(voiceTranscriptionUsageUnit("openai-compatible", "any-model")).toBe(undefined);
  });
});

describe("Cortecs profile: EU routing fields", () => {
  it("sends the EU and zero-retention flags when transcribing", async () => {
    const fetchMock = transcriptionReply(durationUsage(1));
    await provider(fetchMock).transcribe(transcribeRequest(cortecs), ctx);
    const form = init(fetchMock).body as FormData;
    expect(form.get("eu_native")).toBe("true");
    expect(form.get("allow_zero_data_retention")).toBe("true");
  });

  it("sends the EU and zero-retention flags when speaking", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(new Uint8Array([1]), { headers: { "content-type": "audio/mpeg" } }),
      );
    await provider(fetchMock).synthesize({ text: "Hallo", voiceId: "v", apiKey: cortecs }, ctx);
    const body = JSON.parse(String(init(fetchMock).body));
    expect(body.eu_native).toBe(true);
    expect(body.allow_zero_data_retention).toBe(true);
    expect(body.model).toBe("tts-model");
  });

  it("sends neither flag without the profile", async () => {
    const stt = transcriptionReply(durationUsage(1));
    await provider(stt).transcribe(transcribeRequest(plain), ctx);
    const form = init(stt).body as FormData;
    expect(form.has("eu_native")).toBe(false);
    expect(form.has("allow_zero_data_retention")).toBe(false);
    const tts = vi
      .fn()
      .mockResolvedValue(
        new Response(new Uint8Array([1]), { headers: { "content-type": "audio/mpeg" } }),
      );
    await provider(tts).synthesize({ text: "Hallo", voiceId: "v", apiKey: plain }, ctx);
    const body = JSON.parse(String(init(tts).body));
    expect(body).not.toHaveProperty("eu_native");
    expect(body).not.toHaveProperty("allow_zero_data_retention");
  });
});
