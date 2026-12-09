import { readFileSync } from "node:fs";
import { i18n } from "@lingui/core";
import { formatter } from "@lingui/format-po";
import { afterEach, beforeAll, expect, it } from "vitest";
import { rosterPreviewText } from "./roster-status";

beforeAll(async () => {
  const filename = new URL("../../../../../packages/i18n/locales/de/messages.po", import.meta.url)
    .pathname;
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

it("shows an approval card's title in the interface language in the sidebar", () => {
  i18n.activate("de");
  expect(rosterPreviewText("Change the model of Postfach?")).toBe("Modell von Postfach ändern?");
});

it("leaves every other preview as it is", () => {
  i18n.activate("de");
  expect(rosterPreviewText("Change the model of")).toBe("Change the model of");
  expect(rosterPreviewText("Hallo zusammen")).toBe("Hallo zusammen");
  expect(rosterPreviewText("")).toBe("");
});
