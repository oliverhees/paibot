/**
 * PaiBot – prüft und richtet den festgelegten Browser für die Doku-Bilder ein.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

// Prüft und richtet den Browser ein, mit dem die Doku-Bilder aufgenommen werden.
//
//   pnpm doku:browser                 kurzer Prüfschritt: ist der festgelegte Browser da?
//   pnpm doku:browser --einrichten    die festgelegte Fassung samt Chromium installieren
//
// Festgelegt ist die Playwright-Fassung aus tools/e2e/playwright-ci/package.json — dieselbe Liste
// mit Prüfsummen, aus der die CI installiert (scripts/doku/browser.mjs erklärt, warum der Browser
// über das Ergebnis einer Aufnahme entscheidet).
//
// `--einrichten` geht nach dem Rezept der CI: die gesperrte Liste in einen Ordner außerhalb des
// Projekts kopieren, `npm ci --ignore-scripts` (jedes Paket gegen seine Prüfsumme), danach
// Chromium über die Playwright-Befehlszeile. Der Ordner steht fest, damit `pnpm doku:screenshots`
// ihn ohne NODE_PATH findet.
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";

import {
  BrowserFehler,
  CHROMIUM_ERWARTET,
  EINRICHTEN_BEFEHL,
  gepinnteFassung,
  ladePlaywright,
  PIN_DATEI,
  pruefeChromium,
  pruefeErwartung,
  pruefeFassung,
  standardOrdner,
  WURZEL,
} from "./doku/browser.mjs";

const args = process.argv.slice(2);
const einrichten = args.includes("--einrichten");
const unbekannt = args.filter((arg) => arg !== "--einrichten");
if (unbekannt.length > 0) {
  console.error(`Unbekannter Schalter: ${unbekannt.join(", ")}`);
  console.error("Aufruf: pnpm doku:browser [--einrichten]");
  process.exit(1);
}

/** Ein Programm laufen lassen und auf sein Ende warten; Ausgabe geht direkt durch. */
function laufe(befehl, argumente, optionen = {}) {
  return new Promise((aufloesen, ablehnen) => {
    const kind = spawn(befehl, argumente, { stdio: "inherit", ...optionen });
    kind.once("error", ablehnen);
    kind.once("exit", (code) => {
      if (code === 0) aufloesen();
      else ablehnen(new Error(`${befehl} ${argumente.join(" ")} endete mit ${code}`));
    });
  });
}

async function richteEin(fassung) {
  const ordner = standardOrdner(fassung);
  const quelle = path.join(WURZEL, path.dirname(PIN_DATEI));
  console.log(`Richte Playwright ${fassung} mit Chromium ${CHROMIUM_ERWARTET.voll} ein.`);
  console.log(`Ordner: ${ordner}`);
  mkdirSync(ordner, { recursive: true });
  for (const datei of ["package.json", "package-lock.json"]) {
    copyFileSync(path.join(quelle, datei), path.join(ordner, datei));
  }
  await laufe("npm", ["ci", "--no-audit", "--no-fund", "--ignore-scripts"], { cwd: ordner });
  const cli = path.join(ordner, "node_modules", "playwright", "cli.js");
  await laufe(process.execPath, [cli, "install", "chromium"], { cwd: ordner });
  console.log("");
  console.log("Fertig. Jetzt die Prüfung:");
}

async function pruefe() {
  const pin = gepinnteFassung();
  const { playwright, fassung, quelle, ordner } = await ladePlaywright();
  console.log(`Festgelegt:  Playwright ${pin} (${PIN_DATEI})`);
  console.log(
    `             Chromium ${CHROMIUM_ERWARTET.voll}, Revision ${CHROMIUM_ERWARTET.revision}`,
  );
  console.log(`Gefunden:    Playwright ${fassung ?? "unbekannt"}`);
  console.log(`Herkunft:    ${quelle}`);
  pruefeFassung(fassung, { quelle });
  // Hält CHROMIUM_ERWARTET gegen das, was die gefundene Fassung selbst angibt. Dadurch meldet
  // eine erhöhte Playwright-Fassung mit nicht nachgezogener Konstante das, was wirklich zu tun
  // ist, statt den Browser für falsch zu erklären.
  if (ordner !== null) pruefeErwartung(ordner);
  const browser = await playwright.chromium.launch();
  let chromium;
  try {
    chromium = browser.version();
  } finally {
    await browser.close();
  }
  console.log(`             Chromium ${chromium}`);
  pruefeChromium(chromium);
  console.log("");
  console.log(
    "Der festgelegte Browser ist da. Aufnahmen der Doku sind auf dieser Maschine gleich.",
  );
}

try {
  const pin = gepinnteFassung();
  if (einrichten) await richteEin(pin);
  await pruefe();
} catch (fehler) {
  console.error("");
  console.error(fehler instanceof BrowserFehler ? fehler.message : `FEHLER: ${fehler.message}`);
  if (!einrichten && !(fehler instanceof BrowserFehler)) {
    console.error(`Einrichten:\n  ${EINRICHTEN_BEFEHL}`);
  }
  process.exit(1);
}
