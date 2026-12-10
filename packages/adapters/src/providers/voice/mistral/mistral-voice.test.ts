// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees (paibot.de), 2026-12-09
import type { AdapterContext } from "@paibot/adapter-kit";
import { VoiceAccountError } from "@paibot/adapter-kit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VoiceProviderUnavailableError } from "../../../voice/voice-http.js";
import {
  MISTRAL_STT_MODEL,
  MISTRAL_TTS_MODEL,
  MistralVoiceProvider,
  mistralVoice,
} from "./mistral-voice.js";

const context: AdapterContext = {
  operationId: "test-operation",
  traceId: "test-trace",
  spaceId: "test-space",
  userId: "test-user",
  signal: new AbortController().signal,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubFetch(...responses: Array<() => Response>) {
  const fetch = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => {
    const next = responses.length > 1 ? responses.shift()! : responses[0]!;
    return next();
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const jsonBody = (fetch: ReturnType<typeof stubFetch>, call = 0) =>
  JSON.parse(String(fetch.mock.calls[call]![1]?.body));
const MP3 = Uint8Array.from([0xff, 0xfb, 0x90, 0x00, 1, 2, 3]);
const speech =
  (audio = MP3) =>
  () =>
    Response.json({ audio_data: Buffer.from(audio).toString("base64") });
const provider = new MistralVoiceProvider();

describe("MistralVoiceProvider", () => {
  it("is in the catalog as a Mistral connection that can borrow the model key", () => {
    expect(mistralVoice.catalog).toMatchObject({
      name: "Mistral",
      transcribe: true,
      modelConnection: true,
    });
    expect(JSON.stringify(mistralVoice.catalog)).not.toMatch(/\bEU\b/);
    expect(provider.describe().id).toBe("mistral");
    expect(mistralVoice.transcriptionUsageUnit?.(MISTRAL_STT_MODEL)).toBe("seconds");
  });

  it("verifies a key against the model list", async () => {
    const fetch = stubFetch(() => Response.json({ data: [] }));
    expect(await provider.verify("key", context)).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe("https://api.mistral.ai/v1/models");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer key");
  });

  it("reports a rejected key and a key that cannot be checked", async () => {
    stubFetch(() => Response.json({ message: "Unauthorized" }, { status: 401 }));
    expect(await provider.verify("key", context)).toMatchObject({
      ok: false,
      code: "VOICE_KEY_REJECTED",
    });
    vi.stubGlobal("fetch", async () => {
      throw new Error("offline");
    });
    expect(await provider.verify("key", context)).toMatchObject({ ok: false });
  });

  it("decodes the Base64 audio of the speech reply", async () => {
    const fetch = stubFetch(speech());
    const clip = await provider.synthesize(
      { apiKey: "key", voiceId: "voice-1", text: "Hallo" },
      context,
    );
    expect(Array.from(clip.bytes)).toEqual(Array.from(MP3));
    expect(clip.mimeType).toBe("audio/mpeg");
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe("https://api.mistral.ai/v1/audio/speech");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer key");
    expect(jsonBody(fetch)).toEqual({
      model: MISTRAL_TTS_MODEL,
      input: "Hallo",
      voice_id: "voice-1",
      response_format: "mp3",
    });
  });

  it("uses the connection's speech model and leaves the voice out when none is chosen", async () => {
    const fetch = stubFetch(speech());
    await provider.synthesize(
      { apiKey: "key", voiceId: "", text: "Hi", model: "own-model" },
      context,
    );
    expect(jsonBody(fetch)).toEqual({ model: "own-model", input: "Hi", response_format: "mp3" });
  });

  it.each([
    ["no audio field", () => Response.json({})],
    ["audio that is not Base64", () => Response.json({ audio_data: "not base64!" })],
    ["empty audio", () => Response.json({ audio_data: "" })],
    ["a body that is not JSON", () => new Response("<html>")],
  ])("refuses %s", async (_name, answer) => {
    stubFetch(answer);
    await expect(
      provider.synthesize({ apiKey: "key", voiceId: "v", text: "Hi" }, context),
    ).rejects.toThrow();
  });

  it("refuses a reply larger than the audio limit", async () => {
    stubFetch(
      () => new Response("{}", { headers: { "content-length": String(64 * 1024 * 1024) } }),
    );
    await expect(
      provider.synthesize({ apiKey: "key", voiceId: "v", text: "Hi" }, context),
    ).rejects.toThrow(/too large/i);
  });

  it("maps 401, 402 and 429 to what the person can fix", async () => {
    stubFetch(() => Response.json({ message: "Unauthorized" }, { status: 401 }));
    const rejected = await provider
      .synthesize({ apiKey: "key", voiceId: "v", text: "Hi" }, context)
      .catch((error: unknown) => error);
    expect(rejected).toBeInstanceOf(VoiceAccountError);
    expect(rejected).toMatchObject({ code: "VOICE_KEY_REJECTED" });

    stubFetch(() => Response.json({ message: "Insufficient credit" }, { status: 402 }));
    const broke = await provider
      .synthesize({ apiKey: "key", voiceId: "v", text: "Hi" }, context)
      .catch((error: unknown) => error);
    expect(broke).toMatchObject({ code: "VOICE_OUT_OF_CREDIT" });

    stubFetch(() => Response.json({ message: "Rate limit exceeded" }, { status: 429 }));
    const limited = await provider
      .transcribe({ apiKey: "key", audio: MP3, mimeType: "audio/mpeg" }, context)
      .catch((error: unknown) => error);
    expect(limited).toBeInstanceOf(Error);
    expect(limited).not.toBeInstanceOf(VoiceAccountError);
    expect((limited as Error).message).toMatch(/rate limit/i);
  });

  it("treats a server error as an outage", async () => {
    stubFetch(() => Response.json({ message: "boom" }, { status: 503 }));
    await expect(
      provider.synthesize({ apiKey: "key", voiceId: "v", text: "Hi" }, context),
    ).rejects.toBeInstanceOf(VoiceProviderUnavailableError);
  });

  it("uploads the recording and reports the billed seconds", async () => {
    const fetch = stubFetch(() =>
      Response.json({ text: " Hallo Welt ", language: "de", usage: { prompt_audio_seconds: 7 } }),
    );
    const result = await provider.transcribe(
      { apiKey: "key", audio: MP3, mimeType: "audio/webm;codecs=opus", language: "de-DE" },
      context,
    );
    expect(result).toEqual({
      text: "Hallo Welt",
      usage: { model: MISTRAL_STT_MODEL, unit: "seconds", units: 7 },
    });
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe("https://api.mistral.ai/v1/audio/transcriptions");
    const form = init?.body as FormData;
    expect(form.get("model")).toBe(MISTRAL_STT_MODEL);
    expect(form.get("language")).toBe("de");
    expect((form.get("file") as File).name).toBe("speech.webm");
  });

  it("leaves usage out when Mistral reports no seconds, and sends no unknown language", async () => {
    const fetch = stubFetch(() =>
      Response.json({ text: "ok", usage: { prompt_audio_seconds: null } }),
    );
    const result = await provider.transcribe(
      { apiKey: "key", audio: MP3, mimeType: "audio/mpeg", language: "auto", model: "m" },
      context,
    );
    expect(result).toEqual({ text: "ok" });
    const form = fetch.mock.calls[0]![1]?.body as FormData;
    expect(form.has("language")).toBe(false);
    expect(form.get("model")).toBe("m");
  });

  it("lists voices across pages, once each, with their languages", async () => {
    const fetch = stubFetch(
      () =>
        Response.json({
          data: [
            { id: "a", name: "Sarah", languages: ["en"] },
            { id: "b", name: " ", languages: [] },
            { name: "no id" },
          ],
          next_page_token: "next",
        }),
      () =>
        Response.json({
          data: [
            { id: "a", name: "dup" },
            { id: "c", name: "Lena" },
          ],
          next_page_token: null,
        }),
    );
    expect(await provider.listVoices("key", context)).toEqual([
      { id: "a", label: "Sarah", description: "en" },
      { id: "b", label: "b" },
      { id: "c", label: "Lena" },
    ]);
    const second = new URL(String(fetch.mock.calls[1]![0]));
    expect(second.pathname).toBe("/v2/audio/voices");
    expect(second.searchParams.get("page_token")).toBe("next");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("stops listing after a fixed number of pages", async () => {
    const fetch = stubFetch(() => Response.json({ data: [], next_page_token: "again" }));
    await provider.listVoices("key", context);
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it("fails listing voices with the provider's reason", async () => {
    stubFetch(() => Response.json({ message: "Unauthorized" }, { status: 401 }));
    await expect(provider.listVoices("key", context)).rejects.toBeInstanceOf(VoiceAccountError);
  });

  it("keeps a huge voice id out and shortens a huge name", async () => {
    stubFetch(() =>
      Response.json({
        data: [
          { id: "x".repeat(500_000), name: "big" },
          { id: "has space", name: "bad characters" },
          { id: "ok:1.v-2_x", name: "n".repeat(500_000) },
        ],
      }),
    );
    const voices = await provider.listVoices("key", context);
    expect(voices.map((voice) => voice.id)).toEqual(["ok:1.v-2_x"]);
    expect(voices[0]!.label).toHaveLength(120);
  });

  it("ignores a page token that is too long or not text", async () => {
    const fetch = stubFetch(() =>
      Response.json({ data: [{ id: "a" }], next_page_token: "t".repeat(100_000) }),
    );
    expect(await provider.listVoices("key", context)).toEqual([{ id: "a", label: "a" }]);
    expect(fetch).toHaveBeenCalledTimes(1);
    stubFetch(() => Response.json({ data: "nope", next_page_token: 5 }));
    expect(await provider.listVoices("key", context)).toEqual([]);
  });

  it("leaves billed seconds out when they are negative, not a number or longer than any upload", async () => {
    for (const seconds of [-1, 1e12, 4 * 60 * 60 + 1, "9", Number.NaN]) {
      stubFetch(() => Response.json({ text: "ok", usage: { prompt_audio_seconds: seconds } }));
      const result = await provider.transcribe(
        { apiKey: "key", audio: MP3, mimeType: "audio/mpeg" },
        context,
      );
      expect(result).toEqual({ text: "ok" });
    }
    stubFetch(() => Response.json({ text: "ok", usage: { prompt_audio_seconds: 12.5 } }));
    const kept = await provider.transcribe(
      { apiKey: "key", audio: MP3, mimeType: "audio/mpeg" },
      context,
    );
    expect(kept.usage?.units).toBe(12.5);
  });

  it("turns a speech reply without Base64 audio into a playable-audio error", async () => {
    for (const reply of [{}, { audio_data: 5 }, { audio_data: "no base64!" }, { audio_data: "" }]) {
      stubFetch(() => Response.json(reply));
      await expect(
        provider.synthesize({ apiKey: "key", voiceId: "v", text: "Hi" }, context),
      ).rejects.toThrow(/can't be played/);
    }
  });
});
