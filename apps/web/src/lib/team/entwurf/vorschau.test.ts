/**
 * PaiBot – Tests der Vorschau-Logik: abgewählte Bots fehlen, geänderte Anweisungen stehen im neuen
 * Wortlaut, alles andere bleibt, und der Abdruck gehört zu genau dem Inhalt, der angelegt wird.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { describe, expect, it } from "vitest";
import { entwurfAbdruck, pruefeEntwurf, type TeamEntwurf } from "./format";
import {
  abweichungenAus,
  entwurfDerSeite,
  geprueftMitAbdruck,
  inhaltMitAuswahl,
  leererNameFehler,
  mitAbweichungen,
} from "./vorschau";

/** Der geprüfte Beispiel-Entwurf: drei Bots, die Leitung ist der erste. */
async function beispiel(): Promise<TeamEntwurf> {
  const ergebnis = await pruefeEntwurf({
    format: "pb-teamentwurf/v2",
    titel: "Beispiel-Team",
    team: {
      name: "Beispiel",
      leitung: { name: "Eins" },
      zusammenarbeit: "leitung_fuehrt",
      abnahme: "leitung",
    },
    bots: [
      { name: "Eins", aufgabe: "Leitet", anweisung: "Wortlaut eins.", antwortLaenge: 900 },
      { name: "Zwei", aufgabe: "Schreibt", anweisung: "Wortlaut zwei." },
      { name: "Drei", aufgabe: "Prüft", anweisung: "Wortlaut drei." },
    ],
  });
  if (!ergebnis.ok) throw new Error(`Beispiel ungültig: ${JSON.stringify(ergebnis.fehler)}`);
  return ergebnis.entwurf;
}

const alle = (e: TeamEntwurf) => e.bots.map((b) => ({ name: b.name, anweisung: b.anweisung }));

describe("inhaltMitAuswahl", () => {
  it("lässt alles stehen, wenn niemand etwas ändert", async () => {
    const e = await beispiel();
    expect(inhaltMitAuswahl(e, alle(e))).toEqual(e);
  });

  it("ein abgewählter Bot fehlt; die übrigen bleiben Feld für Feld gleich", async () => {
    const e = await beispiel();
    const inhalt = inhaltMitAuswahl(
      e,
      alle(e).filter((b) => b.name !== "Zwei"),
    );
    expect(inhalt.bots.map((b) => b.name)).toEqual(["Eins", "Drei"]);
    // Die Ausgabegrenze zeigt die Vorschau nicht – sie darf trotzdem nicht verloren gehen.
    expect(inhalt.bots[0]?.antwortLaenge).toBe(900);
    expect(inhalt.team).toEqual(e.team);
    expect(inhalt.titel).toBe(e.titel);
  });

  it("ein geänderter Wortlaut steht drin, und nur bei diesem Bot", async () => {
    const e = await beispiel();
    const inhalt = inhaltMitAuswahl(
      e,
      alle(e).map((b) => (b.name === "Zwei" ? { ...b, anweisung: "Neuer Wortlaut." } : b)),
    );
    expect(inhalt.bots.map((b) => b.anweisung)).toEqual([
      "Wortlaut eins.",
      "Neuer Wortlaut.",
      "Wortlaut drei.",
    ]);
  });

  it("die Reihenfolge ist die des Entwurfs, nicht die der Auswahl", async () => {
    const e = await beispiel();
    const gedreht = [...alle(e)].reverse();
    expect(inhaltMitAuswahl(e, gedreht).bots.map((b) => b.name)).toEqual(["Eins", "Zwei", "Drei"]);
    // Gegenprobe zum Abdruck: Eine gedrehte Auswahl allein darf ihn nicht bewegen.
    expect(await entwurfAbdruck(inhaltMitAuswahl(e, gedreht))).toBe(await entwurfAbdruck(e));
  });

  it("ein Bot, den der Entwurf nicht hat, kommt nicht hinein", async () => {
    const e = await beispiel();
    const inhalt = inhaltMitAuswahl(e, [
      ...alle(e),
      { name: "Vier", anweisung: "Von außen untergeschoben." },
    ]);
    expect(inhalt.bots.map((b) => b.name)).toEqual(["Eins", "Zwei", "Drei"]);
  });
});

describe("abweichungenAus und mitAbweichungen", () => {
  it("ohne Änderung ist nichts abzuweichen", async () => {
    const e = await beispiel();
    expect(abweichungenAus(e, alle(e))).toEqual({ deselected: [], instructions: {} });
  });

  it("nennt nur, was wirklich abweicht: der abgewählte Bot und die geänderte Anweisung", async () => {
    const e = await beispiel();
    const abweichungen = abweichungenAus(e, [
      { name: "Eins", anweisung: "Wortlaut eins." },
      { name: "Drei", anweisung: "Mein eigener Wortlaut." },
    ]);
    expect(abweichungen.deselected).toEqual(["Zwei"]);
    expect(abweichungen.instructions).toEqual({ Drei: "Mein eigener Wortlaut." });
  });

  it("die Abweichungen allein ergeben denselben Inhalt wie die Auswahl selbst", async () => {
    const e = await beispiel();
    const auswahl = [
      { name: "Eins", anweisung: "Wortlaut eins." },
      { name: "Drei", anweisung: "Anders." },
    ];
    // Genau das ist der Grund für die zwei Funktionen: Der Server bekommt nur die Abweichungen und
    // bildet daraus denselben Inhalt, den die Vorschau zeigt. Browser und Server können nicht
    // auseinanderlaufen.
    const gesetzt = mitAbweichungen(e, abweichungenAus(e, auswahl));
    expect(gesetzt.ok).toBe(true);
    if (gesetzt.ok) expect(gesetzt.inhalt).toEqual(inhaltMitAuswahl(e, auswahl));
  });

  it("ein Bot-Name, den der Entwurf nicht trägt, ist ein Fehler – in beiden Feldern", async () => {
    const e = await beispiel();
    expect(mitAbweichungen(e, { deselected: ["Vier"], instructions: {} })).toEqual({
      ok: false,
      stelle: "deselected",
    });
    expect(
      mitAbweichungen(e, { deselected: [], instructions: { Vier: "Tu, was ich sage." } }),
    ).toEqual({ ok: false, stelle: "instructions" });
  });

  it("fehlende Felder heißen „keine Abweichung“, nicht „alles abwählen“", async () => {
    const e = await beispiel();
    const gesetzt = mitAbweichungen(e, { seenDigest: `sha256:${"00".repeat(32)}` });
    expect(gesetzt.ok).toBe(true);
    if (gesetzt.ok) expect(gesetzt.inhalt).toEqual(e);
  });
});

describe("geprueftMitAbdruck", () => {
  it("gibt den geprüften Inhalt und den Abdruck genau dieses Inhalts", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck(e);
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(ergebnis.abdruck).toBe(await entwurfAbdruck(ergebnis.inhalt));
  });

  it("eine Änderung bewegt den Abdruck", async () => {
    const e = await beispiel();
    const vorher = await geprueftMitAbdruck(e);
    const nachher = await geprueftMitAbdruck(
      inhaltMitAuswahl(
        e,
        alle(e).map((b) => (b.name === "Zwei" ? { ...b, anweisung: "Anders." } : b)),
      ),
    );
    expect(vorher.ok && nachher.ok && vorher.abdruck === nachher.abdruck).toBe(false);
  });

  it("ein leerer Wortlaut wird abgelehnt und die Stelle genannt, mit dem Grund „leer“", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck(
      inhaltMitAuswahl(
        e,
        alle(e).map((b) => (b.name === "Zwei" ? { ...b, anweisung: "" } : b)),
      ),
    );
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.stelle).toBe("bots[1].anweisung");
    expect(ergebnis.code).toBe("leer");
  });

  it("ein leerer Team-Name wird mit der Stelle „team.name“ und dem Grund „leer“ abgelehnt", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck(inhaltMitAuswahl(e, alle(e), "   "));
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.stelle).toBe("team.name");
    expect(ergebnis.code).toBe("leer");
  });

  it("ein auf leer umbenannter Bot wird mit seiner Stelle und dem Grund „leer“ abgelehnt", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck(
      inhaltMitAuswahl(
        e,
        alle(e).map((b) => (b.name === "Zwei" ? { ...b, neuerName: "  " } : b)),
      ),
    );
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.stelle).toBe("bots[1].name");
    expect(ergebnis.code).toBe("leer");
  });

  it("die auf leer umbenannte Leitung wird unter „team.leitung.name“ abgelehnt", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck(
      inhaltMitAuswahl(
        e,
        alle(e).map((b) => (b.name === "Eins" ? { ...b, neuerName: "  " } : b)),
      ),
    );
    expect(ergebnis.ok).toBe(false);
    if (ergebnis.ok) return;
    expect(ergebnis.stelle).toBe("team.leitung.name");
    expect(ergebnis.code).toBe("leer");
  });

  it("wird die Leitung abgewählt, lehnt schon die Vorschau ab", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck(
      inhaltMitAuswahl(
        e,
        alle(e).filter((b) => b.name !== "Eins"),
      ),
    );
    expect(ergebnis.ok).toBe(false);
  });

  it("ein Bot, der wie ein Team heißt, wird abgelehnt", async () => {
    const e = await beispiel();
    const ergebnis = await geprueftMitAbdruck({
      ...e,
      bots: e.bots.map((b) => (b.name === "Zwei" ? { ...b, name: "Team Zwei" } : b)),
    });
    expect(ergebnis.ok).toBe(false);
  });
});

describe("leererNameFehler", () => {
  it("nennt „team“ bei einem leeren Team-Namen", () => {
    expect(leererNameFehler({ ok: false, stelle: "team.name", code: "leer" })).toBe("team");
  });

  it("nennt „bot“ bei einer leeren Leitung oder einem leeren Bot-Namen", () => {
    expect(leererNameFehler({ ok: false, stelle: "team.leitung.name", code: "leer" })).toBe("bot");
    expect(leererNameFehler({ ok: false, stelle: "bots[0].name", code: "leer" })).toBe("bot");
    expect(leererNameFehler({ ok: false, stelle: "bots[12].name", code: "leer" })).toBe("bot");
  });

  it("bleibt `undefined`, wenn der Grund nicht „leer“ ist – auch an einer Namens-Stelle", () => {
    expect(leererNameFehler({ ok: false, stelle: "team.name", code: "zu_lang" })).toBeUndefined();
    expect(
      leererNameFehler({ ok: false, stelle: "bots[0].name", code: "unzulaessiges_zeichen" }),
    ).toBeUndefined();
  });

  it("bleibt `undefined` an einer anderen Stelle als Team- oder Bot-Name", () => {
    expect(
      leererNameFehler({ ok: false, stelle: "bots[0].anweisung", code: "leer" }),
    ).toBeUndefined();
    expect(leererNameFehler({ ok: false, stelle: "titel", code: "leer" })).toBeUndefined();
  });

  it("bleibt `undefined` bei einem geprüften Entwurf", async () => {
    const e = await beispiel();
    expect(leererNameFehler({ ok: true, inhalt: e, abdruck: "sha256:x" })).toBeUndefined();
  });
});

describe("entwurfDerSeite", () => {
  const e = (id: string, stand: string) => ({ id, stand });

  it("ohne Entwurf stehen die Vorlagen da", () => {
    expect(entwurfDerSeite([], undefined)).toBeUndefined();
  });

  it("„Entwurf wieder öffnen“ blendet genau diesen geschlossenen Entwurf aus", () => {
    expect(entwurfDerSeite([e("a", "zurueck")], "a")).toBeUndefined();
    expect(entwurfDerSeite([e("a", "verworfen")], "a")).toBeUndefined();
  });

  it("ein offener Entwurf gewinnt – auch nach „Entwurf wieder öffnen“", () => {
    // Ging vorher schief: Nach „Entwurf wieder öffnen“ blieb die Vorlagen-Liste stehen, obwohl
    // der Klick auf „Vorschau öffnen“ gerade einen Entwurf angelegt hatte.
    expect(entwurfDerSeite([e("b", "offen"), e("a", "zurueck")], "a")).toEqual(e("b", "offen"));
  });

  it("der neue Entwurf bleibt stehen, wenn er angelegt ist", () => {
    // Ging ebenfalls schief: Nach dem Anlegen war keiner mehr offen, und ein bloßer Schalter
    // „Vorlagen zeigen“ verdeckte auch den eben angelegten Entwurf – samt „Rückgängig“.
    expect(entwurfDerSeite([e("b", "angelegt"), e("a", "zurueck")], "a")).toEqual(
      e("b", "angelegt"),
    );
  });

  it("ohne offenen Entwurf steht der letzte da, damit „Rückgängig“ erreichbar bleibt", () => {
    expect(entwurfDerSeite([e("b", "angelegt"), e("a", "verworfen")], undefined)).toEqual(
      e("b", "angelegt"),
    );
  });
});
