/**
 * PaiBot – Regel-Test: Kein Festwert für die Datenschleuse in der Oberfläche. Die Regel
 * `kein-schleuse-festwert.grit` meldet `schleuse: "on"` und `schleuse: "off"` in
 * `apps/web/src/app/**` und `packages/ui/**`; ein Test über den heutigen Quelltext ist grün.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const BIOME = createRequire(import.meta.url).resolve("@biomejs/biome/bin/biome");
const MELDUNG = /Kein Festwert für die Datenschleuse/;

interface Diagnostic {
  category: string;
  message: string;
}

function biome(args: string[]): Diagnostic[] {
  let output: string;
  try {
    output = execFileSync(process.execPath, [BIOME, "lint", "--reporter=json", ...args], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    output = (error as { stdout: string }).stdout;
  }
  const report = JSON.parse(output) as { diagnostics: Diagnostic[] };
  return report.diagnostics.filter((d) => d.category === "plugin" && MELDUNG.test(d.message));
}

/** Legt eine Datei in einem Probe-Ordner unter `ordner` an, prüft sie mit Biome und löscht sie. */
function lint(ordner: string, source: string, name = "versuch.ts"): Diagnostic[] {
  const dir = path.join(ROOT, ordner, `__lint_versuch_${process.pid}__`);
  mkdirSync(dir, { recursive: true });
  try {
    writeFileSync(path.join(dir, name), source);
    return biome([path.relative(ROOT, path.join(dir, name))]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Ordner, in denen die Regel gilt: die Seiten der Web-App und die Oberflächen-Bausteine. */
const ORDNER = [
  "apps/web/src/app/(app)/team-entwurf",
  "apps/web/src/app/(app)/chat",
  "apps/web/src/app/einrichtung",
  "packages/ui/src/chat",
];

describe("Oberfläche: kein Festwert für die Datenschleuse (muss rot sein)", () => {
  const ROT: Record<string, string> = {
    'schleuse: "off"': 'export const a = { text: "x", schleuse: "off" };\n',
    'schleuse: "on"': 'export const a = { text: "x", schleuse: "on" };\n',
    "Schlüssel in doppelten Anführungszeichen": 'export const a = { "schleuse": "off" };\n',
    "Schlüssel in einfachen Anführungszeichen": "export const a = { 'schleuse': 'off' };\n",
    "Vorlagen-Text als Wert": "export const a = { schleuse: `off` };\n",
    "mit as const": 'export const a = { schleuse: "off" as const };\n',
    "als Zusicherung":
      'import type { SchleuseMode } from "@paibot/shared/objekte";\nexport const a = "off" as SchleuseMode;\n',
    "mit satisfies":
      'import type { SchleuseMode } from "@paibot/shared/objekte";\nexport const a = "off" satisfies SchleuseMode;\n',
  };

  for (const [name, source] of Object.entries(ROT)) {
    it(`${name}: in jedem Ordner der Oberfläche rot`, () => {
      for (const ordner of ORDNER) {
        expect(lint(ordner, source).length, `${ordner}: ${source}`).toBeGreaterThan(0);
      }
    });
  }

  it("auch .tsx-Dateien werden geprüft", () => {
    expect(
      lint(
        "apps/web/src/app/(app)/team-entwurf",
        'export const a = { schleuse: "off" };\n',
        "v.tsx",
      ),
    ).not.toEqual([]);
  });
});

describe("Oberfläche: erlaubt (muss grün bleiben)", () => {
  const GRUEN: Record<string, string> = {
    "Wert aus den Daten":
      "declare const daten: { schleuseStandard: string };\nexport const a = { schleuse: daten.schleuseStandard };\n",
    "Wert aus einer Variablen":
      "declare const modus: string;\nexport const a = { schleuse: modus };\n",
    "Vergleich mit dem Modus": 'declare const modus: string;\nexport const a = modus === "off";\n',
    "anderes Feld mit demselben Wert":
      'export const a = { zusammenarbeit: "aus", zustand: "off" };\n',
    "Anzeige-Text": 'export const a = "Datenschleuse: an";\n',
  };
  for (const [name, source] of Object.entries(GRUEN)) {
    it(`${name}: nicht gemeldet`, () => {
      for (const ordner of ORDNER) expect(lint(ordner, source), ordner).toEqual([]);
    });
  }

  it("Tests, Testhelfer und Ordner außerhalb sind ausgenommen", () => {
    const quelle = 'export const a = { schleuse: "off" };\n';
    expect(lint("apps/web/src/app/(app)/chat", quelle, "v.test.ts")).toEqual([]);
    expect(lint("apps/web/src/app/(app)/chat", quelle, "v.test.tsx")).toEqual([]);
    expect(lint("packages/ui/src/chat", quelle, "testing.ts")).toEqual([]);
    expect(lint("apps/web/src/lib/chat", quelle)).toEqual([]);
    expect(lint("packages/agents/src", quelle)).toEqual([]);
  });

  it("heute: die Seiten der Web-App und die Oberflächen-Bausteine sind ohne Treffer", () => {
    expect(biome(["apps/web/src/app", "packages/ui"])).toEqual([]);
  });
});
