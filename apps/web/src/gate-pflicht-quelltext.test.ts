/**
 * PaiBot – Tor-Pflicht im Quelltext: Jede Route-Datei unter `app` exportiert nur Handler über den
 * Rahmen `route(…)` (Ausnahmen: Health und Ereignis-Strom, beide nur `GET`); es gibt keine Server
 * Actions und kein `pages/api`. Schreibende Zugriffsfunktionen aus `@paibot/db` (aus deren
 * Quelltext ermittelt) rufen in Web-App und Worker nur die genannten Dateien auf; niemand schreibt
 * mit eigenem SQL oder über Tabellen-Objekte an den Zugriffsfunktionen vorbei.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-21
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as db from "@paibot/db";
import { describe, expect, it, vi } from "vitest";
import { rahmenVon } from "./lib/api/route";
import { API_ROUTEN, type RoutenName, routenOrdner } from "./lib/routen";

vi.setConfig({ testTimeout: 60_000 });

const SRC = fileURLToPath(new URL(".", import.meta.url));
const APP = path.join(SRC, "app");
const WORKER_SRC = fileURLToPath(new URL("../../worker/src", import.meta.url));
const REPO_SRC = fileURLToPath(new URL("../../../packages/db/src/repo", import.meta.url));

const METHODEN = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"] as const;
/** Routen mit eigener Antwortform ohne Rahmen; beide nur `GET`, beide verändern nichts. */
const EIGENE_FORM: readonly RoutenName[] = ["health", "ereignisse"];

function dateien(ordner: string, passt: (name: string) => boolean): string[] {
  const liste: string[] = [];
  if (!existsSync(ordner)) return liste;
  for (const eintrag of readdirSync(ordner)) {
    if (eintrag === "node_modules" || eintrag === ".next" || eintrag === "dist") continue;
    const voll = path.join(ordner, eintrag);
    if (statSync(voll).isDirectory()) liste.push(...dateien(voll, passt));
    else if (passt(eintrag)) liste.push(voll);
  }
  return liste;
}

const istQuelltext = (n: string) => /\.(ts|tsx|mts|js|mjs|jsx)$/.test(n);
const istTest = (datei: string) =>
  /\.test\.(ts|tsx)$/.test(datei) || /(^|\/)(testing|testhilfe)\.ts$/.test(datei);

/** Quelltext ohne Kommentare (Block und Zeile), damit Erklärungen nicht als Code zählen. */
function ohneKommentare(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

function rel(datei: string): string {
  return path
    .relative(path.join(SRC, "..", ".."), datei)
    .split(path.sep)
    .join("/");
}

// ---------------------------------------------------------------------------------------------
// Schreibende Zugriffsfunktionen, aus dem Quelltext von packages/db/src/repo ermittelt
// ---------------------------------------------------------------------------------------------

const SCHREIBT =
  /\.(insert|update|delete)\(|\binsert\s+into\b|\bdelete\s+from\b|\bupdate\s+"?[a-z_."]+"?\s+set\b|\btruncate\b/i;

/** Bereich (`repo.<bereich>`) → Datei, aus `repo/index.ts`. */
function bereiche(): Map<string, string> {
  const index = readFileSync(path.join(REPO_SRC, "index.ts"), "utf8");
  const karte = new Map<string, string>();
  for (const m of index.matchAll(/export \* as (\w+) from "\.\/(\w+)"/g)) {
    karte.set(m[1] as string, m[2] as string);
  }
  return karte;
}

/** Funktionen einer Datei mit ihrem Rumpf (bis zur nächsten Deklaration auf oberster Ebene). */
function funktionen(text: string): Map<string, { rumpf: string; exportiert: boolean }> {
  const karte = new Map<string, { rumpf: string; exportiert: boolean }>();
  const kopf =
    /^(export\s+)?(?:async\s+)?function\s*\*?\s*(\w+)|^(export\s+)?const\s+(\w+)\s*=\s*(?:async\s*)?\(/gm;
  const treffer = [...text.matchAll(kopf)];
  for (const [i, m] of treffer.entries()) {
    const ende = treffer[i + 1]?.index ?? text.length;
    const name = (m[2] ?? m[4]) as string;
    karte.set(name, {
      rumpf: text.slice(m.index, ende),
      exportiert: m[1] !== undefined || m[3] !== undefined,
    });
  }
  return karte;
}

/**
 * Benannte Importe aus Nachbardateien des Ordners: lokaler Name → `datei#name`. Ohne das wäre ein
 * Aufruf über `import { x } from "./datei"` für die Auflösung unsichtbar, und eine schreibende
 * Funktion, die nur so gerufen wird, fiele aus der Prüfung heraus.
 */
function benannteImporte(text: string): Map<string, string> {
  const lokal = new Map<string, string>();
  for (const m of text.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*"\.\/(\w+)"/g)) {
    const ziel = m[2] as string;
    for (const teil of (m[1] as string).split(",")) {
      const rein = teil.replace(/\btype\b/, "").trim();
      if (rein === "") continue;
      const [orig, alias] = rein.split(/\s+as\s+/) as [string, string | undefined];
      lokal.set(alias ?? orig, `${ziel}#${orig}`);
    }
  }
  return lokal;
}

/**
 * Die Auflösung selbst, über übergebene Quelltexte (Datei ohne Endung → Text). Getrennt von den
 * Dateien auf der Platte, damit eine Gegenprobe sie mit erfundenen Dateien treffen kann.
 */
function schreibendeAus(
  quellen: ReadonlyMap<string, string>,
  dateiZuBereich: ReadonlyMap<string, string>,
): Set<string> {
  const alle = new Map<string, { rumpf: string; exportiert: boolean; datei: string }>();
  const importe = new Map<string, Map<string, string>>(); // datei → lokaler Name → datei
  const benannt = new Map<string, Map<string, string>>(); // datei → lokaler Name → datei#name
  for (const [basis, rohtext] of quellen) {
    const text = ohneKommentare(rohtext);
    const lokal = new Map<string, string>();
    for (const m of text.matchAll(/import \* as (\w+) from "\.\/(\w+)"/g)) {
      lokal.set(m[1] as string, m[2] as string);
    }
    importe.set(basis, lokal);
    benannt.set(basis, benannteImporte(text));
    for (const [name, f] of funktionen(text)) alle.set(`${basis}#${name}`, { ...f, datei: basis });
  }
  const schreibend = new Set<string>();
  for (const [schluessel, f] of alle) if (SCHREIBT.test(f.rumpf)) schreibend.add(schluessel);
  // Bis nichts mehr dazukommt: wer eine schreibende Funktion ruft, schreibt auch.
  for (let neu = true; neu; ) {
    neu = false;
    for (const [schluessel, f] of alle) {
      if (schreibend.has(schluessel)) continue;
      const ruft = [...schreibend].some((s) => {
        const [datei, name] = s.split("#") as [string, string];
        if (datei === f.datei && new RegExp(`\\b${name}\\(`).test(f.rumpf)) return true;
        for (const [alias, ziel] of importe.get(f.datei) ?? []) {
          if (ziel === datei && f.rumpf.includes(`${alias}.${name}(`)) return true;
        }
        for (const [lokal, ziel] of benannt.get(f.datei) ?? []) {
          if (ziel === s && new RegExp(`\\b${lokal}\\(`).test(f.rumpf)) return true;
        }
        return false;
      });
      if (ruft) {
        schreibend.add(schluessel);
        neu = true;
      }
    }
  }
  const ergebnis = new Set<string>();
  for (const s of schreibend) {
    const [datei, name] = s.split("#") as [string, string];
    const bereich = dateiZuBereich.get(datei);
    if (bereich !== undefined && alle.get(s)?.exportiert) ergebnis.add(`${bereich}.${name}`);
  }
  // `repo.withTransaction` schreibt selbst nichts, `repo.StatuswechselError` ist ein Fehler-Typ.
  return ergebnis;
}

/** Alle schreibenden Funktionen als `bereich.funktion`, auch über Aufrufe innerhalb von repo. */
function schreibendeFunktionen(): Set<string> {
  const karte = bereiche();
  const quellen = new Map<string, string>();
  for (const datei of readdirSync(REPO_SRC).filter((d) => d.endsWith(".ts") && !istTest(d))) {
    quellen.set(datei.replace(/\.ts$/, ""), readFileSync(path.join(REPO_SRC, datei), "utf8"));
  }
  return schreibendeAus(quellen, new Map([...karte].map(([b, d]) => [d, b])));
}

/** Aufrufe schreibender Funktionen in einer Datei: `repo.x.y(`, `x.y(` nach Import aus `/repo`. */
function schreibAufrufe(text: string, schreibend: ReadonlySet<string>): string[] {
  const funde = new Set<string>();
  for (const m of text.matchAll(/\brepo\.(\w+)\.(\w+)\b/g)) {
    const name = `${m[1]}.${m[2]}`;
    if (schreibend.has(name)) funde.add(name);
  }
  for (const imp of text.matchAll(/import\s*\{([^}]*)\}\s*from\s*"@paibot\/db\/repo"/g)) {
    for (const teil of (imp[1] as string).split(",")) {
      const [orig, alias] = teil
        .replace(/\btype\b/, "")
        .trim()
        .split(/\s+as\s+/);
      if (!orig) continue;
      const lokal = alias ?? orig;
      for (const m of text.matchAll(new RegExp(`\\b${lokal}\\.(\\w+)\\b`, "g"))) {
        const name = `${orig}.${m[1]}`;
        if (schreibend.has(name)) funde.add(name);
      }
    }
  }
  return [...funde].sort();
}

/**
 * Dateien, die schreiben dürfen, mit Begründung. `aktion`: Aktionen hinter Routen bzw. Läufen;
 * dass sie nur in der Ausführung des Tors schreiben, prüft `gate-pflicht.test.ts` (Web) bzw.
 * `apps/worker/src/gate-pflicht.test.ts`. `betrieb`: Zustand von Zugang und Betrieb, der vor oder
 * neben jeder Aktion nötig ist; die Liste der Funktionen ist hier abschließend.
 */
const ERLAUBT: Record<string, { art: "aktion" } | { art: "betrieb"; nur: readonly string[] }> = {
  // Apps: Schreiben nur in der Ausführung der Aktionen (verbinden, bestätigen, Zugriff, trennen);
  // `abgleich.ts` wird nur aus der Ausführung von `app.verbinden` aufgerufen.
  "web/src/lib/apps/abgleich.ts": { art: "aktion" },
  "web/src/lib/apps/verwaltung.ts": { art: "aktion" },
  "web/src/lib/bot/bot.ts": { art: "aktion" },
  "web/src/lib/chat/aktionen.ts": { art: "aktion" },
  "web/src/lib/einstellungen/grenzen.ts": { art: "aktion" },
  "web/src/lib/modelle/anbieter.ts": { art: "aktion" },
  "web/src/lib/modelle/regeln.ts": { art: "aktion" },
  "web/src/lib/modelle/verwaltung.ts": { art: "aktion" },
  "web/src/lib/schleuse/schleuse.ts": { art: "aktion" },
  "web/src/lib/zugang/anmeldung.ts": { art: "aktion" },
  "web/src/lib/zugang/einrichtung.ts": { art: "aktion" },
  "web/src/lib/zugang/hinweis.ts": { art: "aktion" },
  // Zähler der Rate-Limits: vor jeder weiteren Arbeit, auch vor dem Tor; Sperren der Anmeldung
  // aufheben (Ausweg im Migrations-Schritt).
  "web/src/lib/rate-limit.ts": {
    art: "betrieb",
    nur: [
      "rateLimit.hit",
      "rateLimit.reset",
      "rateLimit.deleteByPrefix",
      "rateLimit.deleteOlderThan",
    ],
  },
  // Einrichtungs-Code: entsteht vor der Einrichtung, wenn es noch keinen Signaturschlüssel gibt.
  "web/src/lib/zugang/einrichtungs-code.ts": {
    art: "betrieb",
    nur: ["settings.ensure", "settings.setSetupCode"],
  },
  // Migrations-Schritt: offenen Einrichtungs-Code verwerfen, Sperren der Anmeldung aufheben.
  "web/src/lib/betrieb.ts": {
    art: "betrieb",
    nur: ["settings.clearSetupCode", "rateLimit.deleteByPrefix"],
  },
  // Sitzungen: anlegen/beenden rufen nur die Aktionen (Anmelden, Abmelden, Einrichtung) in ihrer
  // Ausführung; verlängern und abgelaufene beenden gehört zur Prüfung jeder Anfrage.
  "web/src/lib/zugang/sitzung.ts": {
    art: "betrieb",
    nur: ["sessions.create", "sessions.end", "sessions.extend"],
  },
  // Worker: Lauf als fehlgeschlagen markieren, wenn er abstürzt (Lebenszyklus, keine Aktion).
  "worker/src/lauf.ts": { art: "betrieb", nur: ["events.append", "runs.finish"] },
  // Worker: gemessener Zustand der Datenschleuse (eine Zeile, Betriebszustand, keine Aktion).
  "worker/src/schleuse-meldung.ts": { art: "betrieb", nur: ["schleuse.report"] },
  // Not-Aus umschalten (Aktion hinter `PUT /api/notaus`).
  "web/src/lib/notaus/notaus.ts": { art: "aktion" },
  // Bots und Teams verwalten: Schreiben nur in der Ausführung der Aktionen (anlegen, pausieren,
  // löschen, einem Team zuordnen; Team anlegen, ändern, löschen).
  "web/src/lib/teams/verwaltung.ts": { art: "aktion" },
  // Team-Entwürfe: Schreiben nur in der Ausführung der Aktionen (erstellen, verwerfen, anlegen,
  // zurücknehmen). Das Anlegen ist dabei eine Transaktion in `repo.entwuerfe.anwenden`.
  "web/src/lib/team/entwurf/verwaltung.ts": { art: "aktion" },
  // Fäden: Schreiben nur in der Ausführung der Aktionen – einen Faden anlegen (`faden.anlegen`),
  // im Faden schreiben (`nachricht.senden`, mit Auftragsbaum, Lauf und Stand des Kopfes) und ihn
  // stoppen (`auftrag.abbrechen`), sein Ergebnis abnehmen (`auftrag.abnehmen`) oder mit Grund
  // zurückgeben (`auftrag.zurueckgeben`).
  "web/src/lib/faden/abnahme.ts": { art: "aktion" },
  "web/src/lib/faden/anlegen.ts": { art: "aktion" },
  "web/src/lib/faden/senden.ts": { art: "aktion" },
  "web/src/lib/faden/stoppen.ts": { art: "aktion" },
};

function quelltexte(): { datei: string; text: string }[] {
  return [...dateien(SRC, istQuelltext), ...dateien(WORKER_SRC, istQuelltext)]
    .filter((d) => !istTest(d))
    .map((datei) => ({ datei, text: ohneKommentare(readFileSync(datei, "utf8")) }));
}

function schluesselVon(datei: string): string {
  return path
    .relative(path.join(SRC, "..", ".."), datei)
    .split(path.sep)
    .join("/");
}

describe("Tor-Pflicht im Quelltext: Routen", () => {
  it("jede Route-Datei unter app exportiert nur Handler über den Rahmen, passend zum Vertrag", async () => {
    const routenDateien = dateien(APP, (n) => /^route\.(ts|tsx|js|mjs|jsx)$/.test(n));
    expect(routenDateien.length).toBeGreaterThan(10);
    for (const datei of routenDateien) {
      const ordner = path.relative(APP, path.dirname(datei)).split(path.sep).join("/");
      const modul = (await import(datei)) as Record<string, unknown>;
      const exportiert = Object.keys(modul).filter((k) =>
        (METHODEN as readonly string[]).includes(k),
      );
      expect(exportiert.length, `${rel(datei)} exportiert keinen Handler`).toBeGreaterThan(0);
      for (const methode of exportiert) {
        const name = rahmenVon(modul[methode]);
        const eigene = EIGENE_FORM.find(
          (n) => routenOrdner(n) === ordner && API_ROUTEN[n].methode === methode,
        );
        if (name === undefined) {
          expect(eigene, `${methode} ${ordner}: Handler ohne Rahmen route(…)`).toBeDefined();
          continue;
        }
        expect(routenOrdner(name), `${methode} ${ordner}: Rahmen „${name}“`).toBe(ordner);
        expect(API_ROUTEN[name].methode, `${methode} ${ordner}: Rahmen „${name}“`).toBe(methode);
      }
    }
  });

  it("die Ausnahmen ohne Rahmen lesen nur", () => {
    for (const n of EIGENE_FORM) {
      expect(API_ROUTEN[n].methode, n).toBe("GET");
      expect(API_ROUTEN[n].veraendernd, n).toBe(false);
    }
  });

  it("keine Server Actions, kein pages/api, keine Route außerhalb von app/api", () => {
    for (const { datei, text } of quelltexte()) {
      expect(/^\s*["']use server["']/m.test(text), `${rel(datei)}: Server Action`).toBe(false);
    }
    expect(existsSync(path.join(SRC, "pages"))).toBe(false);
    expect(existsSync(path.join(SRC, "..", "pages"))).toBe(false);
    const ausserhalb = dateien(APP, (n) => /^route\.(ts|tsx|js|mjs|jsx)$/.test(n)).filter(
      (d) => !path.relative(APP, d).startsWith(`api${path.sep}`),
    );
    expect(ausserhalb.map(rel)).toEqual([]);
  });
});

describe("Tor-Pflicht im Quelltext: Schreiben nur an erlaubten Stellen", () => {
  const schreibend = schreibendeFunktionen();

  it("erkennt schreibende Zugriffsfunktionen aus dem Quelltext von @paibot/db", () => {
    for (const s of [
      "conversations.rename",
      "conversations.remove",
      "settings.update",
      "settings.ensure",
      "providers.create",
      "models.upsert",
      "sessions.extend",
      "events.append",
      "messages.insert",
      "runs.finish",
      // Beide schreiben nur mittelbar, über `teams.entwurfStandSetzen`. Lief der Aufruf über einen
      // benannten Import, waren sie für die Auflösung unsichtbar.
      "entwuerfe.mitVerfall",
      "entwuerfe.verwerfen",
      "entwuerfe.anwenden",
      "entwuerfe.zuruecknehmen",
    ]) {
      expect(schreibend, s).toContain(s);
    }
    for (const s of [
      "conversations.get",
      "settings.get",
      "belege.listPage",
      "rules.loadSnapshot",
    ]) {
      expect(schreibend, s).not.toContain(s);
    }
    // Jede gefundene Funktion gibt es wirklich.
    for (const s of schreibend) {
      const [bereich, name] = s.split(".") as [string, string];
      const modul = (db.repo as unknown as Record<string, Record<string, unknown>>)[bereich];
      expect(modul?.[name], s).toBeTypeOf("function");
    }
  });

  it("löst benannte Importe innerhalb von repo auf, auch mit anderem Namen", () => {
    const karte = benannteImporte(
      'import { type EntwurfStand, entwurfStandSetzen as setzen } from "./teams";\n' +
        'import { anwenden } from "./entwuerfe";\n' +
        'import type { Database } from "../client";\n',
    );
    expect(karte.get("setzen")).toBe("teams#entwurfStandSetzen");
    expect(karte.get("anwenden")).toBe("entwuerfe#anwenden");
    expect(karte.get("EntwurfStand")).toBe("teams#EntwurfStand");
    // Nachbardateien des Ordners, nicht Pakete oder Eltern-Ordner.
    expect([...karte.keys()]).not.toContain("Database");
  });

  it("ein Schreiber, der nur über einen benannten Import gerufen wird, zählt mit", () => {
    // Dieselbe Lage wie in `repo/entwuerfe.ts`: Die schreibende Funktion liegt in einer anderen
    // Datei und wird über `import { … } from "./…"` gerufen, nicht über einen Namensraum.
    // Gegenprobe: in `schreibendeAus` die Schleife über `benannt` entfernen → dieser Test wird rot,
    // und ein ungetorter Schreibzugriff über einen benannten Import bliebe unsichtbar.
    const quellen = new Map([
      [
        "teams",
        'import type { Database } from "../client";\n' +
          "export async function standSetzen(db: Database, id: string) {\n" +
          "  return db.update(teamEntwuerfe).set({ status: id });\n" +
          "}\n",
      ],
      [
        "entwuerfe",
        'import { type EntwurfStand, standSetzen } from "./teams";\n' +
          "export async function verwerfen(db: Database, id: string) {\n" +
          "  return standSetzen(db, id);\n" +
          "}\n",
      ],
    ]);
    const bereiche = new Map([
      ["teams", "teams"],
      ["entwuerfe", "entwuerfe"],
    ]);
    expect([...schreibendeAus(quellen, bereiche)].sort()).toEqual([
      "entwuerfe.verwerfen",
      "teams.standSetzen",
    ]);

    // Derselbe Aufruf unter anderem Namen (`as`): Die Auflösung geht über den lokalen Namen, nicht
    // über den ausgeführten. Wer einen Schreibzugriff verstecken will, braucht nur umzubenennen.
    const mitAnderemNamen = new Map(quellen).set(
      "entwuerfe",
      'import { type EntwurfStand, standSetzen as setze } from "./teams";\n' +
        "export async function verwerfen(db: Database, id: string) {\n" +
        "  return setze(db, id);\n" +
        "}\n",
    );
    expect([...schreibendeAus(mitAnderemNamen, bereiche)].sort()).toEqual([
      "entwuerfe.verwerfen",
      "teams.standSetzen",
    ]);
  });

  it("Gegenprobe: ein Aufruf über einen benannten Import aus @paibot/db/repo fällt auf", () => {
    const text = [
      'import { entwuerfe as e } from "@paibot/db/repo";',
      "await e.verwerfen(db, id);",
      "await e.mitVerfall(db, id);",
    ].join("\n");
    expect(schreibAufrufe(text, schreibend)).toEqual([
      "entwuerfe.mitVerfall",
      "entwuerfe.verwerfen",
    ]);
  });

  it("schreibende Zugriffsfunktionen nur in den erlaubten Dateien (Seiten lesen nur)", () => {
    const fehler: string[] = [];
    const genutzt = new Set<string>();
    for (const { datei, text } of quelltexte()) {
      const aufrufe = schreibAufrufe(text, schreibend);
      if (aufrufe.length === 0) continue;
      const schluessel = schluesselVon(datei);
      genutzt.add(schluessel);
      const regel = ERLAUBT[schluessel];
      if (regel === undefined) {
        fehler.push(`${schluessel}: ${aufrufe.join(", ")}`);
        continue;
      }
      if (regel.art === "betrieb") {
        const zuviel = aufrufe.filter((a) => !regel.nur.includes(a));
        if (zuviel.length > 0) fehler.push(`${schluessel}: ${zuviel.join(", ")}`);
      }
    }
    expect(fehler).toEqual([]);
    // Jeder Eintrag der Liste wird noch gebraucht.
    expect([...genutzt].sort()).toEqual(Object.keys(ERLAUBT).sort());
  });

  it("niemand schreibt an den Zugriffsfunktionen vorbei (Tabellen, eigenes SQL, Treiber)", () => {
    const tabellen = new Set(
      Object.entries(db)
        .filter(([, wert]) => wert !== null && typeof wert === "object")
        .filter(([, wert]) => Symbol.for("drizzle:Name") in (wert as object))
        .map(([name]) => name),
    );
    expect(tabellen).toContain("belege");
    const fehler: string[] = [];
    for (const { datei, text } of quelltexte()) {
      const ort = rel(datei);
      for (const imp of text.matchAll(/import\s*(type\s*)?\{([^}]*)\}\s*from\s*"@paibot\/db"/g)) {
        if (imp[1]) continue;
        for (const teil of (imp[2] as string).split(",")) {
          const t = teil.trim();
          if (t.startsWith("type ")) continue;
          const name = t.split(/\s+as\s+/)[0] ?? "";
          if (tabellen.has(name)) fehler.push(`${ort}: Tabelle ${name}`);
        }
      }
      if (/from\s*"drizzle-orm|from\s*"postgres"|from\s*"@electric-sql\//.test(text)) {
        fehler.push(`${ort}: Datenbank-Treiber direkt`);
      }
      for (const m of text.matchAll(/\.(?:execute|unsafe|query)\(\s*(`[^`]*`|"[^"]*"|'[^']*')/g)) {
        if (SCHREIBT.test(m[1] as string)) fehler.push(`${ort}: SQL ${m[1]}`);
      }
    }
    expect(fehler).toEqual([]);
  });
});
