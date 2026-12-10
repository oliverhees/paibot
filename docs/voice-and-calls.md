<!-- Based on docs/voice-and-calls.md (Apache-2.0), modified for PaiBot. -->

# Voice and calls

[Deutsch](./de-DE/voice-and-calls.md)

Talk to your bots instead of typing, have them read replies aloud, or call them.

## Set up a voice provider

Your server may supply a default voice connection. To use your own, open **Settings → Voice**,
pick a **Provider** and add its **API key**:

- **ElevenLabs**, **OpenAI**, **Fish Audio** and **xAI** can speak and transcribe. If xAI is
  connected in **Models**, with a SuperGrok or X Premium sign-in or a key, leave the **API key**
  empty to use that connection.
- **OpenRouter** speaks and transcribes with models from many providers. If OpenRouter is
  connected in **Models**, leave the **API key** empty to use that connection. **Speech model**
  suggests the models OpenRouter lists, and each model has its own voices. A model that returns
  only raw audio is converted to WAV, so it still plays. Speech is billed on your OpenRouter
  account; PaiBot does not track that spend.
- **Mistral** speaks and transcribes with Mistral's Voxtral models. If Mistral is connected in
  **Models**, leave the **API key** empty to use that connection. A Mistral connection that keeps
  zero data retention is not borrowed, because voice requests can't enforce it; add a separate key
  instead. Mistral lists its voices, and you can also type a voice ID. Whether a voice speaks
  German depends on the voice. Speech and transcription are billed on your Mistral account;
  PaiBot does not track that spend. Mistral's data terms apply: check the processing location and
  the training setting in your Mistral account. Whether Mistral accepts dictation recorded in the
  browser is not confirmed yet.
- **Cartesia** speaks only.
- **Self-hosted** uses your own OpenAI-compatible speech server, such as Kokoro or Whisper. Enter its
  **Server URL**. If another server transcribes, enter it as **Transcription server URL**, with its own
  **Transcription API key** if it needs one.
- **macOS** uses the voices installed on the Mac running your server, with no key. It appears only
  when the server runs on a Mac.

Then choose a **Voice**, and use **Hear a sample** to check it. **Speech model** and
**Transcription model** let you pick the provider's models.

![Settings, Voice, with the provider and the API key field](assets/screenshots/en/voice-and-calls-provider.webp)

Voice settings apply to every [space](./spaces.md). A space can customize them in its settings.

### Voice included in your plan

<!-- PaiBot: own section. -->
<!-- not checked: image missing (voice-and-calls-hosted), needs a deployment with a speech catalog -->

If your server offers voice with a credit plan, you can speak and listen without a key of your own.
It is available while your organization has an active credit plan. Without one, or with your own
key, **Settings → Voice** works as described above, and a voice you connect yourself always takes
precedence over the included one.

- **What you see:** **Settings → Voice** shows **Voice included in your plan** with the provider
  name your server uses for it (by default **PaiBot Router**) and the name of the voice. Only the
  people who run the server also see the service behind it.
- **On by default:** Included voice is on from the start. You do not need a key of your own. If you
  would rather use your own provider, open **Connect your own provider (optional)** below the notice
  and connect it; that voice then takes precedence. The provider choice stays folded until you open
  it, so the page does not look as if a key were missing.
- **What it costs:** Speaking, listening and calls draw on a voice allowance of 20 % of your monthly
  plan price, per billing period. When it is used up, included voice stops until the next period;
  your own key keeps working. The allowance is part of your plan: it does not reduce your credit.
- **Where you see what you used:** **Settings → Usage** shows **Speech (included in your plan)**:
  the amount used of the amount allowed this period (for example "€0.01 of €6.00 used"), the seconds
  of speech recognized and the characters spoken. The section appears only if your account has
  included voice. It names no provider and no model.
- **Your consent:** The first time included voice would send your text or recordings anywhere, PaiBot
  asks you to review the data sharing. The dialog names the service that receives the data, says
  which provider it forwards to when the server has recorded that, and links to the privacy
  policy. Nothing is sent before you agree.
- **Limits:** You choose from the voices the server offers. You cannot connect your own
  self-hosted voice server to the address the server uses for included voice. The notice and the
  folded provider choice are in the web app and in the mobile voice settings; the usage section is in
  the web app only. The mobile notice therefore says to look under Settings → Usage in the web app.

## Talk instead of typing

On web and desktop, hold the microphone in the composer and speak; release to send. Slide up to
lock recording so you don't have to keep holding.

On mobile, tap the microphone to dictate into the message box. Tap **Stop dictating** to finish,
then review or send the text.

## Hear replies

- To hear one reply, choose **Speak this reply** on the message.
- To hear every reply from a bot, open its settings, expand **Advanced**, and turn on
  **Read replies aloud**. The **Voice** next to it overrides your default voice for that bot.

<!-- not verified: no screenshot (voice-and-calls-read-aloud), needs a voice provider with a key -->

## Call a bot

On web and desktop, choose **Call** at the top of the chat. On mobile, open a one-to-one bot chat
and tap the waveform **Call** button beside the empty message box. **Send** appears there instead
when there's something to send. During a call you can
**Mute**, open the **Transcript**, minimize the call and keep using the app, or **Hang up**. The
transcript stays in the chat afterwards.

<!-- not verified: no screenshot (voice-and-calls-call), needs a voice provider with a key -->

To switch languages during a call, turn on **Detect call language automatically** in
**Settings → Voice**. This setting applies on this device, to a call in progress from your next
turn. It uses the configured transcription provider instead of the device or browser recognizer
and asks before sharing audio. Supported languages and any charges depend on the provider.

Bots can call you too: ask "call me at 5 to go over the day", or a bot may call when you've missed
the same reminder several times. You'll see that the bot is calling you; answer or **Decline**. A
missed call shows **Call back** in the chat.

## Have a bot phone a business

When phone calls are enabled on your server, a bot can phone US and Canadian businesses on your
behalf: navigating menus, waiting on hold and speaking through your voice connection. Every call
asks for your approval first and shows a live transcript card in the chat where you can message
the bot while it's on the line. See [Phone calls](./self-host-phone-calls.md) for server setup.

## On mobile

Choose **Device voice** in a bot's settings to have the phone read its replies. Automatic call
language still uses the configured provider to transcribe your microphone audio.

During calls, the microphone stays closed while the bot speaks and reopens after a short pause to
avoid picking up the reply from the speaker. When the app is in English, on-device speech
recognition follows the phone's preferred language. To use Portuguese recognition on a phone
set to English, choose **Português (Brasil)** in **Settings → General → Language**.

On Android, a call keeps going with the screen off.

On Apple Watch, you can speak to a bot from any chat, or assign the **Talk to Bot** shortcut to
the Action button on Apple Watch Ultra to open a chosen bot and start listening.

## Join a meeting

Open **Meetings** in a bot chat to send the bot to Zoom, Google Meet, or a Microsoft Teams work meeting and get a speaker-labeled transcript. See [Meetings](./meetings.md) to join a call, find the transcript, and ask about it.
