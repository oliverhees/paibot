// PaiBot: the screenshots of the docs, one entry per image slug. A slug matches
// a `<!-- screenshot: <slug> | … -->` mark or an image in docs/ and docs/de-DE/.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import type { ExampleData } from "./seed";
import type { Session } from "./session";
import { chat, rpc, settle } from "./session";

export type ShotContext = Session & {
  session: Session;
  data: ExampleData;
  base: string;
  capture: (slug: string, options?: { wait?: number; clip?: Clip }) => Promise<void>;
};
type Clip = { x: number; y: number; width: number; height: number };
export type Shot = { slugs: string[]; run: (c: ShotContext) => Promise<void> };

// English source text → German interface text, from the app's own catalog.
const catalog = new Map<string, string>();
{
  const po = readFileSync(
    join(import.meta.dir, "../../packages/i18n/locales/de/messages.po"),
    "utf8",
  );
  for (const m of po.matchAll(/^msgid "((?:[^"\\]|\\.)*)"\nmsgstr "((?:[^"\\]|\\.)*)"$/gm)) {
    if (m[1] && m[2]) catalog.set(m[1], m[2]);
  }
}

/** The interface label for an English source string in the session's language. */
function ui(c: ShotContext, en: string): string {
  return c.lang === "de" ? (catalog.get(en) ?? en) : en;
}
const exact = (text: string) =>
  new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);

async function settings(c: ShotContext, section: string, extra = "") {
  await c.page.goto(`/app/${c.data.pai.id}?settings=${section}${extra}`);
  await c.page.getByTestId("user-settings").waitFor({ timeout: 30_000 });
  await settle(c.page, 1200);
  return c.page.getByTestId("user-settings");
}

async function scrollTo(scope: Locator, text: string) {
  const heading = scope.getByRole("heading", { name: text, exact: true });
  const target = (await heading.count())
    ? heading.first()
    : scope.getByText(text, { exact: true }).last();
  await target.evaluate((node) => node.scrollIntoView({ block: "start" }));
}

/** Closes whatever the side panel shows (a routine editor, a page), so the next shot starts clean. */
async function closePanel(page: Page) {
  const panel = page.getByTestId("side-panel");
  if ((await panel.count()) && (await panel.getAttribute("data-panel")) !== "closed") {
    await panel
      .getByRole("button", { name: /^(Close|Schließen)/ })
      .last()
      .click()
      .catch(() => {});
    await settle(page, 500);
  }
}

async function overlay(c: ShotContext, param: string) {
  await c.page.goto(`/app/${c.data.pai.id}?${param}`);
  await settle(c.page, 1500);
}

async function botPanel(c: ShotContext, botId: string) {
  const { page } = c;
  await page.goto(`/app/${botId}`);
  await settle(page, 1500);
  const pill = page.getByTestId("bot-settings-trigger");
  const profile = page.getByTestId("bot-settings").getByTestId("bot-profile-header");
  for (let attempt = 0; attempt < 4 && !(await profile.isVisible()); attempt += 1) {
    if ((await pill.getAttribute("aria-expanded")) === "true") {
      await pill.click();
      await settle(page, 600);
    }
    await pill.click();
    await settle(page, 1000);
  }
  await profile.waitFor();
}

async function botAdvanced(c: ShotContext, botId: string) {
  await botPanel(c, botId);
  const toggle = c.page
    .getByTestId("bot-settings-advanced")
    .locator("button[aria-expanded]")
    .first();
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  await settle(c.page, 600);
}

async function click(page: Page, scope: Locator | Page, name: string) {
  await scope
    .getByRole("button", { name: exact(name) })
    .first()
    .click();
  await settle(page, 800);
}

export const SHOTS: Shot[] = [
  // Getting started, account
  {
    slugs: ["account-settings-general"],
    run: async (c) => {
      await settings(c, "general");
      await c.capture("account-settings-general");
    },
  },
  {
    slugs: ["account-security", "bot-api-create-key"],
    run: async (c) => {
      const s = await settings(c, "general");
      await scrollTo(s, ui(c, "Security"));
      await c.capture("account-security");
      await click(c.page, s, ui(c, "Create key"));
      const dialog = c.page.getByRole("dialog").last();
      await dialog.getByRole("textbox").first().fill(c.t("Reporting script", "Berichts-Skript"));
      await c.capture("bot-api-create-key");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["account-your-data", "bot-api-mcp-clients", "tool-activity-setting"],
    run: async (c) => {
      const s = await settings(c, "general");
      await scrollTo(s, ui(c, "Chat"));
      await c.capture("tool-activity-setting");
      await scrollTo(s, ui(c, "Your data"));
      await c.capture("account-your-data");
      // Listed only once an MCP client has signed in, which the example data has not.
      if (await s.getByText(ui(c, "MCP clients"), { exact: true }).count()) {
        await scrollTo(s, ui(c, "MCP clients"));
        await c.capture("bot-api-mcp-clients");
      }
    },
  },
  {
    slugs: ["account-vault", "bot-secrets-vault-list"],
    run: async (c) => {
      const s = await settings(c, "vault");
      await c.capture("account-vault");
      await click(c.page, s, ui(c, "New"));
      await c.capture("bot-secrets-vault-list");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["account-organization-members"],
    run: async (c) => {
      await settings(c, "organization");
      await c.capture("account-organization-members");
    },
  },
  {
    slugs: ["account-usage", "models-usage"],
    run: async (c) => {
      await settings(c, "usage");
      await settle(c.page, 2500);
      await c.capture("account-usage");
      await c.capture("models-usage");
    },
  },
  {
    slugs: ["mobile-app-get-app"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await settle(c.page);
      await c.page.getByTestId("user-menu-trigger").click();
      await c.capture("mobile-app-get-app");
      await c.page.keyboard.press("Escape");
    },
  },
  // Import an agent
  {
    slugs: [
      "import-an-agent-pick-source",
      "import-an-agent-openclaw",
      "import-an-agent-grok-prompt",
      "import-an-agent-paibot-exports",
      "import-an-agent-other-assistant",
    ],
    run: async (c) => {
      await overlay(c, "import");
      await c.capture("import-an-agent-pick-source");
      for (const [slug, source] of [
        ["import-an-agent-openclaw", "OpenClaw"],
        ["import-an-agent-grok-prompt", "Grok Bot"],
        ["import-an-agent-paibot-exports", "PaiBot"],
        ["import-an-agent-other-assistant", ui(c, "Another assistant")],
      ] as const) {
        await overlay(c, "import");
        await c.page.getByRole("dialog").getByRole("button", { name: source }).first().click();
        await settle(c.page, 1000);
        await c.capture(slug);
      }
    },
  },
  // Bots and chats
  {
    slugs: ["bots-and-chats-create-bot", "spaces-create"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await settle(c.page);
      await c.page.getByTestId("create-menu-trigger").click();
      await c.capture("spaces-create");
      await c.page.getByTestId("create-new-bot").click();
      const dialog = c.page.getByTestId("create-bot-dialog");
      await dialog.waitFor();
      await dialog.getByRole("textbox").first().fill(c.t("Research", "Recherche"));
      await c.capture("bots-and-chats-create-bot");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["bots-and-chats-templates"],
    run: async (c) => {
      await overlay(c, "templates");
      await c.capture("bots-and-chats-templates");
    },
  },
  {
    slugs: ["bots-and-chats-bot-settings", "computer-preview", "memory-bot-memory"],
    run: async (c) => {
      await botPanel(c, c.data.pai.id);
      await c.capture("bots-and-chats-bot-settings");
      await c.capture("computer-preview");
    },
  },
  {
    slugs: [
      "bots-and-chats-bot-settings-advanced",
      "fleet-management-setting",
      "voice-and-calls-read-aloud",
      "memory-bot-memory",
    ],
    run: async (c) => {
      await botAdvanced(c, c.data.pai.id);
      await c.capture("bots-and-chats-bot-settings-advanced");
      const panel = c.page.getByTestId("bot-settings");
      for (const [slug, label] of [
        ["fleet-management-setting", "Manage other bots"],
        ["voice-and-calls-read-aloud", "Read replies aloud"],
        ["memory-bot-memory", "Memory"],
      ] as const) {
        const target = panel.getByText(ui(c, label), { exact: true }).first();
        if (await target.count()) {
          await target.evaluate((node) => node.scrollIntoView({ block: "center" }));
          await c.capture(slug);
        }
      }
    },
  },
  {
    slugs: ["bots-and-chats-sidebar-menu"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await settle(c.page);
      await c.page
        .locator("aside")
        .first()
        .getByText(c.data.inbox.name, { exact: true })
        .first()
        .click({ button: "right" });
      await c.capture("bots-and-chats-sidebar-menu");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["bots-and-chats-activity"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await settle(c.page);
      await c.page.getByRole("button", { name: exact(ui(c, "Activity")) }).click();
      await c.capture("bots-and-chats-activity", { wait: 1500 });
      await c.page.getByRole("button", { name: exact(ui(c, "Activity")) }).click();
    },
  },
  // Spaces and groups
  {
    slugs: ["groups-create"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await settle(c.page);
      await c.page.getByTestId("create-menu-trigger").click();
      await c.page.getByTestId("create-new-group").click();
      await settle(c.page, 1000);
      const panel = c.page.getByTestId("side-panel");
      await panel
        .getByPlaceholder(ui(c, "Name this group"))
        .fill(c.t("Morning team", "Morgen-Team"))
        .catch(() => {});
      for (const name of [c.data.briefing.name, c.data.inbox.name]) {
        await panel
          .getByRole("checkbox", { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) })
          .click()
          .catch(() => {});
      }
      await c.capture("groups-create");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["groups-settings"],
    run: async (c) => {
      const groups = await rpc<
        { id: string; name: string }[] | { items: { id: string; name: string }[] }
      >(c.page, "groups/list", {}).catch(() => []);
      const list = Array.isArray(groups) ? groups : groups.items;
      const name = c.t("Morning team", "Morgen-Team");
      const group =
        list.find((g) => g.name === name) ??
        (await rpc<{ id: string }>(c.page, "groups/create", {
          name,
          botIds: [c.data.briefing.id, c.data.inbox.id],
        }));
      await c.page.goto(`/app/g/${group.id}`);
      await settle(c.page, 1500);
      await c.page.getByTestId("bot-settings-trigger").click();
      await c.capture("groups-settings", { wait: 1200 });
    },
  },
  // Memory
  {
    slugs: ["memory-shared", "memory-connect-provider"],
    run: async (c) => {
      const s = await settings(c, "memory");
      await c.capture("memory-shared");
      await click(c.page, s, ui(c, "Connect"));
      await c.capture("memory-connect-provider");
      await c.page.keyboard.press("Escape");
    },
  },
  // Approvals
  {
    slugs: ["approvals-mode", "approvals-lists"],
    run: async (c) => {
      const s = await settings(c, "confirmations");
      await c.capture("approvals-mode");
      await click(c.page, s, ui(c, "Add rule"));
      await c.capture("approvals-lists");
      await c.page.keyboard.press("Escape");
    },
  },
  // Voice, models
  {
    slugs: ["voice-and-calls-provider"],
    run: async (c) => {
      await settings(c, "voice");
      await c.capture("voice-and-calls-provider");
    },
  },
  {
    slugs: ["models-main-and-fallbacks", "models-add-provider"],
    run: async (c) => {
      const s = await settings(c, "models");
      await c.capture("models-main-and-fallbacks");
      await click(c.page, s, ui(c, "Add provider"));
      await c.capture("models-add-provider");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: [
      "model-subscriptions-chatgpt",
      "model-subscriptions-claude",
      "model-subscriptions-opencode-go",
    ],
    run: async (c) => {
      for (const [slug, option] of [
        ["model-subscriptions-chatgpt", ui(c, "ChatGPT subscription")],
        ["model-subscriptions-claude", "Anthropic"],
        ["model-subscriptions-opencode-go", "OpenCode Go"],
      ] as const) {
        await c.page.goto("about:blank");
        const s = await settings(c, "models");
        await click(c.page, s, ui(c, "Add provider"));
        await c.page
          .getByRole("option", { name: exact(option) })
          .first()
          .click();
        await settle(c.page, 1200);
        await c.capture(slug);
        await c.page.keyboard.press("Escape");
      }
    },
  },
  // Skills, routines
  {
    slugs: ["skills-library", "skills-from-github"],
    run: async (c) => {
      await overlay(c, "skills");
      // Narrow the public catalog to a neutral term; its entries can name their authors.
      await c.page
        .getByPlaceholder(ui(c, "Search skills"))
        .fill("Canvas")
        .catch(() => {});
      await c.capture("skills-library", { wait: 2000 });
      await c.page.getByRole("button", { name: ui(c, "From GitHub"), exact: true }).click();
      await settle(c.page);
      await c.page
        .getByRole("dialog")
        .last()
        .getByRole("textbox")
        .first()
        .fill("https://github.com/example/skills");
      await c.capture("skills-from-github");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["routines-editor", "routines-schedule-trigger"],
    run: async (c) => {
      await botPanel(c, c.data.pai.id);
      await c.page.getByTestId("routine-create-button").click();
      await settle(c.page, 1000);
      await c.capture("routines-editor");
      await click(c.page, c.page, ui(c, "Add trigger"));
      await c.capture("routines-schedule-trigger");
      await c.page.keyboard.press("Escape");
      await closePanel(c.page);
    },
  },
  {
    slugs: ["routines-run-history"],
    run: async (c) => {
      await botPanel(c, c.data.briefing.id);
      await c.page
        .getByTestId("bot-settings")
        .getByText(c.t("Weekday briefing", "Überblick an Werktagen"))
        .first()
        .click();
      await c.capture("routines-run-history", { wait: 1500 });
      await closePanel(c.page);
    },
  },
  // Board
  {
    slugs: ["board-labs", "board-overview", "board-new-ticket"],
    run: async (c) => {
      const s = await settings(c, "labs");
      const toggle = s.getByTestId("lab-board-toggle");
      if ((await toggle.getAttribute("aria-checked")) !== "true") await toggle.click();
      await c.capture("board-labs");
      await c.page.goto(`/app/${c.data.pai.id}`);
      await settle(c.page);
      await c.page
        .getByTestId("app-rail")
        .getByRole("link", { name: ui(c, "Board") })
        .click();
      await c.page.getByTestId("board-columns").waitFor({ timeout: 30_000 });
      await c.capture("board-overview", { wait: 1200 });
      await click(c.page, c.page, ui(c, "New ticket"));
      await c.page
        .getByRole("dialog")
        .last()
        .getByRole("textbox")
        .first()
        .fill(c.t("Prepare the weekly report", "Wochenbericht vorbereiten"))
        .catch(() => {});
      await c.capture("board-new-ticket");
      await c.page.keyboard.press("Escape");
    },
  },
  // Integrations
  {
    slugs: ["integrations-apps", "integrations-add-source", "paibot-apps-anbinden-mcp-directory"],
    run: async (c) => {
      await overlay(c, "integrations");
      await c.capture("integrations-apps");
      const search = c.page.getByRole("searchbox").or(c.page.getByRole("textbox")).first();
      if (await search.count()) {
        await search.fill("Executor");
        await c.capture("paibot-apps-anbinden-mcp-directory");
        await search.fill("");
      }
      await click(c.page, c.page, ui(c, "Add custom"));
      await c.capture("integrations-add-source");
      await c.page.keyboard.press("Escape");
    },
  },
  {
    slugs: ["integrations-manage-mcp"],
    run: async (c) => {
      await overlay(c, "mcp");
      await c.capture("integrations-manage-mcp");
    },
  },
  // Chat cards from the example chats in seed.ts
  {
    slugs: ["tool-activity-finished-card", "groups-messaged"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await closePanel(c.page);
      await settle(c.page, 1500);
      await c.capture("groups-messaged");
      await c.page
        .getByRole("button", { name: new RegExp(`^\\s*${ui(c, "Done")}`) })
        .last()
        .click()
        .catch(() => {});
      await c.capture("tool-activity-finished-card");
    },
  },
  {
    slugs: ["approvals-card"],
    run: async (c) => {
      // The mock model answers this with set_child_bot_model, which always asks the owner first.
      await chat(
        c.session,
        c.data.briefing.id,
        c.t(
          "Set the model of the inbox to the same model as yours",
          "Stell das Modell vom Postfach auf dein Modell um",
        ),
      );
      await c.capture("approvals-card", { wait: 3000 });
    },
  },
  {
    slugs: ["spaces-customize", "spaces-invite"],
    run: async (c) => {
      const s = await settings(c, "spaces");
      await s.getByText("Personal", { exact: true }).last().click();
      await settle(c.page, 1200);
      await c.capture("spaces-customize");
      const invite = s.getByRole("button", { name: exact(ui(c, "Invite")) });
      if (await invite.count()) {
        await invite.first().click();
        await settle(c.page, 1000);
        await c.capture("spaces-invite");
        await c.page.keyboard.press("Escape");
      }
    },
  },
  // Errors: the mock model fails a run on request, the chat then shows the error with its link.
  {
    slugs: ["troubleshooting-error-link"],
    run: async (c) => {
      await chat(c.session, c.data.inbox.id, "#doku-fehler");
      await c.page.waitForTimeout(4000);
      await c.page
        .getByRole("button", { name: /^(Details)/ })
        .last()
        .click()
        .catch(() => {});
      await c.capture("troubleshooting-error-link");
    },
  },
  // Last: a typed "@" stays as the chat's draft, so it must not leak into other shots.
  {
    slugs: ["bots-and-chats-composer"],
    run: async (c) => {
      await c.page.goto(`/app/${c.data.pai.id}`);
      await closePanel(c.page);
      const composer = c.page.getByRole("combobox", { name: /^(Message|Nachricht an) / });
      try {
        await composer.fill("@");
        await c.capture("bots-and-chats-composer", { wait: 1200 });
      } finally {
        await composer.fill("");
        await settle(c.page, 800);
      }
    },
  },
];
