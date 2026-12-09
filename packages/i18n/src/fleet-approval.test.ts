import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { i18n } from "@lingui/core";
import { formatter } from "@lingui/format-po";
import { afterEach, beforeAll, expect, it } from "vitest";
import { fleetApprovalText } from "./fleet-approval";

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

it("translates the model-change card into German", () => {
  i18n.activate("de");
  expect(
    fleetApprovalText({
      text: "Change the model of Postfach?",
      detail: "From: Default model\nTo: doku-beispiel (OpenAI-compatible)\nThinking: high",
    }),
  ).toEqual({
    text: "Modell von Postfach ändern?",
    detail: "Von: Standardmodell\nAuf: doku-beispiel (OpenAI-compatible)\nDenkmodus: Hoch",
  });
});

it("translates group and schedule cards but leaves the prompt as written", () => {
  i18n.activate("de");
  expect(
    fleetApprovalText({
      text: "Update group “Team”?",
      detail: "Rename to “Neu”\nAdd: A, B\nRemove: C",
    }),
  ).toEqual({
    text: "Gruppe „Team“ aktualisieren?",
    detail: "Umbenennen in „Neu“\nHinzufügen: A, B\nEntfernen: C",
  });
  expect(
    fleetApprovalText({
      text: "Schedule “Bericht” for Postfach?",
      detail: "Repeats 0 8 * * *, next at Tue 9:00\nPrompt: From: me\nTo: you",
    }),
  ).toEqual({
    text: "„Bericht“ für Postfach planen?",
    detail: "Wiederholt sich 0 8 * * *, nächste Ausführung Tue 9:00\nPrompt: From: me\nTo: you",
  });
});

it("keeps the new instructions and translates the lengths with plural forms", () => {
  i18n.activate("de");
  expect(
    fleetApprovalText({
      text: "Replace the instructions of Postfach?",
      detail: "Old length: 1 characters\nNew length: 20 characters\n\nTo: be nice",
    }),
  ).toEqual({
    text: "Anweisungen von Postfach ersetzen?",
    // The test stand-in for the plural macro keeps English; the catalog test below covers the forms.
    detail: "Alte Länge: 1 character\nNeue Länge: 20 characters\n\nTo: be nice",
  });
});

it("returns cards of other tools unchanged and English as is", () => {
  i18n.activate("de");
  const other = { text: "Send this email?", detail: "From: me" };
  expect(fleetApprovalText(other)).toBe(other);
  i18n.activate("en");
  expect(
    fleetApprovalText({ text: "Change the model of X?", detail: "To: Default model" }),
  ).toEqual({ text: "Change the model of X?", detail: "To: Default model" });
});

it("has every plural category of every language for the length message", async () => {
  const id = "{count, plural, one {# character} other {# characters}}";
  for (const locale of readdirSync(fileURLToPath(new URL("../locales", import.meta.url)))) {
    if (locale.includes(".")) continue;
    const filename = fileURLToPath(new URL(`../locales/${locale}/messages.po`, import.meta.url));
    const catalog = await formatter().parse(readFileSync(filename, "utf8"), {
      locale,
      sourceLocale: "en",
      filename,
    });
    const entry = Object.values(catalog).find((item) => item.message === id);
    for (const category of new Intl.PluralRules(locale).resolvedOptions().pluralCategories) {
      expect(entry?.translation, locale).toContain(`${category} {`);
    }
  }
});
