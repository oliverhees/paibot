<!-- Based on docs/models.md (Apache-2.0), modified for PaiBot. -->

# Models

[Deutsch](./de-DE/models.md)

Choose which AI models your bots think with, using your own subscription, your own API key, or a
model you run yourself.

## Connect a provider

Open **Settings → Models**. Under **Add provider**, pick a provider and connect it:

- **Sign in with ChatGPT** to use an eligible plan's Codex allowance.
- **Connect API key** for OpenAI, Anthropic, Google, OpenRouter, Cortecs and many others.
- **OpenAI-compatible server URL** for a model you host yourself, such as Ollama or vLLM on your own
  machine, or a remote gateway that serves the OpenAI API (for example
  `https://gateway.example.com/v1` with the gateway's API key). Paste the address and its models
  are found automatically; choose one. If none are found, choose **Try again**. Under
  **Advanced** you can set the protocol and custom headers. After you connect, open the model
  under the provider to set its **Context limit**, **Supports images** and **Supports thinking**.

![Settings, Models, with the list of providers to add](assets/screenshots/en/models-add-provider.webp)

For project-scoped connections, enter the **Project ID** and **Region** alongside the API key.
Use the region where your model is available; the form starts with `global`. These settings
belong to each connection and are used both when checking the key and when running a bot.

### Cortecs

Cortecs routes your requests to model providers. Create an API key in your Cortecs account, choose
**Cortecs** under **Add provider** and paste the key. PaiBot lists the models it bundles; if your
key can reach more, they are found when you connect.

- **Zero data retention** asks Cortecs to use only providers that keep no prompts or replies. PaiBot
  sends it with every request of this connection. If the **Allow overwrite** setting of your Cortecs
  project is off, Cortecs applies the project's own settings and ignores what a request asks for;
  turn it on there if the switch in PaiBot should decide.
- **Model fallback is off.** PaiBot asks for it to be off on every request, so the model you pick
  is the model that answers, and the one the costs are counted for. This holds only if **Allow
  overwrite** is on in your Cortecs project. If it is off, the project's own settings apply: turn
  model fallback off and zero data retention on there. A model that is down fails the request, so
  add a fallback model in PaiBot (see below) if you want a backup.
- **Use an inference key.** A Cortecs management key, which can manage your account, is refused
  when you connect. Create a normal API key for inference.
- **Costs** are shown in US dollars, including Cortecs' routing fee, as Cortecs reports them with
  each answer.
- PaiBot can only check that the key exists. Whether your Cortecs account has credit is shown on a
  request, not when you connect.

Connected providers are listed under **Providers** and are available in every [space](./spaces.md).
You can connect the same provider more than once; the bot model picker lists each connection's
models separately and runs the bot on the connection you pick.

Have a ChatGPT, Claude, OpenCode, or other plan? See [Model subscriptions](./model-subscriptions.md)
for connection options, separate API billing, and provider restrictions.

## Main model and fallbacks

**Main model** is what every bot uses unless you choose otherwise. Choose **Add fallback** to list
backup models; if the main model fails or hits a limit, the bot moves to the next one. **Move up**
and **Move down** set the order.

![Settings, Models, with the main model and fallbacks](assets/screenshots/en/models-main-and-fallbacks.webp)

Each model has a **Thinking** level, from **Minimal** to **Max**. Higher thinking is slower and
costs more, and helps on hard, multi-step work.

## Approval model

**Approval model** is the model that checks bot actions when approvals are set to **Auto**. A fast,
inexpensive model works well here. See [Approvals](./approvals.md).

## Per bot and per routine

To give one bot a different model, open its settings, expand **Settings** (**Advanced** on
mobile), and choose its **Model** and **Thinking**. A [routine](./routines.md) can also have its own
model, for example a cheaper one for a simple daily check.

> [!TIP]
> Bots that use the computer's screen need a model that can read images. Models that can't are
> marked **Can't read images** in the picker.

## Usage

On web and desktop, **Settings → Usage** shows runs, tokens and cost by model, plus remaining
allowance and reset times for connected ChatGPT and Claude subscriptions (with a refresh button per
connection). On mobile, **Settings** shows a **Usage** summary and subscription allowances under
**Account**. For a breakdown by model, type `/` at the start of a draft
in a bot chat and choose **Settings: Usage**.

![Settings, Usage, with runs, tokens and cost by model](assets/screenshots/en/models-usage.webp)

## Compatible server wire protocol

OpenAI-compatible connections default to Chat Completions. For an endpoint that serves another
protocol, the shared `models/connect` RPC accepts `apiProtocol: "responses"` (OpenAI Responses API)
or `apiProtocol: "anthropic-messages"` (Anthropic Messages API) alongside `provider:
"openai-compatible"`, `baseUrl`, and `modelId`. Use `apiProtocol: "chat-completions"` to switch back.
The settings screens offer the same choice as **Protocol** when a custom server URL is connected.
This optional API setting applies to one saved connection; it does not change other connections or
require an environment variable. Changing the base URL through the API without specifying a protocol
resets it to Chat Completions.
Anthropic Messages reads the key with Anthropic's own headers and posts to `/v1/messages`, so the
base URL stays the server root, with or without `/v1`. The same private-endpoint opt-in, HTTPS,
redirect and custom-header checks apply to every protocol.
