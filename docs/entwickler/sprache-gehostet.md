<!-- PaiBot: own page. -->

# Hosted speech in a plan: developer notes

Code: `apps/api/src/voice/` (catalog, policy, consent), `apps/api/src/calls/voice.ts` (included voice,
status, connecting), `packages/adapters/src/models/ai-consent.ts` (recipient disclosure),
`packages/adapters/src/voice/voice-provider-descriptor.ts` (router profile),
`packages/contracts/src/models/voice.ts` (status).

## Purpose and decision

A deployment can offer speech to organizations with a credit plan, funded by the speech allowance
(20 % of the monthly plan price, see `docs/voice-and-calls.md`). Members see the deployment's
provider label (`MODEL_CREDIT_PROVIDER_LABEL`, by default "PaiBot Router") and the voice name. The
consent names the real recipient. Both are decisions of the maintainers: the label hides the
vendor from the product, never from the consent.

## Data model

- `DEPLOYMENT_VOICE_CONNECTIONS`: named connections with the keys. The catalog never holds a key.
- `DEPLOYMENT_VOICE_OFFERINGS`: offerings with voices, prices per direction (price above zero is
  mandatory), optional `euResidency` evidence and optional `routedTo`.
- `routedTo` names the speech provider a router forwards to. It is one of `VOICE_ROUTED_PROVIDERS`
  (today `mistral`), is rejected at startup for a connection without a router profile, and is copied
  onto the resolved policy together with `voiceLabel` (the label of the default voice).
- Operating instructions: kept by the operator outside this repository.

## Billing

Each request reserves and settles in `speech_costs`; the pricing version is
`deployment-voice:<offering id>:<version>`. Only the allowance of the organization is drawn on; the
model credit balance is not touched.

## Consent

`deploymentVoiceRecipients` builds the recipients of an included voice. For a connection with the
`cortecs` profile the recipient is:

| Field | Value |
| --- | --- |
| name | `Cortecs (https://api.cortecs.ai)`, not the generic "Self-hosted" |
| detail | `Forwards to speech providers`, plus `, currently Mistral` when `routedTo` is set |
| privacyUrl | the entry `cortecs` of the privacy URL table |

The approval key includes the profile and `routedTo`. A recipient without a profile keeps the key it
had before (a test pins that), so existing approvals stay valid; the hosted voice asks again.

Sources, read on 10.12.2026: the privacy policy of Cortecs at `https://cortecs.ai/privacy-policy`
(page "Privacy policy", dated 11 August 2026; it mentions "our routing services" but does not state
that audio is forwarded, so the consent says only what the deployment recorded); the privacy policy
of Mistral at `https://legal.mistral.ai/terms/privacy-policy` (page found by search, content shown
only in part when fetched; not yet read in full). The target "Mistral" rests on one real call, reply
header `x-cortecs-provider: mistral` made on 10.12.2026; a
router can change its choice, so `routedTo` is a record to renew, not a guarantee.

## Display

`effectiveVoiceStatus` adds `hosted` to the status when the included voice applies and the
deployment sets a label: `providerLabel`, `voiceLabel`, and `operatorProvider` only for accounts that
maintain the deployment's connections (`maintainsOperatorModelConnections`). Without a label nothing
changes. The web settings show it (`HostedVoiceNotice.tsx`, used by `VoiceSettingsOverlay.tsx`) and so do
the mobile settings (`components/models/hosted-voice-notice.tsx`, `app/(settings)/voice.tsx`). The notice says
the voice is on by default, needs no key of the member's own, can be replaced by an own provider, and shows
under Usage (on mobile: in the web app under Settings → Usage, its own message).

### The provider choice is folded

With `status.hosted` set and no connection of the member's own for the shown provider (and not "This device"
on mobile), the provider choice and key form are replaced by a fold, "Connect your own provider (optional)".
Reason: the choice preselected the first provider of the catalog (a member's `status.provider` is the
deployment's, which the member's catalog does not list) with an empty key field, so the page looked as if a key
were missing. Opening the fold shows the choice as before. `status.hosted` is only set when no own default
connection exists (`effectiveVoiceStatus`), so a member who connects one sees the normal page.

## Usage of the included speech

- **Contract:** `usage.speech` (`packages/contracts/src/billing/billing-rpc.ts`), no input, returns
  `SpeechUsage | null` (`billing/usage.ts`): `usedMicros`, `limitMicros` (null without a limit), `since`,
  `characters`, `seconds`. A cent is 10,000 micros. No provider, model or price.
- **Server:** `readSpeechUsage` (`apps/api/src/voice/speech-usage.ts`) answers null unless the deployment has
  hosted speech and `hostedSpeechAllowed` holds (the condition of `includedVoice`). `speechUsageThisPeriod`
  (`packages/db/src/speech/costs.ts`) reads the organization of the actor's own Space (never input) under
  `runAsSystem`, uses the same period as `remainingSpeechAllowance` (`speechAllowancePlan(...).since`), and
  groups `speech_costs` by unit. `usedMicros` is the sum of `accountedMicros`, so it includes reservations that
  are not yet settled, exactly what the allowance counts. Characters and seconds count only units named so.
- **Who sees it:** only the owner of the Space's organization. `readSpeechUsage` takes the caller from
  `organizationForMember` and answers `null` unless the caller is its owner **and** that organization is the
  Space's own. A member gets `null`; so does a guest of a shared Space, whose billing organization is their own
  (`organizationForMember` calls them "owner" of it), and anyone who is not in the organization. Same idea as
  `billing.computerUsage`, but with `null` instead of `FORBIDDEN`, so the page simply leaves the section out.
- **Web:** `SpeechUsageCard` in `UsageSettingsPanel`; renders nothing on null. The mobile app has no Usage page.

## Security

- Reserved host: connecting a self-hosted speech server whose address (or transcription address) is on the host
  of a provider in `PAIBOT_OPERATOR_ONLY_PROVIDERS` is refused for members, with the same error as
  for models. Operators may. Stored connections made before are not removed.
- No key, endpoint path or user info appears in a disclosure; startup errors never repeat input.

## Latency and measurement (Latenz und Messung)

A call turn has five places where time goes. Each has a number you can read; none of
them contains words, ids or audio.

| Stage | Where it is read | Name |
| --- | --- | --- |
| Quiet gap, transcript, send, first sentence, prepare, first clip, first sound | Browser console, one line per turn (see below) | `[call-latency]` |
| Server time of one speech or transcription request | Server log `voice.request`; response header `Server-Timing: voice;dur=N` on `/api/voice/speak` | `voice.total_ms` |
| Run waited in the queue; first reply text left the run | Server log `run.execution_started`, `run.first_response` | `run.queue_wait_ms`, `run.first_response_ms` |

**Browser line.** It prints in dev builds, and in any build when `localStorage["paibot.callLatency"]`
is `"1"`. One object per turn, in milliseconds, each stage measured from the one before:

| Key | Meaning |
| --- | --- |
| `transcript` | The quiet gap ran out and the recorder stopped, until the transcript is back (upload plus recognition). With Web Speech there is no upload; it is near zero. |
| `sent` | Until the server accepted the turn and returned the run. |
| `sentence` | Until the first finished sentence of the reply reached the browser: queue wait, context, the model's first token and its first sentence, and the start of the second sentence (a sentence is only taken once the next one begins). |
| `prepared` | The `voice.prepare` round trip for that sentence. |
| `rendered` | The first `/api/voice/speak` call, until the whole clip is downloaded. |
| `playing` | From the clip being ready to the player being started. |
| `total` | Quiet gap to first sound. Not the sum of the stage keys if one is missing. |

A missing key means that stage was not seen for the turn (for example `prepared` when the voice
needs no prepare). A turn that never reaches sound prints nothing and is dropped when the next one
begins. `playing` is marked when playback is asked for, not when the first audio frame is heard;
the difference is the player's start-up, not measured.

**Reading it.** `transcript` + `sent` is what the caller waits before the model starts;
`sentence` is almost all model and queue; `prepared` + `rendered` is the voice. Compare
`rendered` with the server's `voice.total_ms` for the same request: the difference is network and
download. `voice.input_size` is characters for speech and bytes for transcription;
`voice.output_size` is bytes of audio for speech and characters of transcript.

**Not measured yet:** the model's time to first token separately from the queue and context (only
the run's `first_response_ms` is logged), the gap between two clips, and the same line on the
mobile app.

**Calls only, by design.** The quiet gap that ends a call turn is 700 ms
(`CALL_ENDPOINT_SILENCE_MS`, web `dictation.ts`, mobile `dictation.ts`); dictation into the chat field
keeps 1200 ms. Risk: a caller who pauses longer than 700 ms to think is cut off. Web counts the gap in
80 ms ticks, so the effective gap is 720 ms. The first clip of a call's reply is cut after its first comma,
semicolon or dash when that head is 20 to 60 characters long and more than 11 characters follow
(`splitFirstClause`, used by the speech feed for calls only). Risk: the voice's intonation breaks at the
cut, and a short gap if the second clip takes longer to render than the first takes to play.

## Tests

`apps/api/src/voice/deployment-voice-disclosure.test.ts` (consent, catalog rule, display, reserved host),
`packages/adapters/src/models/ai-consent.test.ts`, `VoiceSettingsOverlay.test.tsx`; usage:
`packages/db/src/speech/costs-usage.test.ts`, `apps/api/src/voice/speech-usage.test.ts`,
`UsageSettingsPanel.test.tsx`, `apps/mobile/lib/voice/voice-settings-screen.test.tsx`; latency:
`call-latency.test.ts`, `voice-timing.test.ts`, `speech-text.test.ts` (`splitFirstClause`), `speech-feed.test.ts`.

## Known weaknesses

- Calls do not show the label. The mobile app has no Usage page, so the usage section is web only.
- the amount used is the sum of `accountedMicros`, after confirmation the provider's cost, and is shown next to
  characters and seconds, so the owner can work out a price per unit and narrow down the provider behind the label. Kept
  on purpose for now (provisional decision: it is the owner's own money); revisit if the provider must stay hidden.
- The usage figure counts reserved but unsettled amounts, so it can briefly exceed what is finally charged.
- The Mistral privacy page was not read in full; the Cortecs page does not mention audio.
- No screenshot of the new web notice yet.
- Existing member connections to the reserved host are not migrated.
- Related: `docs/entwickler/sprache-mistral.md`, `docs/entwickler/modell-cortecs.md`.
