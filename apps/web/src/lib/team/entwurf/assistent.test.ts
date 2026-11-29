/**
 * PaiBot – Tests: die Antwort eines Modells als Team-Entwurf lesen. Geprüft werden das Holen des
 * Texts (ganze Antwort, genau ein Zaun, zwei Zäune, leer), dass nichts repariert wird, dass die
 * Zusammenarbeit in einem Entwurf von Pai immer `aus` ist, und die Grenze für große Antworten.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { describe, expect, it } from "vitest";
import { nimmJsonText, pruefeAntwortVonPai } from "./assistent";
import { ENTWURF_GRENZEN } from "./format";

/** Ein gültiger Entwurf; `zusammenarbeit` lässt sich je Fall setzen. */
function entwurf(zusammenarbeit: "aus" | "leitung_fuehrt" = "aus") {
  return {
    format: "pb-teamentwurf/v2",
    titel: "Redaktion",
    team: { name: "Redaktion", leitung: { name: "Chefin" }, zusammenarbeit, abnahme: "besitzer" },
    bots: [{ name: "Chefin", aufgabe: "Führt", anweisung: "Wortlaut der Chefin." }],
  };
}

const text = (zusammenarbeit: "aus" | "leitung_fuehrt" = "aus") =>
  JSON.stringify(entwurf(zusammenarbeit));

const codes = (e: Awaited<ReturnType<typeof pruefeAntwortVonPai>>) =>
  e.ok ? [] : e.fehler.map((f) => f.code);

describe("nimmJsonText", () => {
  it("nimmt die ganze Antwort, ohne Leerraum an den Enden", () => {
    expect(nimmJsonText(`\n  ${text()}  \n`)).toEqual({ ok: true, text: text() });
  });

  it("nimmt den Inhalt genau eines Zauns, mit und ohne `json`", () => {
    for (const zaun of ["```json", "```"]) {
      expect(nimmJsonText(`Hier ist er:\n${zaun}\n${text()}\n\`\`\`\nViel Erfolg!`)).toEqual({
        ok: true,
        text: text(),
      });
    }
  });

  // Gegenprobe: die Abfrage `bloecke.length > 1` entfernen → der erste Block würde genommen, rot.
  it("zwei Zäune heißen: kein Entwurf", () => {
    const zwei = `\`\`\`json\n${text()}\n\`\`\`\noder\n\`\`\`json\n${text()}\n\`\`\``;
    expect(nimmJsonText(zwei)).toEqual({ ok: false, fehler: [{ pfad: "", code: "kein_json" }] });
  });

  it("eine leere Antwort und ein leerer Zaun sind leer", () => {
    expect(nimmJsonText("   \n ")).toEqual({ ok: false, fehler: [{ pfad: "", code: "leer" }] });
    expect(nimmJsonText("```json\n\n```")).toEqual({
      ok: false,
      fehler: [{ pfad: "", code: "leer" }],
    });
  });
});

describe("pruefeAntwortVonPai", () => {
  it("ein gültiger Entwurf kommt mit Abdruck und Inhalt zurück", async () => {
    const e = await pruefeAntwortVonPai(text());
    expect(e.ok).toBe(true);
    if (!e.ok) return;
    expect(e.entwurf.team.name).toBe("Redaktion");
    expect(e.abdruck).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(e.hinweise).toEqual([]);
  });

  // Gegenprobe: in `assistent.ts` `quelle: "assistent"` weglassen → `leitung_fuehrt` bliebe, rot.
  it("die Zusammenarbeit ist immer `aus`, auch wenn Pai `leitung_fuehrt` schreibt", async () => {
    const e = await pruefeAntwortVonPai(text("leitung_fuehrt"));
    expect(e.ok).toBe(true);
    if (!e.ok) return;
    expect(e.entwurf.team.zusammenarbeit).toBe("aus");
    expect(e.hinweise).toEqual([{ code: "zusammenarbeit_auf_aus" }]);
  });

  it("Fließtext, eine abgeschnittene Klammer und ein fremdes Feld sind kein Entwurf", async () => {
    expect(codes(await pruefeAntwortVonPai("Gern! Hier mein Vorschlag …"))).toEqual(["kein_json"]);
    expect(codes(await pruefeAntwortVonPai(text().slice(0, -1)))).toEqual(["kein_json"]);
    const fremd = JSON.stringify({ ...entwurf(), rechte: ["alles"] });
    expect(codes(await pruefeAntwortVonPai(fremd)).length).toBeGreaterThan(0);
  });

  it("Fließtext um ein Objekt herum wird nicht weggeschnitten", async () => {
    expect(codes(await pruefeAntwortVonPai(`Hier: ${text()} – passt das?`))).toEqual(["kein_json"]);
  });

  // Gegenprobe: die Längenprüfung in `pruefeAntwortVonPai` entfernen → `kein_json` statt
  // `zu_gross`, rot.
  it("eine zu große Antwort wird abgewiesen, ohne sie zu lesen", async () => {
    const gross = "x".repeat(ENTWURF_GRENZEN.textBytesMax + 1);
    expect(codes(await pruefeAntwortVonPai(gross))).toEqual(["zu_gross"]);
  });
});
