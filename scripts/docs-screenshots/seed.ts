// PaiBot: example account and data for the docs screenshots. Invented only.

import type { Bot, Session } from "./session";
import { BOTS, chat, ensureBot, listBots, PEOPLE, rpc, settle } from "./session";
import type { ShotContext } from "./shots";

const MOCK_MODEL = { url: "http://127.0.0.1:18362/v1", model: "doku-beispiel" };

/** Signs up through the form and connects the mock model in onboarding, capturing each step. */
export async function signUp(session: Session, capture: ShotContext["capture"]) {
  const { page, t } = session;
  const person = PEOPLE[session.lang];
  await page.goto("/sign-up");
  await page.getByPlaceholder(t("Your name", "Dein Name")).fill(person.name);
  await page.getByPlaceholder(t("Your email address", "Deine E-Mail-Adresse")).fill(person.email);
  await page.getByPlaceholder(t("Password", "Passwort")).fill(person.password);
  await capture("getting-started-sign-up");
  await page.getByPlaceholder(t("Password", "Passwort")).press("Enter");
  await page.waitForURL(/\/onboarding\/model/, { timeout: 30_000 });
  await page.getByText(t("Choose a provider", "Wähle einen Anbieter")).click();
  await page.getByRole("option", { name: "OpenAI-compatible", exact: true }).click();
  await page
    .getByLabel(t("OpenAI-compatible server URL", "URL eines OpenAI-kompatiblen Servers"))
    .fill(MOCK_MODEL.url);
  await page.getByLabel(t("Model ID", "Modell-ID")).fill(MOCK_MODEL.model);
  await capture("getting-started-connect-model");
  await page.getByRole("button", { name: t("Continue", "Weiter"), exact: true }).click();
  await page.waitForURL(/\/app\//, { timeout: 60_000 });
  await settle(page, 4000);
  await capture("getting-started-first-bot");
}

export type ExampleData = { pai: Bot; briefing: Bot; inbox: Bot };

/** Whether the chat already holds the example message (a new bot's greeting does not count). */
async function hasMessages(session: Session, botId: string, text: string) {
  await session.page.goto(`/app/${botId}`);
  // Wait for the chat to load, or a slow first paint would look like an empty chat.
  const first = session.page.locator("[data-message-id]").first();
  await first.waitFor({ timeout: 30_000 }).catch(async () => {
    await session.page.reload();
    await first.waitFor({ timeout: 30_000 });
  });
  await settle(session.page, 1500);
  return (await session.page.getByText(text, { exact: true }).count()) > 0;
}

/** Adds what is missing: two more bots, a few chats, a routine and a memory entry. */
export async function seed(session: Session): Promise<ExampleData> {
  const { page, t, lang } = session;
  const names = BOTS[lang];
  const bots = await listBots(page);
  const pai = bots.find((bot) => bot.name === "Pai");
  if (!pai) throw new Error("The example account has no bot named Pai");
  await rpc(page, "preferences/update", { timezone: "Europe/Berlin" });
  const briefing = await ensureBot(page, names.briefing);
  const inbox = await ensureBot(page, names.inbox);

  if (!(await hasMessages(session, pai.id, t("What's on today?", "Was steht heute an?")))) {
    // Tool cards in the chat need "Show tool activity", a setting kept in the browser.
    await page.goto(`/app/${pai.id}?settings=general`);
    const toggle = page.getByTestId("tool-activity-toggle");
    await toggle.waitFor();
    if ((await toggle.getAttribute("aria-checked")) !== "true") await toggle.click();
    await chat(session, pai.id, t("What's on today?", "Was steht heute an?"));
    // The mock model answers these with a tool call (scripts/docs-screenshots/mock-model.ts).
    await chat(
      session,
      pai.id,
      t(
        "Remember that Alex prefers tea to coffee in the morning.",
        "Merk dir: Alex trinkt morgens lieber Tee als Kaffee.",
      ),
    );
    await chat(
      session,
      pai.id,
      t("Search the web for the weather in Berlin", "Such im Web nach dem Wetter in Berlin"),
    );
    await chat(
      session,
      pai.id,
      t(
        "Ask the inbox whether there are urgent emails today",
        "Frag das Postfach, ob es heute dringende Mails gibt",
      ),
    );
  }
  if (
    !(await hasMessages(session, inbox.id, t("What's new in my inbox?", "Was liegt im Postfach?")))
  )
    await chat(session, inbox.id, t("What's new in my inbox?", "Was liegt im Postfach?"));
  if (
    !(await hasMessages(
      session,
      briefing.id,
      t("Give me a short overview of my day.", "Gib mir einen kurzen Überblick über meinen Tag."),
    ))
  )
    await chat(
      session,
      briefing.id,
      t("Give me a short overview of my day.", "Gib mir einen kurzen Überblick über meinen Tag."),
    );

  const routines = await rpc<{ items?: unknown[] } | unknown[]>(page, "routines/list", {
    botId: briefing.id,
  });
  const routineCount = Array.isArray(routines) ? routines.length : (routines.items?.length ?? 0);
  if (routineCount === 0) {
    await rpc(page, "routines/create", {
      botId: briefing.id,
      name: t("Weekday briefing", "Überblick an Werktagen"),
      prompt: t(
        "Summarize my calendar, weather and open tasks for today.",
        "Fasse meine Termine, das Wetter und offene Aufgaben für heute zusammen.",
      ),
      crons: ["30 7 * * 1-5"],
      timezone: "Europe/Berlin",
      active: true,
      notify: true,
    });
  }

  const docs = await rpc<{ id: string; path: string; content: string }[]>(page, "memory/list", {
    scope: "user",
  });
  const index = docs.find((doc) => doc.path === "MEMORY.md");
  const fact = t(
    "- Alex prefers tea to coffee in the morning.",
    "- Alex trinkt morgens lieber Tee als Kaffee.",
  );
  if (index && !index.content.includes(fact)) {
    await rpc(page, "memory/update", {
      documentId: index.id,
      content: `${index.content.trimEnd()}\n${fact}\n`,
    });
  }
  return { pai, briefing, inbox };
}
