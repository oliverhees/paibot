/**
 * PaiBot – Tests der freien Namen: frei bleibt frei, ein vergebener Name bekommt die nächste freie
 * Zahl, die Leitung folgt der Umbenennung, und der erste vergebene Name eines Entwurfs wird
 * gefunden.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { describe, expect, it } from "vitest";
import { pruefeEntwurf, type TeamEntwurf } from "./format";
import {
  ersterVergebenerName,
  freieNamenVorschlagen,
  freierName,
  type VorhandeneNamen,
} from "./namen";

/** Der geprüfte Beispiel-Entwurf: Team „Content“ mit der Leitung „Redaktion“ und zwei weiteren Bots. */
async function beispiel(): Promise<TeamEntwurf> {
  const ergebnis = await pruefeEntwurf({
    format: "pb-teamentwurf/v2",
    titel: "Content-Team",
    team: {
      name: "Content",
      leitung: { name: "Redaktion" },
      zusammenarbeit: "leitung_fuehrt",
      abnahme: "leitung",
    },
    bots: [
      { name: "Redaktion", aufgabe: "Leitet", anweisung: "Wortlaut Redaktion." },
      { name: "Ideen", aufgabe: "Sammelt", anweisung: "Wortlaut Ideen." },
      { name: "Lektorat", aufgabe: "Prüft", anweisung: "Wortlaut Lektorat." },
    ],
  });
  if (!ergebnis.ok) throw new Error(`Beispiel ungültig: ${JSON.stringify(ergebnis.fehler)}`);
  return ergebnis.entwurf;
}

const KEINE: VorhandeneNamen = { teamNamen: [], botNamen: [] };

describe("freierName", () => {
  it("frei bleibt der gewünschte Name", () => {
    expect(freierName("Content", 60, () => false)).toBe("Content");
  });

  it("einmal vergeben wird die „2“ angehängt", () => {
    const vergeben = new Set(["Content"]);
    expect(freierName("Content", 60, (k) => vergeben.has(k))).toBe("Content 2");
  });

  it("zweimal vergeben wird die „3“ angehängt", () => {
    const vergeben = new Set(["Content", "Content 2"]);
    expect(freierName("Content", 60, (k) => vergeben.has(k))).toBe("Content 3");
  });

  it("ein zu langer Vorschlag wird gekürzt, nie über die Grenze hinaus", () => {
    const lang = "x".repeat(10);
    const vergeben = new Set([lang]);
    const vorschlag = freierName(lang, 8, (k) => vergeben.has(k));
    expect(vorschlag).toBe("xxxxxx 2");
    expect([...vorschlag]).toHaveLength(8);
  });
});

describe("freieNamenVorschlagen", () => {
  it("ist frei nichts vergeben, bleibt der Entwurf unverändert", async () => {
    const e = await beispiel();
    expect(freieNamenVorschlagen(e, KEINE)).toEqual(e);
  });

  it("ist der Team-Name vergeben, heißt der Vorschlag „Content 2“ – die Bots bleiben gleich", async () => {
    const e = await beispiel();
    const vorschlag = freieNamenVorschlagen(e, { teamNamen: ["Content"], botNamen: [] });
    expect(vorschlag.team.name).toBe("Content 2");
    expect(vorschlag.bots.map((b) => b.name)).toEqual(["Redaktion", "Ideen", "Lektorat"]);
  });

  it("ist „Content“ und „Content 2“ vergeben, heißt der Vorschlag „Content 3“", async () => {
    const e = await beispiel();
    const vorschlag = freieNamenVorschlagen(e, {
      teamNamen: ["Content", "Content 2"],
      botNamen: [],
    });
    expect(vorschlag.team.name).toBe("Content 3");
  });

  it("ist ein Bot-Name vergeben, bekommt genau dieser Bot die nächste freie Zahl", async () => {
    const e = await beispiel();
    const vorschlag = freieNamenVorschlagen(e, {
      teamNamen: [],
      botNamen: [{ id: "bot_1", name: "Redaktion" }],
    });
    expect(vorschlag.bots.map((b) => b.name)).toEqual(["Redaktion 2", "Ideen", "Lektorat"]);
    expect(vorschlag.team.name).toBe("Content");
  });

  it("die Leitung folgt dem umbenannten Bot – kein Verweis auf den alten Namen", async () => {
    const e = await beispiel();
    const vorschlag = freieNamenVorschlagen(e, {
      teamNamen: [],
      botNamen: [{ id: "bot_1", name: "Redaktion" }],
    });
    expect(vorschlag.team.leitung.name).toBe("Redaktion 2");
  });

  it("Gegenprobe: ohne das Nachführen der Leitung verwiese sie auf einen Namen, den kein Bot mehr trägt", async () => {
    const e = await beispiel();
    const vorschlag = freieNamenVorschlagen(e, {
      teamNamen: [],
      botNamen: [{ id: "bot_1", name: "Redaktion" }],
    });
    const botNamen = vorschlag.bots.map((b) => b.name);
    expect(botNamen).toContain(vorschlag.team.leitung.name);
  });

  it("der Vorschlag besteht die Prüfung des Formats erneut", async () => {
    const e = await beispiel();
    const vorschlag = freieNamenVorschlagen(e, {
      teamNamen: ["Content"],
      botNamen: [{ id: "bot_1", name: "Redaktion" }],
    });
    const geprueft = await pruefeEntwurf(vorschlag);
    expect(geprueft.ok).toBe(true);
  });
});

describe("ersterVergebenerName", () => {
  it("ist alles frei, gibt es keinen", async () => {
    const e = await beispiel();
    expect(ersterVergebenerName(e, KEINE)).toBeUndefined();
  });

  it("der Team-Name zählt zuerst", async () => {
    const e = await beispiel();
    expect(
      ersterVergebenerName(e, { teamNamen: ["Content"], botNamen: [{ id: "x", name: "Ideen" }] }),
    ).toBe("Content");
  });

  it("ist nur ein Bot-Name vergeben, nennt es genau den", async () => {
    const e = await beispiel();
    expect(ersterVergebenerName(e, { teamNamen: [], botNamen: [{ id: "x", name: "Ideen" }] })).toBe(
      "Ideen",
    );
  });
});
