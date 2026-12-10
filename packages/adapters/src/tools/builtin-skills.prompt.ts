import { buildSkillMd } from "@paibot/core";

const PAIBOT_DOCS: ReadonlyArray<readonly [topics: string, url: string]> = [
  ["Getting started, first bot, what PaiBot does", "https://paibot.de/docs.md"],
  [
    "Creating bots, chatting, bot settings, sidebar, search",
    "https://paibot.de/docs/bots-and-chats.md",
  ],
  [
    "Importing an OpenClaw, Hermes, Grok Bot or ChatGPT agent",
    "https://paibot.de/docs/import-an-agent.md",
  ],
  [
    "Connecting apps and integrations (Gmail, GitHub, MCP tools)",
    "https://paibot.de/docs/integrations.md",
  ],
  ["Slack, Telegram, WhatsApp and other chat apps", "https://paibot.de/docs/messaging-apps.md"],
  ["Routines, schedules and triggers", "https://paibot.de/docs/routines.md"],
  ["The bot's computer, files, using your own computer", "https://paibot.de/docs/computer.md"],
  ["Memory", "https://paibot.de/docs/memory.md"],
  ["Skills", "https://paibot.de/docs/skills.md"],
  ["Approvals, Allow and Block lists", "https://paibot.de/docs/approvals.md"],
  ["Group chats, bots working together, subagents", "https://paibot.de/docs/groups.md"],
  ["Voice, calls, spoken replies", "https://paibot.de/docs/voice-and-calls.md"],
  ["Models, providers, API keys, fallbacks, usage", "https://paibot.de/docs/models.md"],
  ["Spaces", "https://paibot.de/docs/spaces.md"],
  ["Saved credentials and website logins", "https://paibot.de/docs/bot-secrets.md"],
  [
    "Account, preferences, data export, credits, plans, billing",
    "https://paibot.de/docs/account.md",
  ],
  ["Desktop app", "https://paibot.de/docs/desktop-app.md"],
  ["Mobile app", "https://paibot.de/docs/mobile-app.md"],
  ["Bots that create and manage bots", "https://paibot.de/docs/fleet-management.md"],
  ["Building a plugin", "https://paibot.de/docs/build-a-plugin.md"],
  ["Self-hosting", "https://paibot.de/docs/self-host.md"],
  ["Self-hosted server configuration", "https://paibot.de/docs/self-host-configuration.md"],
  ["Release notes, what changed in each version", "https://paibot.de/changelog.md"],
];

/** Fixed URLs, so fetching one can't carry anything out of a run. */
export const PAIBOT_DOCS_URLS = PAIBOT_DOCS.map(([, url]) => url);

/**
 * Built-in Agent Skills (SKILL.md recipes) available to every user.
 * Only generic how-tos; no account-specific content.
 * Descriptions show in the / picker (truncated at 72) and inject every turn in the skills catalog.
 */
const SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "Grill Me",
    description: "Interview me relentlessly about a plan or design until we align.",
    body: `Interview the user relentlessly about every aspect of their plan or design until you reach a shared understanding. Walk down each branch of the decision tree, resolving dependencies between decisions one by one. For each question, provide your recommended answer.

Ask one question at a time.

If a question can be answered by exploring the codebase or available context, explore it instead of asking.`,
  },
  {
    name: "PaiBot",
    description: "What PaiBot is and how to use it: chat apps, computers, billing, hosting",
    // PaiBot: the bundled docs come first; the links below are the fallback.
    body: `Answer questions about PaiBot itself from its docs. Search them with paibot_docs_search in the language of the question (paibot_docs_read for a whole page), then answer briefly in your own words and name the page title and path. Without those tools, fetch the matching page below with web_fetch and link it. If fetching fails or is unavailable, answer only what this index says and link the page. Never invent menus, buttons, or steps the page doesn't show. Account-specific facts (credit balance, plan, usage) aren't in the docs: point to the screen that shows them.

${PAIBOT_DOCS.map(([topics, url]) => `- ${topics}: ${url}`).join("\n")}

In the release notes, entries under Unreleased are not in a release yet, and a self-hosted server may run an older release than the newest one listed.

PaiBot is open source (Apache License 2.0); its code is at github.com/oliverhees/paibot.`,
  },
];

export const BUILTIN_AGENT_SKILLS: Array<{
  name: string;
  description: string;
  content: string;
}> = SKILLS.map(({ name, description, body }) => ({
  name,
  description,
  content: buildSkillMd({ name, description, body }),
}));
