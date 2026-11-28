/**
 * PaiBot – sicherheitsrelevante Schalter im Quelltext: Not-Aus, Pause und Freigaben haben bei
 * fehlendem oder unlesbarem Zustand den sperrenden Vorgabewert. Das Muster `?? false` kommt für
 * einen solchen Schalter nirgends vor; ein fehlender Zustand darf am Ausschalter nie „frei“ heißen.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const WURZEL = fileURLToPath(new URL("../../../", import.meta.url));

/** Namen der Schalter, die bei fehlendem Zustand sperren müssen. */
const SCHALTER = ["killSwitch", "kill_switch", "paused", "notAus", "freigegeben", "approved"];

/**
 * Ein Schalter, der mit `?? false` einen freien Vorgabewert bekommt – über einen optionalen Zugriff
 * (`a?.killSwitch ?? false`), ein Feld (`killSwitch: x ?? false`) oder eine Zuweisung. Zwischen
 * Schalter und `??` dürfen Klammern, Felder und Aufrufe stehen, aber kein Komma und kein Semikolon:
 * Sonst träfe die Regel auch ein `?? false` eines anderen Wertes in derselben Zeile.
 */
const OFFENER_VORGABEWERT = new RegExp(
  `\\b(?:${SCHALTER.join("|")})\\b[^,;\\n]*\\?\\?\\s*false\\b`,
  "u",
);

function dateien(ordner: string): string[] {
  if (!existsSync(ordner)) return [];
  const liste: string[] = [];
  for (const eintrag of readdirSync(ordner)) {
    if ([".next", "node_modules", "dist", "drizzle"].includes(eintrag)) continue;
    const voll = path.join(ordner, eintrag);
    if (statSync(voll).isDirectory()) liste.push(...dateien(voll));
    else if (/\.(ts|tsx|mts|mjs|js)$/.test(eintrag) && !/\.test\./.test(eintrag)) liste.push(voll);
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

/** Alle Quelldateien der Pakete unter `apps`, `packages` und `tools`, ohne Testdateien. */
function quellen(): string[] {
  return ["apps", "packages", "tools"]
    .flatMap((o) =>
      existsSync(path.join(WURZEL, o))
        ? readdirSync(path.join(WURZEL, o)).map((n) => path.join(WURZEL, o, n, "src"))
        : [],
    )
    .flatMap(dateien);
}

describe("sicherheitsrelevante Schalter im Quelltext", () => {
  it("kein Schalter bekommt mit `?? false` einen freien Vorgabewert", () => {
    const treffer = quellen()
      .flatMap((datei) => {
        const zeilen = ohneKommentare(readFileSync(datei, "utf8")).split("\n");
        return zeilen
          .map((zeile, i) => ({ zeile, nummer: i + 1 }))
          .filter(({ zeile }) => OFFENER_VORGABEWERT.test(zeile))
          .map(({ nummer }) => `${path.relative(WURZEL, datei)}:${nummer}`);
      })
      .sort();
    expect(treffer).toEqual([]);
  });

  it("die Regel greift, wo sie greifen soll, und nicht weiter", () => {
    // Trifft: offener Vorgabewert am Schalter, in allen drei Schreibweisen.
    for (const zeile of [
      "killSwitch: einstellungen?.killSwitch ?? false,",
      "notAus: a.b.killSwitch ?? false",
      "const paused = bot?.paused ?? false;",
      "freigegeben: regel?.freigegeben ?? false,",
    ]) {
      expect(OFFENER_VORGABEWERT.test(zeile), zeile).toBe(true);
    }
    // Trifft nicht: der sperrende Vorgabewert, und ein `?? false` eines anderen Wertes daneben.
    for (const zeile of [
      "killSwitch: einstellungen?.killSwitch ?? true,",
      "botPaused: bot?.paused ?? true,",
      "killSwitch: x ?? true, runActive: aktiv ?? false,",
      "conversationExists: unterhaltung !== undefined ?? false",
    ]) {
      expect(OFFENER_VORGABEWERT.test(zeile), zeile).toBe(false);
    }
  });
});
