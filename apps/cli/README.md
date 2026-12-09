# PaiBot CLI

Chat with your [PaiBot](https://paibot.de) bots and delegate tasks from a terminal or script.

## Install

Requires Node.js 24 or later.

```sh
npm install --global @paibot/cli
```

## Connect to PaiBot

In PaiBot, open **Settings → API keys** and create a key. Run `paibot login`
and enter your PaiBot server URL and API key when prompted.

```sh
paibot login
paibot bots
```

## Chat and delegate tasks

Use a bot's exact name or the ID shown by `paibot bots`. The examples use a bot
named `Research`.

```sh
paibot chat Research "Summarize this week's release notes"
paibot task create Research "Compare these three vendors and report back"
paibot task get TASK_ID
paibot task wait TASK_ID
paibot task send TASK_ID "Include pricing in the comparison"
```

Replace `TASK_ID` with the ID printed by `paibot task create`. Add `--wait` to
`task create` or `task send` to wait in the same command. Add `--json` to bot,
chat, or task commands for machine-readable output. For scripts, set
`PAIBOT_URL` and `PAIBOT_API_KEY` to override the saved login.

Run `paibot --help` for command options. See the
[PaiBot API documentation](https://github.com/oliverhees/paibot/blob/main/docs/bot-api.md)
for more on authentication, tasks, and callbacks.
