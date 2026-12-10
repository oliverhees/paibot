# What's new

What changes for you in PaiBot. The newest change comes first.

## Update of 10.12.2026

- **Several accounts at once.** Stay signed in to up to ten accounts and switch between accounts and saved servers from the account menu, or from the inbox menu on your phone. [Your account](./account.md)
- **Private chats per member.** A bot in a shared Space can keep its own chat, memory and computer for each member. [Spaces](./spaces.md)
- **Space rules.** Space owners can lock one model for every bot, stop members from creating bots, and limit apps, MCP servers and capabilities. [Spaces](./spaces.md)
- **Approval rules from the chat.** A bot suggests a rule on a card, and nothing changes until you choose **Apply now**. In **Auto**, web fetches are reviewed instead of asking about every new site. [Approvals](./approvals.md)
- **Subscription allowances at a glance.** **Settings → Usage** shows how much of your connected ChatGPT and Claude subscriptions is left and when it resets. [Your account](./account.md)
- **Pages with live data.** A page a bot builds can show data from your connected apps, such as mail or calendar, and refreshes on its own. [Pages](./pages.md)
- **Several accounts per MCP server.** **Add account** connects, for example, a personal and a work account. [Integrations](./integrations.md)
- **New Labs features.** In **Settings → Labs**: CRM (lists you and your bots keep), Calendar, and Mail for your bots' email.
- **New languages:** Arabic and Indonesian.
- **For operators:** about 60 popular MCP servers connect in one step; reset a password without email with `node dist/cli/admin.js account password-reset`; a credential proxy for bot shells; run PaiBot as separate services. [Self-hosting](./self-host.md)
- **Security:** the web framework and the sign-in library are updated to patched releases; memory tools hide protected values; MCP tool results can no longer pass as PaiBot's own results.

## First public version (December 2026)

- **Desktop: first start on Mac and Windows.** The Mac and Windows downloads are not code signed. A new page shows how to open them past the system warning and how updates differ. [First start of the desktop app](./desktop-first-start.md)
- **Mistral as a voice provider.** Read-aloud and dictation can use Mistral's Voxtral models. If Mistral is connected in **Models**, leave the key empty to reuse it. [Voice and calls](./voice-and-calls.md)
- **PaiBot in German and English.** Pick your language under **Settings → General**. The docs are also available in German. [Your account](./account.md)
- **Bots look things up in the docs.** Ask a bot about PaiBot and it searches the bundled docs and names the page its answer comes from. [Answers from the docs](./docs-lookup.md)
- **Pages next to the chat.** A page a bot builds opens in a panel beside the chat, so you can keep asking for changes while you read. [Pages](./pages.md)
- **Approvals in your language.** Approval cards, and the tool names in your rules, appear in the language of the app. [Approvals](./approvals.md)
- **Receipts for the activity log.** The activity log shows whether the chain of receipts holds, and the operator can export it and check the file with one command. This stays off until the operator sets it up. [Receipts for the activity log](./audit-receipts.md)
- **Desktop: choose your server on first start.** Pick **This computer** or **Existing instance**. [Desktop app](./desktop-app.md)
- **New model provider: Cortecs.** Connect a Cortecs API key under **Settings → Models**. Zero data retention is available, and model fallback stays off. [Models](./models.md)
- **Composio is off by default.** The managed app catalog of this US service only runs if you switch it on. [Integrations](./self-host-integrations.md)

## Update of December 6, 2026

- **Export a chat as Markdown, now on mobile too.** Questions, cards and other chat blocks are included in the file.
- **Escape closes** open pages and side panels next to the chat.
- **Bots can make phone calls for you**, for example to call a business. This stays off until the operator sets up telephony.
- **Logins from a password manager** can now be filled by any bot, not only a dedicated login bot. The other checks stay the same.
- **Watches for MCP events** can be created and edited from the chat.
- **New languages:** Ukrainian and Italian.
- **Connect Telegram:** messaging settings open Telegram with the link code.
- **For operators:** limits for the number of API keys and for requests per minute are configurable. The server image now includes system certificates.
- **Security:** two libraries raised to releases with security fixes. PaiBot already had these fixes.

## Update of December 5, 2026

- **Export a chat as a Markdown file** from its menu in the sidebar.
- **Preview attached images full size** before sending.
- **Pin messages** in a chat.
- **Export several bots at once** and import them again from one `.zip` file.
- **New bot in a chosen Space:** the new bot form asks for the Space.
- **Desktop:** recent bots in the macOS menu bar.
- **MCP servers:** choose which tools need approval before a bot first uses them. Admins can set a default OAuth client.
- **For operators:** create the first account from a setup link.

## Update of December 2, 2026

- **Desktop:** unread chats and Quick Ask in the tray.
- **Computers:** wake a computer your bot is waiting for you to take over. Set the cloud computer size once for the account, with a per-Space override.
- **For operators:** pause and resume a Space, move Spaces with their members between installs.
