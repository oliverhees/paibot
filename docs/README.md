<!-- PaiBot: index of the English docs. -->

# PaiBot docs

[Deutsch](./de-DE/README.md)

One page per topic. Pages for people using PaiBot come first, then pages for operators who run their own
installation, then pages for developers.

## Getting started

- [Getting started](getting-started.md): start your first bot, connect apps, set a schedule and decide what it may do alone.
- [Account](account.md): sign-in, settings, organizations, usage and your data.
- [Desktop app](desktop-app.md): the app for Mac, Windows and Linux that can also work on your own computer.
- [First start of the desktop app](desktop-first-start.md): open the Mac and Windows downloads past the system warning, and how updates differ.
- [Mobile app](mobile-app.md): chat with your bots from your phone, answer questions and take calls.
- [Import an agent](import-an-agent.md): bring an assistant from OpenClaw, Hermes, Grok Bot, ChatGPT or PaiBot over as a new bot.
- [Troubleshooting](troubleshooting.md): causes and steps for errors PaiBot shows with a "Troubleshooting" link.
- [Answers from the docs](docs-lookup.md): bots look questions about PaiBot up in these docs and name the page.

## Bots and chats

- [Bots and chats](bots-and-chats.md): create bots, chat with them and change their settings.
- [Spaces](spaces.md): separate workspaces with their own bots, chats, memory and computer.
- [Groups and teamwork](groups.md): several bots in one chat, and handing work between bots.
- [Bots that manage bots](fleet-management.md): let one bot create groups, sort the sidebar and change your other bots.
- [Tool activity](tool-activity.md): the cards that show what a bot did while it answered.
- [Chat apps](messaging-apps.md): reach your bots from Teams, Slack, Telegram, WhatsApp, iMessage, SMS or Feishu/Lark.
- [Voice and calls](voice-and-calls.md): talk instead of typing, have answers read aloud and call your bots.
- [Meetings](meetings.md): send a bot into a Zoom, Google Meet or Microsoft Teams meeting.
- [Memory](memory.md): what bots remember and how you read, download or delete it.
- [Approvals](approvals.md): decide what a bot may do without asking.
- [The bot's computer](computer.md): the browser, terminal, files and desktop each bot works with.
- [Models](models.md): which subscription, API key or own model your bots think with.
- [Model subscriptions](model-subscriptions.md): which AI plans connect to PaiBot and which do not.

## Tools

- [Skills](skills.md): written know-how a bot follows for a task.
- [Routines](routines.md): prompts a bot runs by itself on a schedule, on a change or when called.
- [Pages](pages.md): dashboards, reports and status boards a bot builds as a page.
- [Ticket board](board.md): a shared list of tickets you and your bots work on.
- [Connect apps](integrations.md): Gmail, Slack, Notion, GitHub and more apps, MCP servers and plugins.
- [Connect apps (PaiBot)](paibot-apps-anbinden.md): how PaiBot connects apps over MCP without a middleman.
- [Reusable credentials](bot-secrets.md): keys and passwords a bot asks for once and reuses.
- [API, MCP and CLI](bot-api.md): give your bots work from scripts and other agents.

## Self-hosting

- [Self-hosting PaiBot](self-host.md): install with Docker Compose, requirements and a guide to the other pages.
- [Configuration](self-host-configuration.md): environment variables, database roles and settings of the installation.
- [Secrets checklist](self-host-secrets.md): required and optional credentials for a deploy.
- [Sign-in and accounts](self-host-accounts.md): who may sign up and how people sign in.
- [Models](self-host-models.md): default model, local and OpenAI-compatible servers, media and voice.
- [Tools and integrations](self-host-integrations.md): web search, memory, MCP servers, apps, messaging and payments.
- [Computer providers](self-host-sandbox-providers.md): where bots' computers run.
- [Docker computers](self-host-docker-computers.md): limits, network and shared folders for local Docker computers.
- [Run PaiBot and its computers on k3s](self-host-kubernetes.md): a Kubernetes installation.
- [Storage and encryption](self-host-storage.md): where files and bot home folders live and how they are encrypted.
- [Content encryption at rest](content-encryption.md): how user content is encrypted before it is stored.
- [Production deployment](self-host-production.md): a public server with automatic HTTPS and deploys without downtime.
- [Backup and restore](self-host-backups.md): back up the database and data and restore a point in time.
- [Upgrading](self-host-upgrading.md): move to a new release and use the updater.
- [Restricted networks](self-host-restricted-network.md): mirrors and copied files when GitHub or registries are blocked.
- [Webhooks on a private network](self-host-webhooks.md): receive webhooks when the installation is not public.
- [Logs and monitoring](self-host-observability.md): logs, errors, traces, analytics and alerts.
- [Audit log](self-host-audit-log.md): who did what in each organization.
- [Audit receipts](audit-receipts.md): record actions tamper-evidently, export and verify them.
- [Apps and clients](self-host-clients.md): connect the mobile and desktop apps to your server.
- [Bot email addresses](self-host-inbound-email.md): give each bot its own email address.
- [Meeting bots](self-host-meetings.md): set up bots that join meetings.
- [Phone calls](self-host-phone-calls.md): let bots phone businesses for their users, with Twilio and limits.
- [Moving Spaces between installs](self-host-space-transfer.md): copy a Space to another installation.
- [External credential providers](external-credentials.md): fill website logins from a password manager.
- [Optional Infisical secret storage](infisical-secrets.md): keep vault entries in Infisical.
- [This computer on a Mac without Docker](desktop-mac-without-docker.md): the desktop app's own computer on Apple Silicon.
- [Wuying cloud computers](wuying-computers.md): use a Wuying Windows cloud computer as a bot's computer.

## Developers

- [Prompts and tool definitions](prompts.md): where model instructions and tool descriptions live in the code.
- [Build a plugin](build-a-plugin.md): host your tools and describe the connection in two JSON files.
- [Computer runtime](computer-runtime.md): how the agent runtime and the computer runtime are kept apart.
- [Run dispatch and response timing](run-execution.md): where a run starts and what it waits for.
- [Desktop performance benchmarks](performance.md): how the desktop renderer is measured.
- [Agent verification](agent-verification.md): test layers from scripted regressions to real-model quality and live flows.
- [Conversation context and model eval tasks](context-and-evals-tasks.md)
- [Settings from chat, product help, and lazy tool loading](settings-from-chat-tasks.md)
- [Voice provider Mistral (Voxtral)](entwickler/sprache-mistral.md): how speech and transcription with Mistral are built.
- [Model provider Cortecs](entwickler/modell-cortecs.md): how the Cortecs model provider is built.
- [System emails](entwickler/system-mails.md): how the shared email layout, the greeting and the sender name are built.
- [Desktop without code signature](entwickler/desktop-ohne-signatur.md): how the unsigned Mac and Windows release, its update check and the guard are built.
