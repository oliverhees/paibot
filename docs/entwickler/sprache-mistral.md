<!-- PaiBot: own page. -->

# Voice provider Mistral (Voxtral): developer notes

Code: `packages/adapters/src/providers/voice/mistral/mistral-voice.ts`. Entry in
`packages/adapters/src/voice/voice-providers.ts` under the id `mistral`.

## Purpose and decision

Mistral is a voice provider that speaks and transcribes. Its id equals the model provider id
`mistral`, and the catalog sets `modelConnection: true`, so the key of the account's Mistral model
connection is reused (`voice-model-connection.ts`, `resolveVoiceKey`). A model connection with zero
data retention is never borrowed. The catalog carries no "EU" label; what Mistral does with the
data is for its own terms to say.

## Interfaces

| Operation  | Request                                                                             | Notes                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| verify     | `GET https://api.mistral.ai/v1/models`                                              | Bearer key                                                                                                  |
| listVoices | `GET /v2/audio/voices?page_size=100[&page_token=...]`                               | Cursor paging, at most 5 pages; `freeformVoice` lets a voice ID be typed                                    |
| synthesize | `POST /v1/audio/speech` with `model`, `input`, `voice_id`, `response_format: "mp3"` | The reply is JSON `{ "audio_data": "<Base64>" }`, decoded to MP3; the whole body is capped like other audio |
| transcribe | `POST /v1/audio/transcriptions`, multipart `model`, `file`, `language`              | Usage from `usage.prompt_audio_seconds`, unit seconds                                                       |

The voices list uses `GET /v2/audio/voices`, not `/v1/audio/voices`. Mistral's reference marks the
v1 route as replaced: "Use GET /v2/audio/voices instead"
(https://docs.mistral.ai/api/endpoint/audio/voices, read 09.12.2026). The build plan named v1, so this
deviates from it on purpose; the v2 route itself has not been called with a real key.

Default models are the constants `MISTRAL_TTS_MODEL` and `MISTRAL_STT_MODEL`; a connection's speech
model overrides the speech one.

## Data model

There is none of its own: the key lives in the voice credential like any other provider's.

## Security

The key travels only as a Bearer header to `api.mistral.ai`. Errors go through `voiceRequestError`
(401 and 403 are a rejected key, 402 is spent credit, 429 is a rate limit, 5xx is an outage); the
provider's own text for a 5xx stays in the error cause.

Replies are read with Zod. A voice entry needs an ID matching `^[A-Za-z0-9._:-]{1,120}$`, other
entries are skipped; the name is shortened to 120 characters; a `next_page_token` over 2048
characters ends the paging. Billed seconds (`prompt_audio_seconds`) must be a finite number from 0 to
4 hours; anything else is returned without usage, so nothing is billed from it.

The speech reply is size-capped before it is decoded: the whole JSON body may be at most 16 MiB, so
the real limit for the audio is about 12 MiB (Base64 is a third larger). The audio is decoded once,
without a copy, and there is no second size check after decoding because it could never trigger.

## Tests

`mistral-voice.test.ts` (request shape, Base64 decoding, errors, usage, paging, oversized IDs and tokens, implausible seconds),
`voice-conformance.test.ts` (offline fixture), `voice-model-connection.test.ts` (borrowing the
Mistral model connection), `voice-factory.test.ts` (catalog order).

## Known limits

- Not yet tried with a real key: the voices list, the exact transcription model id, German voices.
- Mistral documents no audio formats for file transcription. Whether the browser's `audio/webm`
  is accepted is not verified.
- The audio page names the transcription model `voxtral-mini-transcribe-3-0` but its code examples
  use `voxtral-mini-transcribe-3`; the constant follows the model table.
- The TTS reply has no streaming mode here; the whole clip is generated before playback.
