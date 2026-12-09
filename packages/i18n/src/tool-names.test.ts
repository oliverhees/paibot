import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { i18n } from "@lingui/core";
import { formatter } from "@lingui/format-po";
import { BUILTIN_TOOL_NAMES } from "@paibot/contracts";
import { afterEach, beforeAll, expect, it } from "vitest";
import { builtinToolDisplayName } from "./tool-names";

beforeAll(async () => {
  const filename = fileURLToPath(new URL("../locales/de/messages.po", import.meta.url));
  const catalog = await formatter().parse(readFileSync(filename, "utf8"), {
    locale: "de",
    sourceLocale: "en",
    filename,
  });
  i18n.load(
    "de",
    Object.fromEntries(Object.entries(catalog).map(([id, e]) => [id, e.translation ?? ""])),
  );
});

afterEach(() => {
  i18n.activate("en");
});

it("names the built-in tools of the rules in German", () => {
  i18n.activate("de");
  expect(builtinToolDisplayName("ask_user")).toBe("Nutzer fragen");
  expect(builtinToolDisplayName("browser_act")).toBe("Browser bedienen");
  expect(builtinToolDisplayName("claim_email_address")).toBe("E-Mail-Adresse beanspruchen");
  expect(builtinToolDisplayName("computer_act")).toBe("Computer bedienen");
});

it("keeps the English name in English and ignores the case of the stored name", () => {
  i18n.activate("en");
  expect(builtinToolDisplayName("ask_user")).toBe("Ask user");
  expect(builtinToolDisplayName("ASK_USER")).toBe("Ask user");
});

it("leaves tools that are not built in to their own name", () => {
  i18n.activate("de");
  expect(builtinToolDisplayName("GMAIL_SEND_EMAIL")).toBeUndefined();
  expect(builtinToolDisplayName("mcp__docs__search")).toBeUndefined();
});

it("has a German name for every built-in tool", () => {
  i18n.activate("de");
  for (const name of BUILTIN_TOOL_NAMES) {
    const text = builtinToolDisplayName(name);
    expect(text, name).toBeTruthy();
    expect(text, name).not.toMatch(/_/);
  }
});
