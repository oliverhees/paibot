// PaiBot: tests for scripts/i18n-de-pruefen.ts. Run with `bun test scripts/i18n-de-pruefen`.
import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { alleBefunde, messen, pruefen } from "./i18n-de-pruefen.ts";

const roots: string[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Ein Fund-Ordner mit allen fünf Systemen, so klein wie möglich, aber vollständig bespielbar. */
function fixture(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), "i18n-de-pruefen-"));
  roots.push(root);

  const po = (locale: string, items: Record<string, string>) =>
    Object.entries(items)
      .map(([msgid, msgstr]) => `msgid "${msgid}"\nmsgstr "${locale === "de" ? msgstr : msgid}"\n`)
      .join("\n");

  const defaults: Record<string, string> = {
    "packages/i18n/locales/en/messages.po": po("en", { Hello: "", Bye: "" }),
    "packages/i18n/locales/de/messages.po": po("de", { Hello: "Hallo", Bye: "Tschüss" }),

    "apps/desktop/src/main/locales/de.ts":
      'export const DE_MESSAGES: Record<string, string> = { "Quit": "Beenden" };\n',
    "apps/desktop/src/main/locales/es.ts":
      'export const ES_MESSAGES: Record<string, string> = { "Quit": "Salir", "Edit": "Editar" };\n',

    "packages/auth/src/locales/de.ts":
      'export const DE_MESSAGES: Record<string, string> = { "Hi there,": "Hallo," };\n',
    "packages/auth/src/locales/es.ts":
      'export const ES_MESSAGES: Record<string, string> = { "Hi there,": "Hola," };\n',
    "packages/auth/src/email.tsx": 'say("Hi there,");\n',

    "packages/page-kit/src/kit/locales/en.ts": 'export const en = { more: "more" };\n',
    "packages/page-kit/src/kit/locales/de.ts": 'export const de = { more: "weitere" };\n',

    "apps/mobile/locales/de.json": JSON.stringify({ ios: { NSCameraUsageDescription: "Kamera" } }),
    "apps/mobile/locales/es.json": JSON.stringify({ ios: { NSCameraUsageDescription: "Cámara" } }),
  };
  for (const [path, content] of Object.entries({ ...defaults, ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

describe("alleBefunde", () => {
  test("ein sauberes Fund meldet nichts", async () => {
    const root = fixture({
      "apps/desktop/src/main/locales/de.ts":
        'export const DE_MESSAGES: Record<string, string> = { "Quit": "Beenden", "Edit": "Bearbeiten" };\n',
    });
    const befunde = await alleBefunde(root);
    for (const b of befunde) {
      expect(b.fehlend).toEqual([]);
      expect(b.leer).toEqual([]);
    }
  });

  // Gegenprobe je System: ein absichtlich entfernter oder geleerter deutscher Schlüssel muss
  // tatsächlich als Fund auftauchen, nicht stillschweigend durchrutschen.
  test("Lingui: fehlender deutscher Schlüssel ist ein Fund", async () => {
    const root = fixture({
      "packages/i18n/locales/de/messages.po": 'msgid "Bye"\nmsgstr "Tschüss"\n',
    });
    const [lingui] = await alleBefunde(root);
    expect(lingui!.fehlend).toEqual(["Hello"]);
  });

  test("Lingui: leerer deutscher Text ist ein Fund", async () => {
    const root = fixture({
      "packages/i18n/locales/de/messages.po":
        'msgid "Hello"\nmsgstr ""\n\nmsgid "Bye"\nmsgstr "Tschüss"\n',
    });
    const [lingui] = await alleBefunde(root);
    expect(lingui!.leer).toEqual(["Hello"]);
  });

  test("Lingui: deutscher Text gleich dem englischen Original ist nur ein Hinweis", async () => {
    const root = fixture({
      "packages/i18n/locales/de/messages.po":
        'msgid "Hello"\nmsgstr "Hello"\n\nmsgid "Bye"\nmsgstr "Tschüss"\n',
    });
    const [lingui] = await alleBefunde(root);
    expect(lingui!.fehlend).toEqual([]);
    expect(lingui!.leer).toEqual([]);
    expect(lingui!.gleichWieEnglisch).toEqual(["Hello"]);
  });

  test("Desktop: ein in Spanisch vorhandener, in Deutsch fehlender Schlüssel ist ein Fund", async () => {
    const root = fixture();
    const [, desktop] = await alleBefunde(root);
    expect(desktop!.fehlend).toEqual(["Edit"]);
  });

  test("Desktop: ein nur im Quellcode aufgerufener Schlüssel ist ein Fund, wenn er in Deutsch fehlt", async () => {
    const root = fixture({
      "apps/desktop/src/main/window.ts":
        'import { t } from "./i18n.js";\nt("New window");\nt("Close window");\n',
    });
    const [, desktop] = await alleBefunde(root);
    expect(desktop!.fehlend.sort()).toEqual(["Close window", "Edit", "New window"]);
  });

  test("Desktop: ein leerer deutscher Text ist ein Fund", async () => {
    const root = fixture({
      "apps/desktop/src/main/locales/de.ts":
        'export const DE_MESSAGES: Record<string, string> = { "Quit": "", "Edit": "Bearbeiten" };\n',
    });
    const [, desktop] = await alleBefunde(root);
    expect(desktop!.leer).toEqual(["Quit"]);
  });

  test("Desktop: ein deutscher Text gleich dem englischen Schlüssel ist nur ein Hinweis", async () => {
    const root = fixture({
      "apps/desktop/src/main/locales/de.ts":
        'export const DE_MESSAGES: Record<string, string> = { "Quit": "Quit", "Edit": "Bearbeiten" };\n',
    });
    const [, desktop] = await alleBefunde(root);
    expect(desktop!.fehlend).toEqual([]);
    expect(desktop!.gleichWieEnglisch).toEqual(["Quit"]);
  });

  test("Auth: ein nur im Quellcode aufgerufener Schlüssel ist ein Fund, wenn er in Deutsch fehlt", async () => {
    const root = fixture({
      "packages/auth/src/email.tsx": 'say("Hi there,");\nsay("Verify email");\n',
    });
    const [, , auth] = await alleBefunde(root);
    expect(auth!.fehlend).toEqual(["Verify email"]);
  });

  test("page-kit: fehlender oder leerer deutscher Schlüssel ist ein Fund", async () => {
    const root = fixture({
      "packages/page-kit/src/kit/locales/en.ts":
        'export const en = { more: "more", none: "none" };\n',
      "packages/page-kit/src/kit/locales/de.ts": 'export const de = { more: "" };\n',
    });
    const [, , , pageKit] = await alleBefunde(root);
    expect(pageKit!.leer).toEqual(["more"]);
    expect(pageKit!.fehlend).toEqual(["none"]);
  });

  test("page-kit: Plural ohne 'other' ist ein Fund, eine fehlende Einzelkategorie nicht", async () => {
    const root = fixture({
      "packages/page-kit/src/kit/locales/en.ts":
        'export const en = { count: { one: "{n} item", other: "{n} items" } };\n',
      "packages/page-kit/src/kit/locales/de.ts":
        'export const de = { count: { one: "{n} Stück" } };\n',
    });
    const [, , , pageKit] = await alleBefunde(root);
    expect(pageKit!.leer).toEqual(["count"]);
  });

  test("mobile: ein in Spanisch vorhandener, in Deutsch fehlender Schlüssel ist ein Fund", async () => {
    const root = fixture({
      "apps/mobile/locales/es.json": JSON.stringify({
        ios: { NSCameraUsageDescription: "Cámara", NSMicrophoneUsageDescription: "Micrófono" },
      }),
    });
    const [, , , , mobile] = await alleBefunde(root);
    expect(mobile!.fehlend).toEqual(["NSMicrophoneUsageDescription"]);
  });

  test("mobile: ein leerer deutscher Text ist ein Fund", async () => {
    const root = fixture({
      "apps/mobile/locales/de.json": JSON.stringify({ ios: { NSCameraUsageDescription: "" } }),
    });
    const [, , , , mobile] = await alleBefunde(root);
    expect(mobile!.leer).toEqual(["NSCameraUsageDescription"]);
  });
});

describe("pruefen", () => {
  test("gibt 0 zurück, wenn nichts fehlt oder leer ist", () => {
    expect(pruefen([{ system: "x", fehlend: [], leer: [], gleichWieEnglisch: ["egal"] }])).toBe(0);
  });

  test("gibt ungleich 0 zurück, sobald ein System etwas Fehlendes oder Leeres meldet", () => {
    expect(
      pruefen([{ system: "x", fehlend: ["Hello"], leer: [], gleichWieEnglisch: [] }]),
    ).not.toBe(0);
    expect(pruefen([{ system: "x", fehlend: [], leer: ["Bye"], gleichWieEnglisch: [] }])).not.toBe(
      0,
    );
  });
});

describe("messen", () => {
  test("läuft ohne zu werfen, auch über viele Funde hinweg", () => {
    const viele = Array.from({ length: 25 }, (_, i) => `Schlüssel ${i}`);
    expect(() =>
      messen([{ system: "x", fehlend: viele, leer: viele, gleichWieEnglisch: viele }]),
    ).not.toThrow();
  });
});

describe("gegen den echten Stand des Repos", () => {
  test("Deutsch ist in allen fünf Systemen vollständig (keine fehlenden oder leeren Schlüssel)", async () => {
    const befunde = await alleBefunde();
    for (const b of befunde) {
      expect([b.system, ...b.fehlend]).toEqual([b.system]);
      expect([b.system, ...b.leer]).toEqual([b.system]);
    }
  });
});
