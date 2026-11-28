/**
 * PaiBot – Test, dass `pnpm codeowners:check` jedes Muster in `.github/CODEOWNERS` gegen
 * vorhandene Pfade prüft und ein erfundenes Muster erkennt.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const SCRIPT = path.join(ROOT, "scripts", "codeowners-check.mjs");
const { pruefeCodeowners } = (await import(pathToFileURL(SCRIPT).href)) as {
  pruefeCodeowners: (wurzel: string) => { anzahl: number; fehlend: string[] };
};

const ordner: string[] = [];
afterEach(() => {
  for (const dir of ordner.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** Kleines Projekt mit den angegebenen Dateien/Ordnern und der angegebenen CODEOWNERS. */
function projekt(codeowners: string, pfade: string[]): string {
  const dir = mkdtempSync(path.join(tmpdir(), "paibot-codeowners-"));
  ordner.push(dir);
  mkdirSync(path.join(dir, ".github"), { recursive: true });
  writeFileSync(path.join(dir, ".github", "CODEOWNERS"), codeowners);
  for (const pfad of pfade) {
    const ziel = path.join(dir, pfad);
    if (pfad.endsWith("/")) mkdirSync(ziel, { recursive: true });
    else {
      mkdirSync(path.dirname(ziel), { recursive: true });
      writeFileSync(ziel, "");
    }
  }
  return dir;
}

describe("codeowners:check", () => {
  it("alle Muster passen zu einem vorhandenen Pfad: nichts fehlt", () => {
    const dir = projekt(
      "/.github/           @oliverhees\n/deploy/            @oliverhees\n" +
        "/packages/shared/src/tor-fassung-*.ts  @oliverhees\n",
      ["deploy/", "packages/shared/src/tor-fassung-3.ts", "packages/shared/src/tor-fassung-5.ts"],
    );
    const r = pruefeCodeowners(dir);
    expect(r.anzahl).toBe(3);
    expect(r.fehlend).toEqual([]);
  });

  it("Gegenprobe: ein erfundener Pfad wird als fehlend gemeldet", () => {
    const dir = projekt("/.github/           @oliverhees\n/erfunden-fehlt/    @oliverhees\n", []);
    const r = pruefeCodeowners(dir);
    expect(r.fehlend).toEqual(["/erfunden-fehlt/"]);
  });

  it("Glob-Muster ohne passende Datei im Ordner gilt als fehlend", () => {
    const dir = projekt("/packages/shared/src/tor-fassung-*.ts  @oliverhees\n", [
      "packages/shared/src/anderes.ts",
    ]);
    const r = pruefeCodeowners(dir);
    expect(r.fehlend).toEqual(["/packages/shared/src/tor-fassung-*.ts"]);
  });

  it("Kommentar- und Leerzeilen werden übersprungen", () => {
    const dir = projekt("# Kommentar\n\n/deploy/  @oliverhees\n", ["deploy/"]);
    const r = pruefeCodeowners(dir);
    expect(r.anzahl).toBe(1);
    expect(r.fehlend).toEqual([]);
  });

  it("Muster ohne führenden „/“ wirft einen Fehler", () => {
    const dir = projekt("deploy/  @oliverhees\n", ["deploy/"]);
    expect(() => pruefeCodeowners(dir)).toThrow(/führenden/);
  });
});
