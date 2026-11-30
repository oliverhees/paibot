/**
 * PaiBot – Test: Der Browser der Doku-Bilder ist im Repo festgelegt und wird geprüft.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const lesen = (rel: string) => readFileSync(path.join(ROOT, rel), "utf8");

const modul = (await import(
  pathToFileURL(path.join(ROOT, "scripts/doku/browser.mjs")).href
)) as unknown as {
  CHROMIUM_ERWARTET: { haupt: string; voll: string; revision: string };
  EINRICHTEN_BEFEHL: string;
  PIN_DATEI: string;
  BrowserFehler: new (nachricht: string) => Error;
  gepinnteFassung: (wurzel?: string) => string;
  standardOrdner: (fassung: string, umgebung?: Record<string, string>) => string;
  pruefeFassung: (
    gefunden: string | null,
    optionen?: { wurzel?: string; umgebung?: Record<string, string>; quelle?: string },
  ) => string;
  pruefeChromium: (gefunden: string, optionen?: { wurzel?: string }) => string;
  pruefeErwartung: (
    laut: { revision: string; voll: string } | string | null,
    optionen?: { wurzel?: string },
  ) => { revision: string; voll: string } | null;
  chromiumDesPakets: (ordner: string) => { revision: string; voll: string } | null;
};

const {
  CHROMIUM_ERWARTET,
  EINRICHTEN_BEFEHL,
  BrowserFehler,
  gepinnteFassung,
  standardOrdner,
  pruefeFassung,
  pruefeChromium,
  pruefeErwartung,
  chromiumDesPakets,
} = modul;

describe("Browser der Doku-Bilder: festgelegte Fassung", () => {
  it("die Fassung kommt aus der Liste, aus der auch die CI installiert – kein zweiter Pin", () => {
    const paket = JSON.parse(lesen("tools/e2e/playwright-ci/package.json")) as {
      dependencies: Record<string, string>;
    };
    expect(gepinnteFassung()).toBe(paket.dependencies.playwright);
    const ci = lesen(".github/workflows/ci.yml");
    expect(ci).toContain(`PLAYWRIGHT_VERSION: ${gepinnteFassung()}`);
    // Die Fassung steht nicht noch ein zweites Mal im Modul selbst.
    expect(lesen("scripts/doku/browser.mjs")).not.toContain(`"${gepinnteFassung()}"`);
  });

  it("die erwartete Chromium-Fassung passt zur Hauptfassung", () => {
    expect(CHROMIUM_ERWARTET.voll.startsWith(`${CHROMIUM_ERWARTET.haupt}.`)).toBe(true);
    expect(CHROMIUM_ERWARTET.revision).toMatch(/^\d+$/);
  });

  it("der Standard-Ordner trägt die Fassung im Namen und achtet auf XDG_CACHE_HOME", () => {
    expect(standardOrdner("1.63.0", { XDG_CACHE_HOME: "/tmp/zwischen" })).toBe(
      path.join("/tmp/zwischen", "paibot", "playwright-1.63.0"),
    );
    expect(standardOrdner("1.63.0", {})).toBe(
      path.join(os.homedir(), ".cache", "paibot", "playwright-1.63.0"),
    );
  });
});

describe("Browser der Doku-Bilder: klare Meldung bei falschem Browser", () => {
  it("die festgelegte Fassung geht durch", () => {
    expect(pruefeFassung(gepinnteFassung())).toBe(gepinnteFassung());
  });

  it("eine andere Fassung bricht ab und nennt beide Fassungen, Herkunft und den Befehl", () => {
    let fehler: unknown;
    try {
      pruefeFassung("1.65.1", { quelle: "NODE_PATH (/tmp/pw/node_modules)" });
    } catch (gefangen) {
      fehler = gefangen;
    }
    expect(fehler).toBeInstanceOf(BrowserFehler);
    const text = (fehler as Error).message;
    expect(text).toContain("1.65.1");
    expect(text).toContain(gepinnteFassung());
    expect(text).toContain("/tmp/pw/node_modules");
    expect(text).toContain(EINRICHTEN_BEFEHL);
  });

  it("eine unlesbare Fassung bricht ab (nicht festgelegt zählt als falsch)", () => {
    expect(() => pruefeFassung(null)).toThrow(BrowserFehler);
  });

  it("das erwartete Chromium geht durch, Chromium 159 bricht ab", () => {
    expect(pruefeChromium(CHROMIUM_ERWARTET.voll)).toBe(CHROMIUM_ERWARTET.voll);
    expect(pruefeChromium(`${CHROMIUM_ERWARTET.haupt}.0.9999.1`)).toContain(
      CHROMIUM_ERWARTET.haupt,
    );
    let fehler: unknown;
    try {
      pruefeChromium("159.0.8154.6");
    } catch (gefangen) {
      fehler = gefangen;
    }
    expect(fehler).toBeInstanceOf(BrowserFehler);
    const text = (fehler as Error).message;
    expect(text).toContain("159.0.8154.6");
    expect(text).toContain(CHROMIUM_ERWARTET.voll);
    expect(text).toContain(EINRICHTEN_BEFEHL);
  });
});

describe("Browser der Doku-Bilder: das Aufnahme-Skript benutzt die Prüfung", () => {
  const skript = lesen("scripts/doku-screenshots.mjs");

  it("es startet Chromium über das Modul und nicht mehr selbst", () => {
    expect(skript).toContain('import { BrowserFehler, starteChromium } from "./doku/browser.mjs"');
    expect(skript).toContain("await starteChromium()");
    expect(skript).not.toContain("chromium.launch()");
    expect(skript).not.toContain("loadPlaywright");
  });

  it("der ungepinnte Installationsweg steht in keinem Skript und in keiner Doku mehr", () => {
    for (const datei of [
      "scripts/doku-screenshots.mjs",
      "scripts/doku/browser.mjs",
      "scripts/doku-browser.mjs",
      "docs/README.md",
      "docs/entwickeln.md",
      "docs/architektur.md",
    ]) {
      expect(lesen(datei), datei).not.toContain("npm install -g playwright");
    }
  });

  it("der Prüfschritt hat ein eigenes Skript in package.json", () => {
    const paket = JSON.parse(lesen("package.json")) as { scripts: Record<string, string> };
    expect(paket.scripts["doku:browser"]).toBe("node scripts/doku-browser.mjs");
  });
});

describe("Browser der Doku-Bilder: der Wächter über CHROMIUM_ERWARTET", () => {
  // Die Chromium-Fassung ist eine Konstante im Modul, die Playwright-Fassung nicht. Ohne diesen
  // Wächter würde eine Erhöhung des Pins ohne Nachziehen der Konstante auf jeder Maschine
  // „Falscher Browser“ melden, obwohl der Browser der im Repo festgelegte ist.

  it("stimmt die Angabe des Pakets mit der Konstante, geht sie durch", () => {
    const laut = { revision: CHROMIUM_ERWARTET.revision, voll: CHROMIUM_ERWARTET.voll };
    expect(pruefeErwartung(laut)).toEqual(laut);
  });

  it("eine andere Fassung des Pakets meldet die veraltete Angabe, nicht den falschen Browser", () => {
    let fehler: unknown;
    try {
      pruefeErwartung({ revision: "1255", voll: "159.0.8154.6" });
    } catch (gefangen) {
      fehler = gefangen;
    }
    expect(fehler).toBeInstanceOf(BrowserFehler);
    const text = (fehler as Error).message;
    expect(text).toContain("Die Erwartung im Repo ist veraltet");
    expect(text).toContain("159.0.8154.6");
    expect(text).toContain("1255");
    expect(text).toContain(CHROMIUM_ERWARTET.voll);
    expect(text).toContain("CHROMIUM_ERWARTET");
    // Gerade nicht die Meldung für einen falschen Browser: die würde in die Irre führen.
    expect(text).not.toContain("Falscher Browser");
  });

  it("eine nicht lesbare Angabe lässt die Prüfung des laufenden Browsers machen", () => {
    expect(pruefeErwartung(null)).toBeNull();
  });

  it("das Aufnahme-Skript läuft über starteChromium, das den Wächter aufruft", () => {
    const quelle = lesen("scripts/doku/browser.mjs");
    expect(quelle).toContain("pruefeErwartung(ordner, { wurzel })");
  });

  it("auch der Prüfschritt ruft den Wächter auf", () => {
    expect(lesen("scripts/doku-browser.mjs")).toContain("pruefeErwartung(ordner)");
  });

  // Nur auf einer eingerichteten Maschine: `browsers.json` steht nicht in den `exports` von
  // playwright-core, lässt sich also nicht einfach auflösen. Ob der Weg dorthin stimmt, zeigt
  // sich erst an einer echten Installation — ein Test mit erfundenen Werten hätte den Fehler
  // nicht gefunden.
  const eingerichtet = path.join(standardOrdner(gepinnteFassung()), "node_modules");
  const istDa = existsSync(path.join(eingerichtet, "playwright-core", "package.json"));

  it.skipIf(!istDa)("liest die Angaben aus einer echten Installation des Pins", () => {
    const laut = chromiumDesPakets(eingerichtet);
    expect(laut, "browsers.json des gepinnten Playwright ist nicht lesbar").not.toBeNull();
    expect(laut).toEqual({
      revision: CHROMIUM_ERWARTET.revision,
      voll: CHROMIUM_ERWARTET.voll,
    });
  });
});
