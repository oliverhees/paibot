<!-- Based on docs/getting-started.md (Apache-2.0), modified for PaiBot. -->

# Getting started

[Deutsch](./de-DE/getting-started.md)

PaiBot gives you AI bots that each do a job for you. Each one has its own conversations, memory,
routines, and computer, and you can reach it from the web, desktop, and mobile apps.

## Start with your first bot

1. Run your own instance with the [self-hosting guide](./self-host.md), then sign in there.
   ![The sign-up form with name, email and password](assets/screenshots/en/getting-started-sign-up.webp)
   <!-- PaiBot: the model step and its two images are added from the web app. -->
   A new account then asks you to connect a model. Pick a provider and fill in what it asks for.
   <!-- not verified: whether this step also shows when the installation already has a default model -->
   ![Connect a model, with an OpenAI-compatible server and a model ID](assets/screenshots/en/getting-started-connect-model.webp)
2. When you set up a new account, PaiBot creates your first bot, **Pai**. On the web and
   desktop, Pai's chat opens automatically. On mobile, tap **Pai** in the bot list. If
   there isn't a bot in your current space, choose **New bot**.
   ![Pai's chat right after sign-up, with Pai in the sidebar](assets/screenshots/en/getting-started-first-bot.webp)
3. Tell the bot its job in plain words. It asks for anything else it needs.

More in [Bots and chats](./bots-and-chats.md).

## Connect your apps

Bots work in the apps you already use, such as Gmail, Slack, Notion and GitHub. Ask a bot to
connect one and approve the sign-in it sends you. See [Connect apps](./integrations.md).

<!-- omitted: "1,400+ more" with a link to the /integrations/ catalog – the number comes from the managed app catalog (Composio), which is off by default in PaiBot -->
<!-- not verified: no screenshot (getting-started-connect-app), needs an app connection service, which is off by default -->

## Give it a schedule

Ask for a routine, such as "every weekday at 8am, summarize my inbox". The bot runs it on its own
computer and reports back in the same chat. See [Routines](./routines.md).

## Decide what it can do alone

Choose whether bots ask before acting in [Approvals](./approvals.md).

## Bring an agent you already have

Coming from OpenClaw, Hermes or another assistant? [Import it](./import-an-agent.md) as a new bot.
