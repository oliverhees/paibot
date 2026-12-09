// PaiBot: browser session, sign-in and example data for the docs screenshots.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Browser, BrowserContext, Page } from "@playwright/test";

const root = join(import.meta.dir, "..", "..");
const fromWeb = createRequire(join(root, "apps/web/package.json"));
const { chromium } = fromWeb("@playwright/test") as typeof import("@playwright/test");

export type Lang = "de" | "en";

/** Example data only: invented names, example.com addresses, no real keys. */
export const PEOPLE: Record<Lang, { name: string; email: string; password: string }> = {
  de: { name: "Alex Beispiel", email: "alex@example.com", password: "Beispiel-Passwort-2026!" },
  en: { name: "Alex Example", email: "alex.en@example.com", password: "Example-Password-2026!" },
};

export const BOTS: Record<Lang, { briefing: string; inbox: string }> = {
  de: { briefing: "Morgen-Überblick", inbox: "Postfach" },
  en: { briefing: "Morning briefing", inbox: "Inbox" },
};

export type Session = {
  lang: Lang;
  browser: Browser;
  context: BrowserContext;
  page: Page;
  /** Picks the visible label of the current interface language. */
  t: (en: string, de: string) => string;
};

export function stateFile(stateDir: string, lang: Lang) {
  return join(stateDir, `${lang}.json`);
}

export async function openSession(
  base: string,
  lang: Lang,
  storageState?: string,
): Promise<Session> {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ["--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({
    baseURL: base,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    locale: lang === "de" ? "de-DE" : "en-US",
    timezoneId: "Europe/Berlin",
    reducedMotion: "reduce",
    storageState,
  });
  await context.addInitScript((locale) => {
    try {
      localStorage.setItem("paibot.uiLocale", locale);
      // The one-time GitHub star request would cover the top of every later shot.
      localStorage.setItem("paibot.githubStarPrompt.dismissed", "1");
    } catch {}
  }, lang);
  const page = await freshPage(context);
  return { lang, browser, context, page, t: (en, de) => (lang === "de" ? de : en) };
}

/** A new tab in the same signed-in context; a long run in one tab runs out of memory. */
export async function freshPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  return page;
}

export async function saveState(session: Session, stateDir: string) {
  const file = stateFile(stateDir, session.lang);
  mkdirSync(dirname(file), { recursive: true });
  await session.context.storageState({ path: file });
}

export async function rpc<T>(page: Page, procedure: string, body: unknown): Promise<T> {
  const response = await page.request.post(`/rpc/${procedure}`, { data: { json: body } });
  const parsed = (await response.json()) as { json?: T; error?: { message?: string } };
  if (!response.ok() || parsed.error) {
    throw new Error(`${procedure} ${response.status()}: ${parsed.error?.message ?? "failed"}`);
  }
  return parsed.json as T;
}

/** Signs in with the example account; false when it does not exist yet. */
export async function signIn(session: Session, base: string): Promise<boolean> {
  const person = PEOPLE[session.lang];
  const response = await session.page.request.post("/api/auth/sign-in/email", {
    data: { email: person.email, password: person.password },
    headers: { origin: new URL(base).origin },
  });
  return response.ok();
}

/** A short pause for fold-outs and data to settle. The app keeps a live stream open, so the
 * network is never idle and waiting for that would only run into the timeout. */
export async function settle(page: Page, ms = 700) {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await page.waitForTimeout(ms);
}

export type Bot = { id: string; name: string };

export async function listBots(page: Page): Promise<Bot[]> {
  const bots = await rpc<Bot[] | { items: Bot[] }>(page, "bots/list", {});
  return Array.isArray(bots) ? bots : bots.items;
}

export async function ensureBot(page: Page, name: string): Promise<Bot> {
  const found = (await listBots(page)).find((bot) => bot.name === name);
  if (found) return found;
  return rpc<Bot>(page, "bots/create", {
    name,
    title: "",
    description: "",
    notifyOnFinish: true,
    computerMode: "team",
  });
}

/** Sends a chat message through the composer and waits for the mock model's answer. */
export async function chat(session: Session, botId: string, text: string) {
  const { page } = session;
  await page.goto(`/app/${botId}`);
  const composer = page.getByRole("combobox", { name: /^(Message|Nachricht an) / });
  await composer.waitFor({ timeout: 30_000 });
  const before = await page.locator("[data-message-id]").count();
  await composer.fill(text);
  await composer.press("Enter");
  await page
    .waitForFunction(
      (count) => document.querySelectorAll("[data-message-id]").length >= count + 2,
      before,
      { timeout: 60_000 },
    )
    .catch(() => {});
  await settle(page, 1500);
}
