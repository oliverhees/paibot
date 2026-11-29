/**
 * PaiBot – sicherheitsrelevante Schalter im Quelltext: Not-Aus, Pause und Freigaben haben bei
 * fehlendem oder unlesbarem Zustand den sperrenden Vorgabewert. Die Muster `?? false`, `|| false`,
 * `? … : false`, `Boolean(…)` und `?? undefined` kommen für einen solchen Schalter nirgends vor;
 * ein fehlender Zustand darf am Ausschalter nie „frei“ heißen. Geprüft wird der gesamte Quelltext
 * des Repos, nicht nur `<apps|packages|tools>/<paket>/src`.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const WURZEL = fileURLToPath(new URL("../../../", import.meta.url));

/** Ordner, die nie Quelltext sind: Abhängigkeiten, Versionsverwaltung, Build- und Cache-Ausgaben. */
const AUSGESCHLOSSENE_ORDNER = [".git", "node_modules", ".next", ".turbo", "dist", "drizzle"];

/** Namen der Schalter, die bei fehlendem Zustand sperren müssen. */
const SCHALTER = ["killSwitch", "kill_switch", "paused", "notAus", "freigegeben", "approved"];
const SCHALTER_MUSTER = `(?:${SCHALTER.join("|")})`;

/**
 * Ein Schalter bekommt einen freien (nicht sperrenden) Vorgabewert, in einer von vier Schreibweisen:
 * 1. `schalter ?? false` / `schalter ?? undefined` (auch über optionalen Zugriff oder Feld).
 * 2. `schalter || false` – derselbe Fehler mit dem logischen Oder statt `??`.
 * 3. `schalter ? schalter : false` – derselbe Fehler als Bedingung mit `false` im Sonst-Zweig; das
 *    negative Lookahead `(?![.?])` unterscheidet das echte Ternary-`?` von `?.` und `??`.
 * 4. `Boolean(…schalter…)` – `Boolean(undefined)` und `Boolean(null)` sind `false`.
 * Zwischen Schalter und Vorgabewert dürfen Klammern, Felder und Aufrufe stehen, aber kein Komma und
 * kein Semikolon: Sonst träfe die Regel auch einen freien Vorgabewert eines anderen Wertes in
 * derselben Zeile.
 */
const OFFENER_VORGABEWERT = new RegExp(
  `\\b${SCHALTER_MUSTER}\\b[^,;\\n]*(?:\\?\\?|\\|\\|)\\s*(?:false|undefined)\\b` +
    `|\\b${SCHALTER_MUSTER}\\b[^,;\\n]*\\?(?![.?])[^:\\n]*:\\s*false\\b` +
    `|\\bBoolean\\s*\\([^()]*\\b${SCHALTER_MUSTER}\\b[^()]*\\)`,
  "u",
);

function dateien(ordner: string): string[] {
  if (!existsSync(ordner)) return [];
  const liste: string[] = [];
  for (const eintrag of readdirSync(ordner)) {
    if (AUSGESCHLOSSENE_ORDNER.includes(eintrag)) continue;
    const voll = path.join(ordner, eintrag);
    if (statSync(voll).isDirectory()) liste.push(...dateien(voll));
    else if (/\.(ts|tsx|mjs)$/.test(eintrag) && !/\.test\./.test(eintrag)) liste.push(voll);
  }
  return liste;
}

/**
 * Kommentare weg, Zeilennummern bleiben: Ein Block-Kommentar wird durch genau so viele Zeilenumbrüche
 * ersetzt, wie er hatte. Sonst verschiebt sich jede Fundstelle hinter dem Urheber-Kopf.
 */
function ohneKommentare(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (treffer) => "\n".repeat((treffer.match(/\n/g) ?? []).length))
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/** Alle Quelldateien des Repos, ohne Abhängigkeiten, Build-Ausgaben und Testdateien. */
function quellen(): string[] {
  return dateien(WURZEL);
}

/** Fundstellen „Datei:Zeile“ eines offenen Vorgabewerts, über alle Quelldateien des Repos. */
function treffer(): string[] {
  return quellen()
    .flatMap((datei) => {
      const zeilen = ohneKommentare(readFileSync(datei, "utf8")).split("\n");
      return zeilen
        .map((zeile, i) => ({ zeile, nummer: i + 1 }))
        .filter(({ zeile }) => OFFENER_VORGABEWERT.test(zeile))
        .map(({ nummer }) => `${path.relative(WURZEL, datei)}:${nummer}`);
    })
    .sort();
}

/** Testdateien, die während einer Gegenprobe angelegt wurden und danach wieder verschwinden müssen. */
const angelegteDateien: string[] = [];

function mitGegenprobe(relativerPfad: string, inhalt: string): void {
  const voll = path.join(WURZEL, relativerPfad);
  mkdirSync(path.dirname(voll), { recursive: true });
  writeFileSync(voll, inhalt, "utf8");
  angelegteDateien.push(voll);
}

afterEach(() => {
  while (angelegteDateien.length > 0) {
    const datei = angelegteDateien.pop();
    if (datei !== undefined && existsSync(datei)) rmSync(datei);
  }
});

describe("sicherheitsrelevante Schalter im Quelltext", () => {
  it("kein Schalter bekommt einen freien Vorgabewert", () => {
    expect(treffer()).toEqual([]);
  });

  it("die Regel greift, wo sie greifen soll, und nicht weiter", () => {
    // Trifft: offener Vorgabewert am Schalter, in allen Schreibweisen.
    for (const zeile of [
      "killSwitch: einstellungen?.killSwitch ?? false,",
      "notAus: a.b.killSwitch ?? false",
      "const paused = bot?.paused ?? false;",
      "freigegeben: regel?.freigegeben ?? false,",
      "const paused = bot?.paused || false;",
      "notAus: a.b.killSwitch || false,",
      "const notAus = einstellungen?.notAus ?? undefined;",
      "approved: antrag?.approved ?? undefined,",
      "const paused = bot?.paused ? bot.paused : false;",
      "freigegeben: regel?.freigegeben ? regel.freigegeben : false,",
      "const aktiv = Boolean(einstellungen?.killSwitch);",
      "approved: Boolean(antrag.approved),",
    ]) {
      expect(OFFENER_VORGABEWERT.test(zeile), zeile).toBe(true);
    }
    // Trifft nicht: der sperrende Vorgabewert, und ein freier Vorgabewert eines anderen Wertes daneben.
    for (const zeile of [
      "killSwitch: einstellungen?.killSwitch ?? true,",
      "botPaused: bot?.paused ?? true,",
      "killSwitch: x ?? true, runActive: aktiv ?? false,",
      "conversationExists: unterhaltung !== undefined ?? false",
      "const paused = bot?.paused || true;",
      "notAus: a.b.killSwitch || true,",
      "const notAus = einstellungen?.notAus ?? true;",
      "const paused = bot?.paused ? bot.paused : true;",
      "const aktiv = Boolean(einstellungen?.aktiv);",
    ]) {
      expect(OFFENER_VORGABEWERT.test(zeile), zeile).toBe(false);
    }
  });

  it.each([
    ["`?? false`", "export const killSwitch = (x?: boolean): boolean => x?.killSwitch ?? false;\n"],
    ["`|| false`", "export const notAus = (x?: boolean): boolean => x?.notAus || false;\n"],
    [
      "`? … : false`",
      "export const freigegeben = (x?: boolean): boolean => (x?.freigegeben ? x.freigegeben : false);\n",
    ],
    [
      "`?? undefined`",
      "export const approved = (x?: boolean): boolean => x?.approved ?? undefined;\n",
    ],
    ["`Boolean(…)`", "export const paused = (x?: boolean): boolean => Boolean(x?.paused);\n"],
  ])("Gegenprobe: die Schreibweise %s wird gefunden", (_schreibweise, inhalt) => {
    const relativerPfad = "apps/web/src/__gegenprobe-schreibweise.ts";
    mitGegenprobe(relativerPfad, inhalt);
    expect(treffer()).toContain(`${relativerPfad}:1`);
  });

  it.each([
    ["scripts/", "scripts/__gegenprobe-pfad.mjs"],
    ["apps/web/middleware.ts", "apps/web/middleware.ts"],
  ])("Gegenprobe: der Pfad %s wird gelesen", (_bezeichnung, relativerPfad) => {
    mitGegenprobe(relativerPfad, "export const killSwitch = (x) => x?.killSwitch ?? false;\n");
    expect(treffer()).toContain(`${relativerPfad}:1`);
  });
});
