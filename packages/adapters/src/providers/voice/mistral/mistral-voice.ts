// SPDX-License-Identifier: Apache-2.0
// Copyright Oliver Hees (paibot.de), 2026-12-09
import type {
  AdapterContext,
  AdapterDescriptor,
  SpeechClip,
  VoiceCapabilities,
  VoiceInfo,
  VoiceProvider,
  VoiceSynthesizeRequest,
  VoiceTranscribeRequest,
  VoiceUsage,
  VoiceVerifyResult,
} from "@paibot/adapter-kit";
import { deadlineSignal } from "@paibot/core";
import { z } from "zod";
import {
  readVoiceAudio,
  readVoiceJson,
  requireOk,
  speechUploadName,
  verifyVoiceHttpGet,
  voiceLanguageHint,
  voiceRequestError,
} from "../../../voice/voice-http.js";
import type { VoiceProviderDefinition } from "../../../voice/voice-provider-descriptor.js";

export const MISTRAL_VOICE_PROVIDER_ID = "mistral";
const API = "https://api.mistral.ai";
const PROVIDER = "Mistral";
/** Model ids as named on https://docs.mistral.ai/capabilities/audio/; Mistral renames them, so a connection can override them. */
export const MISTRAL_TTS_MODEL = "voxtral-mini-tts-3-0";
export const MISTRAL_STT_MODEL = "voxtral-mini-transcribe-3-0";
const VOICES_PAGE_SIZE = 100;
const MAX_VOICE_PAGES = 5;
const MAX_VOICE_LABEL_LENGTH = 120;
const MAX_PAGE_TOKEN_LENGTH = 2048;
/** The longest a recording can run: 8 MiB of audio at a generous 4 hours; a larger billed figure is not trusted. */
export const MAX_BILLED_SECONDS = 4 * 60 * 60;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

// Replies are read with Zod at the boundary; entries that don't fit are skipped, not trusted.
const voiceEntrySchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9._:-]{1,120}$/),
  name: z.unknown().optional(),
  languages: z.unknown().optional(),
});
const voicePageSchema = z.object({
  data: z.array(z.unknown()).optional().catch(undefined),
  next_page_token: z.string().min(1).max(MAX_PAGE_TOKEN_LENGTH).nullish().catch(undefined),
});
const speechReplySchema = z.object({ audio_data: z.string().regex(BASE64) });
const transcriptionReplySchema = z.object({
  text: z.unknown().optional(),
  usage: z
    .object({
      prompt_audio_seconds: z
        .number()
        .finite()
        .min(0)
        .max(MAX_BILLED_SECONDS)
        .nullish()
        .catch(undefined),
    })
    .nullish()
    .catch(undefined),
});

/** Speech and transcription with Mistral's Voxtral models. */
export class MistralVoiceProvider implements VoiceProvider {
  describe(): AdapterDescriptor<VoiceCapabilities> {
    return {
      id: MISTRAL_VOICE_PROVIDER_ID,
      contractVersion: "1",
      adapterVersion: "0.1.0",
      capabilities: { catalog: true, synthesize: true, transcribe: true },
    };
  }

  async verify(apiKey: string, context: AdapterContext): Promise<VoiceVerifyResult> {
    return verifyVoiceHttpGet({
      url: `${API}/v1/models`,
      headers: { authorization: `Bearer ${apiKey}` },
      signal: context.signal,
      provider: PROVIDER,
    });
  }

  /** The account's voices, one page at a time (cursor paging), up to a fixed number of pages. */
  async listVoices(apiKey: string, context: AdapterContext): Promise<VoiceInfo[]> {
    const voices: VoiceInfo[] = [];
    const seen = new Set<string>();
    let pageToken: string | undefined;
    for (let page = 0; page < MAX_VOICE_PAGES; page++) {
      const url = new URL(`${API}/v2/audio/voices`);
      url.searchParams.set("page_size", String(VOICES_PAGE_SIZE));
      if (pageToken) url.searchParams.set("page_token", pageToken);
      const res = await fetch(url, {
        headers: { authorization: `Bearer ${apiKey}` },
        signal: deadlineSignal(20_000, context.signal),
      });
      const body = await readVoiceJson(res, { requireValid: res.ok });
      if (!res.ok) throw voiceRequestError(res.status, PROVIDER, "listing voices", body);
      const parsed = voicePageSchema.safeParse(body ?? {});
      const data = parsed.success ? (parsed.data.data ?? []) : [];
      const next = parsed.success ? parsed.data.next_page_token : undefined;
      for (const entry of data) {
        const checked = voiceEntrySchema.safeParse(entry);
        if (!checked.success || seen.has(checked.data.id)) continue;
        const { id, name, languages } = checked.data;
        seen.add(id);
        const spoken = Array.isArray(languages)
          ? languages.filter((tag): tag is string => typeof tag === "string" && tag !== "")
          : [];
        voices.push({
          id,
          label: voiceLabel(name) || id,
          ...(spoken.length > 0 ? { description: spoken.join(", ") } : {}),
        });
      }
      if (!next) break;
      pageToken = next;
    }
    return voices;
  }

  async synthesize(request: VoiceSynthesizeRequest, context: AdapterContext): Promise<SpeechClip> {
    const signal = deadlineSignal(60_000, request.signal ?? context.signal);
    const res = await fetch(`${API}/v1/audio/speech`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${request.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: request.model || MISTRAL_TTS_MODEL,
        input: request.text,
        ...(request.voiceId ? { voice_id: request.voiceId } : {}),
        response_format: "mp3",
      }),
      signal,
    });
    await requireOk(res, PROVIDER, "speaking");
    const requestId = res.headers.get("x-request-id");
    // The reply is JSON with the audio as Base64, so the audio cap applies to the whole body.
    const text = new TextDecoder().decode(await readVoiceAudio(res, signal));
    let reply: unknown;
    try {
      reply = JSON.parse(text);
    } catch {
      throw new Error("Voice provider returned invalid JSON.");
    }
    const checked = speechReplySchema.safeParse(reply);
    if (!checked.success) throw new Error("Mistral returned audio that can't be played.");
    // Decoded audio is at most three quarters of the Base64 text, which readVoiceAudio already capped, so there is no second size check.
    const decoded = Buffer.from(checked.data.audio_data, "base64");
    if (decoded.byteLength === 0) throw new Error("Mistral returned audio that can't be played.");
    const bytes = new Uint8Array(decoded.buffer, decoded.byteOffset, decoded.byteLength);
    return {
      ...(requestId ? { providerRequestId: requestId } : {}),
      bytes,
      mimeType: "audio/mpeg",
    };
  }

  async transcribe(
    request: VoiceTranscribeRequest,
    context: AdapterContext,
  ): Promise<{ text: string; usage?: VoiceUsage; providerRequestId?: string }> {
    const form = new FormData();
    const model = request.model || MISTRAL_STT_MODEL;
    form.set("model", model);
    const language = voiceLanguageHint(request.language);
    if (language?.length === 2) form.set("language", language);
    form.set(
      "file",
      new Blob([new Uint8Array(request.audio)], { type: request.mimeType || "audio/webm" }),
      speechUploadName(request.mimeType),
    );
    const res = await fetch(`${API}/v1/audio/transcriptions`, {
      method: "POST",
      headers: { authorization: `Bearer ${request.apiKey}` },
      body: form,
      signal: deadlineSignal(60_000, request.signal ?? context.signal),
    });
    const body = await readVoiceJson(res, { requireValid: res.ok });
    if (!res.ok) throw voiceRequestError(res.status, PROVIDER, "transcribing", body);
    const parsed = transcriptionReplySchema.safeParse(body ?? {});
    const result = parsed.success ? parsed.data : null;
    // A figure that can't be right (negative, not a number, longer than any upload) is left out, not billed.
    const seconds = result?.usage?.prompt_audio_seconds;
    const requestId = res.headers.get("x-request-id");
    return {
      ...(requestId ? { providerRequestId: requestId } : {}),
      text: String(result?.text ?? "").trim(),
      ...(typeof seconds === "number"
        ? { usage: { model, unit: "seconds" as const, units: seconds } }
        : {}),
    };
  }
}

function voiceLabel(name: unknown): string {
  if (typeof name !== "string") return "";
  return name
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ")
    .trim()
    .slice(0, MAX_VOICE_LABEL_LENGTH);
}

export const mistralVoice: VoiceProviderDefinition = {
  transcriptionUsageUnit: () => "seconds",
  catalog: {
    name: "Mistral",
    description: "Voxtral speech and transcription. Reuse your Mistral key.",
    transcribe: true,
    speechModel: true,
    freeformVoice: true,
    modelConnection: true,
  },
  create: () => new MistralVoiceProvider(),
};
