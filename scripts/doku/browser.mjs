/**
 * PaiBot – welcher Browser die Doku-Bilder aufnimmt: feste Fassung, Suche, Prüfung.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

// Die Aufnahmen der Doku erklären jede Konsolen-Meldung `error` oder `warning` für einen Fehler
// (scripts/doku/konsole.mjs). Damit entscheidet der Browser über das Ergebnis: Ein Chromium, das
// eine Funktion der Permissions-Policy nicht mehr kennt, warnt auf jeder Seite der App über den
// unbekannten Eintrag und verwirft damit jede Aufnahme. Am 30.11.2026 ist genau das passiert:
// Chromium 159.0.8154.6 meldet „Error with Permissions-Policy header: Unrecognized feature:
// 'browsing-topics'“, das gepinnte Chromium 153.0.8010.12 nicht (beides mit einem kleinen
// HTTP-Server nachgestellt, der nur diese Kopfzeile schickt).
//
// Deshalb steht der Browser hier fest, und zwar genau einmal:
//   - Die Playwright-Fassung kommt aus tools/e2e/playwright-ci/package.json. Das ist dieselbe
//     Liste mit Prüfsummen, aus der die CI in den Jobs `e2e`, `browser` und `apps-browser`
//     installiert. Es gibt bewusst keinen zweiten Pin, der auseinanderlaufen könnte.
//   - Die erwartete Chromium-Fassung steht als CHROMIUM_ERWARTET unten. Damit diese Angabe nicht
//     veraltet, wird sie bei jedem Lauf gegen `playwright-core/browsers.json` des gefundenen
//     Playwright gehalten (pruefeErwartung): Erhöht jemand die Fassung in der CI-Liste und zieht
//     die Konstante nicht nach, sagt die Meldung genau das — und behauptet nicht, der Browser sei
//     der falsche.
//
// Playwright gehört nicht zu den Abhängigkeiten des Projekts (`pnpm install` bleibt schlank). Es
// wird in dieser Reihenfolge gesucht:
//   1. PAIBOT_PLAYWRIGHT – Ordner `node_modules`, in dem Playwright liegt (bewusst gesetzt)
//   2. der Standard-Ordner aus `pnpm doku:browser --einrichten` (siehe standardOrdner)
//   3. die normale Auflösung von Node: `import`, danach `createRequire` (damit auch NODE_PATH,
//      so macht es die CI)
// Passt die gefundene Fassung nicht zum Pin, bricht der Lauf mit einer Meldung ab, die sagt, was
// gefunden wurde und wie man den richtigen Browser bekommt.

import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HIER = path.dirname(fileURLToPath(import.meta.url));

/** Projektstamm (scripts/doku/browser.mjs liegt zwei Ebenen darunter). */
export const WURZEL = path.resolve(HIER, "..", "..");

/** Die Liste mit Prüfsummen, aus der auch die CI installiert. Einziger Ort der Fassung. */
export const PIN_DATEI = path.join("tools", "e2e", "playwright-ci", "package.json");

/**
 * Erwartete Chromium-Fassung des gepinnten Playwright: die Hauptfassung wird verglichen, die
 * volle Fassung steht nur zur Information in der Meldung. Playwright 1.63.0 bringt
 * Chromium 153.0.8010.12 (Revision 1243) mit.
 */
export const CHROMIUM_ERWARTET = { haupt: "153", voll: "153.0.8010.12", revision: "1243" };

/** Der Befehl, der den festgelegten Browser einrichtet. Steht in jeder Fehlermeldung. */
export const EINRICHTEN_BEFEHL = "pnpm doku:browser --einrichten";

/** Fehler des Browser-Schritts: falsche Fassung, fehlender Browser, falsches Chromium. */
export class BrowserFehler extends Error {
  constructor(nachricht) {
    super(nachricht);
    this.name = "BrowserFehler";
  }
}

/** Die im Repo festgelegte Playwright-Fassung (aus der Liste, aus der die CI installiert). */
export function gepinnteFassung(wurzel = WURZEL) {
  const datei = path.join(wurzel, PIN_DATEI);
  let paket;
  try {
    paket = JSON.parse(readFileSync(datei, "utf8"));
  } catch (fehler) {
    throw new BrowserFehler(`${PIN_DATEI} ist nicht lesbar: ${fehler.message}`);
  }
  const fassung = paket?.dependencies?.playwright;
  if (typeof fassung !== "string" || !/^\d+\.\d+\.\d+$/.test(fassung)) {
    throw new BrowserFehler(`${PIN_DATEI} nennt keine feste Playwright-Fassung.`);
  }
  return fassung;
}

/** Ordner, in den `pnpm doku:browser --einrichten` die festgelegte Fassung legt. */
export function standardOrdner(fassung, umgebung = process.env) {
  const zwischenspeicher =
    umgebung.XDG_CACHE_HOME && umgebung.XDG_CACHE_HOME.length > 0
      ? umgebung.XDG_CACHE_HOME
      : path.join(os.homedir(), ".cache");
  return path.join(zwischenspeicher, "paibot", `playwright-${fassung}`);
}

/** Die Fassung des Playwright in diesem `node_modules`-Ordner, oder null. */
function fassungIn(ordner) {
  const datei = path.join(ordner, "playwright", "package.json");
  if (!existsSync(datei)) return null;
  try {
    const fassung = JSON.parse(readFileSync(datei, "utf8"))?.version;
    return typeof fassung === "string" ? fassung : null;
  } catch {
    return null;
  }
}

/** Lädt Playwright aus einem bestimmten `node_modules`-Ordner. */
function ladeAus(ordner) {
  // Von einer Datei neben diesem `node_modules` aus auflösen, damit Node das Paket dort findet.
  const nachbar = pathToFileURL(path.join(path.dirname(ordner), "paibot-doku-browser.js")).href;
  const modul = createRequire(nachbar)("playwright");
  return modul.chromium ? modul : modul.default;
}

/**
 * Sucht Playwright in der oben beschriebenen Reihenfolge.
 *
 * `ordner` ist das `node_modules`, aus dem geladen wurde, oder null bei der normalen Auflösung —
 * nur daraus lässt sich lesen, welches Chromium diese Fassung mitbringt (pruefeErwartung).
 * @returns {Promise<{ playwright: unknown, fassung: string | null, quelle: string, ordner: string | null }>}
 */
export async function ladePlaywright({ wurzel = WURZEL, umgebung = process.env } = {}) {
  const pin = gepinnteFassung(wurzel);

  const gesetzt = umgebung.PAIBOT_PLAYWRIGHT;
  if (gesetzt && gesetzt.length > 0) {
    const fassung = fassungIn(gesetzt);
    if (fassung === null) {
      throw new BrowserFehler(
        `PAIBOT_PLAYWRIGHT zeigt auf „${gesetzt}“, dort liegt kein Playwright.\n` +
          `Erwartet wird ein Ordner „node_modules“ mit Playwright ${pin}.`,
      );
    }
    return {
      playwright: ladeAus(gesetzt),
      fassung,
      quelle: `PAIBOT_PLAYWRIGHT (${gesetzt})`,
      ordner: gesetzt,
    };
  }

  const standard = path.join(standardOrdner(pin, umgebung), "node_modules");
  const imStandard = fassungIn(standard);
  if (imStandard !== null) {
    return {
      playwright: ladeAus(standard),
      fassung: imStandard,
      quelle: standard,
      ordner: standard,
    };
  }

  try {
    const modul = await import("playwright");
    const geladen = modul.chromium ? modul : modul.default;
    return {
      playwright: geladen,
      fassung: fassungDerAufloesung(wurzel),
      quelle: "Auflösung (import)",
      ordner: ordnerDerAufloesung(wurzel),
    };
  } catch {
    // Global installiert (npm i -g): ESM findet es nicht, CommonJS über NODE_PATH schon.
  }
  try {
    const require_ = createRequire(path.join(wurzel, "package.json"));
    const modul = require_("playwright");
    const geladen = modul.chromium ? modul : modul.default;
    return {
      playwright: geladen,
      fassung: fassungDerAufloesung(wurzel),
      quelle: "Auflösung (NODE_PATH oder node_modules)",
      ordner: ordnerDerAufloesung(wurzel),
    };
  } catch {
    throw new BrowserFehler(fehltMeldung(pin, standard));
  }
}

/** Das `node_modules`, in dem die normale Auflösung Playwright findet, oder null. */
function ordnerDerAufloesung(wurzel) {
  try {
    const require_ = createRequire(path.join(wurzel, "package.json"));
    const datei = require_.resolve("playwright/package.json");
    // …/node_modules/playwright/package.json → …/node_modules
    return path.dirname(path.dirname(datei));
  } catch {
    return null;
  }
}

/** Die Fassung des über die normale Auflösung gefundenen Playwright, oder null. */
function fassungDerAufloesung(wurzel) {
  try {
    const require_ = createRequire(path.join(wurzel, "package.json"));
    const fassung = require_(require_.resolve("playwright/package.json"))?.version;
    return typeof fassung === "string" ? fassung : null;
  } catch {
    return null;
  }
}

/** Meldung, wenn gar kein Playwright da ist. */
function fehltMeldung(pin, standard) {
  return (
    "Für die Doku-Bilder wird Playwright gebraucht; es gehört nicht zum Projekt.\n" +
    `Festgelegt ist Fassung ${pin} mit Chromium ${CHROMIUM_ERWARTET.voll}.\n` +
    `Einrichten (einmalig, legt alles unter ${standard} ab):\n` +
    `  ${EINRICHTEN_BEFEHL}\n` +
    "Danach den Lauf wiederholen."
  );
}

/**
 * Passt die gefundene Playwright-Fassung zum Pin? Sonst BrowserFehler mit klarer Meldung.
 * @returns {string} die geprüfte Fassung
 */
export function pruefeFassung(gefunden, { wurzel = WURZEL, umgebung = process.env, quelle } = {}) {
  const pin = gepinnteFassung(wurzel);
  const standard = path.join(standardOrdner(pin, umgebung), "node_modules");
  if (gefunden === null) {
    throw new BrowserFehler(
      "Die Fassung des gefundenen Playwright ist nicht lesbar, deshalb ist der Browser nicht " +
        `festgelegt.\nFestgelegt ist ${pin} (${PIN_DATEI}).\n` +
        `Herkunft: ${quelle ?? "unbekannt"}\n` +
        `Richtige Fassung einrichten:\n  ${EINRICHTEN_BEFEHL}`,
    );
  }
  if (gefunden !== pin) {
    throw new BrowserFehler(
      `Falscher Browser: Playwright ${gefunden} statt der festgelegten Fassung ${pin}.\n` +
        `Herkunft: ${quelle ?? "unbekannt"}\n` +
        "Die Aufnahmen der Doku zählen jede Konsolen-Meldung als Fehler. Eine andere Fassung " +
        "bringt ein anderes Chromium mit, und ein anderes Chromium warnt über Einträge der " +
        "Permissions-Policy, die es nicht mehr kennt — damit wird jede Aufnahme verworfen.\n" +
        `Festgelegt: Playwright ${pin} mit Chromium ${CHROMIUM_ERWARTET.voll} (${PIN_DATEI}).\n` +
        `Einrichten:\n  ${EINRICHTEN_BEFEHL}\n` +
        `Danach wird ${standard} von allein benutzt; eine andere Fassung im Pfad oder in ` +
        "NODE_PATH stört dann nicht mehr.",
    );
  }
  return gefunden;
}

/** Die Chromium-Angaben, die das gefundene Playwright selbst mitbringt, oder null. */
export function chromiumDesPakets(ordner) {
  try {
    // `browsers.json` steht nicht in den `exports` von playwright-core und ist deshalb nicht
    // auflösbar. Auflösen lässt sich dessen `package.json`; die Datei liegt daneben.
    const nachbar = pathToFileURL(path.join(path.dirname(ordner), "paibot-doku-browser.js")).href;
    const paket = createRequire(nachbar).resolve("playwright-core/package.json");
    const datei = path.join(path.dirname(paket), "browsers.json");
    if (!existsSync(datei)) return null;
    const liste = JSON.parse(readFileSync(datei, "utf8"));
    const eintrag = liste?.browsers?.find((browser) => browser.name === "chromium");
    if (!eintrag?.revision || !eintrag?.browserVersion) return null;
    return { revision: String(eintrag.revision), voll: String(eintrag.browserVersion) };
  } catch {
    return null;
  }
}

/**
 * Hält CHROMIUM_ERWARTET gegen das, was das gefundene Playwright selbst angibt. Das ist der
 * Wächter über die Konstante: Ohne ihn würde eine Erhöhung der Playwright-Fassung ohne Nachziehen
 * der Konstante auf jeder Maschine „Falscher Browser“ melden, obwohl der Browser der im Repo
 * festgelegte ist. Hier kommt stattdessen eine Meldung, die sagt, was zu tun ist.
 *
 * Lässt sich die Angabe nicht lesen, wird nicht gemeckert: Dann bleibt die Prüfung von
 * pruefeChromium, die den wirklich laufenden Browser vergleicht.
 */
export function pruefeErwartung(ordner, { wurzel = WURZEL } = {}) {
  const laut = typeof ordner === "string" ? chromiumDesPakets(ordner) : ordner;
  if (laut === null || laut === undefined) return null;
  if (laut.revision === CHROMIUM_ERWARTET.revision && laut.voll === CHROMIUM_ERWARTET.voll) {
    return laut;
  }
  throw new BrowserFehler(
    `Die Erwartung im Repo ist veraltet: Playwright ${gepinnteFassung(wurzel)} bringt ` +
      `Chromium ${laut.voll} (Revision ${laut.revision}) mit, CHROMIUM_ERWARTET nennt aber ` +
      `${CHROMIUM_ERWARTET.voll} (Revision ${CHROMIUM_ERWARTET.revision}).\n` +
      "Das ist kein falscher Browser, sondern eine nicht nachgezogene Angabe. Wer die Fassung in " +
      `${PIN_DATEI} erhöht, muss CHROMIUM_ERWARTET in scripts/doku/browser.mjs nachziehen und ` +
      "danach eine Aufnahme der App machen: Ein neueres Chromium kann über Einträge der " +
      "Permissions-Policy warnen, die es nicht mehr kennt, und verwirft dann jede Aufnahme.",
  );
}

/** Passt die Fassung des laufenden Chromium zur Erwartung? Sonst BrowserFehler. */
export function pruefeChromium(gefunden, { wurzel = WURZEL } = {}) {
  const haupt = typeof gefunden === "string" ? (gefunden.split(".")[0] ?? "") : "";
  if (haupt !== CHROMIUM_ERWARTET.haupt) {
    throw new BrowserFehler(
      `Falscher Browser: Chromium ${gefunden || "unbekannt"} statt Hauptfassung ` +
        `${CHROMIUM_ERWARTET.haupt} (erwartet ${CHROMIUM_ERWARTET.voll}, Revision ` +
        `${CHROMIUM_ERWARTET.revision}).\n` +
        `Das gehört zu Playwright ${gepinnteFassung(wurzel)}. Ein abweichendes Chromium kennt ` +
        "andere Einträge der Permissions-Policy und warnt über die Kopfzeilen der App; die " +
        "Aufnahme wird dann verworfen.\n" +
        `Richtigen Browser holen:\n  ${EINRICHTEN_BEFEHL}`,
    );
  }
  return gefunden;
}

/**
 * Lädt Playwright, prüft die Fassung, startet Chromium und prüft dessen Fassung.
 * @returns {Promise<{ browser: unknown, fassung: string, chromium: string, quelle: string }>}
 */
export async function starteChromium({
  wurzel = WURZEL,
  umgebung = process.env,
  optionen = {},
} = {}) {
  const { playwright, fassung, quelle, ordner } = await ladePlaywright({ wurzel, umgebung });
  pruefeFassung(fassung, { wurzel, umgebung, quelle });
  if (ordner !== null) pruefeErwartung(ordner, { wurzel });
  const browser = await playwright.chromium.launch(optionen);
  const chromium = browser.version();
  try {
    pruefeChromium(chromium, { wurzel });
  } catch (fehler) {
    await browser.close();
    throw fehler;
  }
  return { browser, fassung, chromium, quelle };
}
