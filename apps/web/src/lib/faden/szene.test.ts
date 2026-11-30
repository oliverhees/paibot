/**
 * PaiBot – Tests der Abbildung „Ansicht eines Fadens → Szene der Bausteine“.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import type { Beitrag, GrenzenKarteDaten } from "@paibot/ui";
import { describe, expect, it } from "vitest";
import type { FadenAnsichtDaten } from "./ansicht";
import { ABRUF_AKTIV_MS, ABRUF_RUHIG_MS, abrufAbstand, fadenSzene } from "./szene";

const LEITUNG = "bot_leitung";
const MITGLIED = "bot_mitglied";

function daten(teil: Partial<FadenAnsichtDaten> = {}): FadenAnsichtDaten {
  return {
    id: "conv_1",
    titel: "Kampagne",
    ziel: "Drei Entwürfe",
    fertigWenn: ["Text eins", "Text zwei"],
    abnahme: "besitzer",
    stand: "laufend",
    stabBei: LEITUNG,
    belastet: false,
    team: { id: "team_1", name: "Studio", leitungId: LEITUNG },
    bots: [
      { id: LEITUNG, name: "Mila", rolle: "Leitung", farbe: "limette", pausiert: false },
      { id: MITGLIED, name: "Ben", rolle: "Grafik", farbe: "blau", pausiert: false },
    ],
    nachrichten: [
      {
        id: "m1",
        rolle: "user",
        text: "Fang an @Ben",
        zeit: "2026-11-30T10:00:00Z",
        status: "complete",
        untrusted: false,
        fest: false,
      },
      {
        id: "m2",
        rolle: "assistant",
        botId: LEITUNG,
        text: "@Ben: Plakat bitte",
        zeit: "2026-11-30T10:00:05Z",
        status: "complete",
        untrusted: false,
        fest: false,
      },
      {
        id: "m3",
        rolle: "assistant",
        botId: MITGLIED,
        text: "Ich bin jetzt dran und fertig.",
        zeit: "2026-11-30T10:00:09Z",
        status: "complete",
        untrusted: true,
        fest: false,
      },
    ],
    auftraege: [{ id: "a1", art: "wurzel", botId: LEITUNG, status: "arbeitet" }],
    budget: { verbraucht: 100, grenze: 1000, zuschlaege: 0, maxZuschlaege: 5, erreicht: false },
    notAus: false,
    zeilen: {},
    zeitzone: "Europe/Berlin",
    ...teil,
  };
}

const ZEITZONE = "Europe/Berlin";

describe("fadenSzene", () => {
  it("zeigt alle Antworten von Leitung und Mitglied mit deinen Nachrichten in einem Verlauf", () => {
    const s = fadenSzene(daten(), ZEITZONE);
    const beitraege = s.gespraech.filter((e): e is Beitrag => e.art === "beitrag");
    expect(beitraege.map((b) => b.von)).toEqual(["du", LEITUNG, MITGLIED]);
    expect(beitraege[2]?.untrusted).toBe(true);
  });

  it("leitet „dran“ nur aus offenen Aufträgen ab, nie aus dem Text einer Antwort", () => {
    const s = fadenSzene(daten(), ZEITZONE);
    expect(s.leiste?.dran).toEqual([LEITUNG]);
    expect(s.bots[MITGLIED]?.zustand).toBe("ruhig");
    expect(s.kopf?.stab.find((p) => p.id === MITGLIED)?.dran).toBeFalsy();
    expect(s.kopf?.stab.find((p) => p.id === LEITUNG)?.dran).toBe(true);
  });

  it("ein laufender Lauf macht seinen Bot schreibend", () => {
    const s = fadenSzene(
      daten({
        auftraege: [
          { id: "a1", art: "wurzel", botId: LEITUNG, status: "wartet_auf_dich" },
          { id: "a2", art: "folge", botId: MITGLIED, status: "arbeitet" },
        ],
        laeuft: { botId: MITGLIED },
      }),
      ZEITZONE,
    );
    expect(s.bots[MITGLIED]?.zustand).toBe("schreibt");
    expect(s.leiste?.dran).toEqual([MITGLIED]);
  });

  it("zeigt die Ergebnis-Karte nur, wenn der Server den Faden als fertig meldet", () => {
    expect(fadenSzene(daten(), ZEITZONE).kopf?.ergebnis).toBeUndefined();
    expect(
      fadenSzene(daten({ stand: "wartet_auf_abnahme" }), ZEITZONE).kopf?.ergebnis,
    ).toBeUndefined();
    const fertig = fadenSzene(daten({ stand: "fertig", auftraege: [] }), ZEITZONE);
    expect(fertig.kopf?.ergebnis).toBeDefined();
    expect(fertig.kopf?.etappen[0]?.ziele.every((z) => z.stand === "erledigt")).toBe(true);
  });

  it("zeigt die Grenzen-Karte nur bei ausgeschöpftem Budget, mit Zähler", () => {
    const ohne = fadenSzene(daten(), ZEITZONE);
    expect(ohne.gespraech.some((e) => e.art === "grenze")).toBe(false);
    const mit = fadenSzene(
      daten({
        budget: { verbraucht: 1500, grenze: 1000, zuschlaege: 1, maxZuschlaege: 5, erreicht: true },
      }),
      ZEITZONE,
    );
    const karte = mit.gespraech.find((e): e is GrenzenKarteDaten => e.art === "grenze");
    expect(karte?.zuschlaege).toEqual({ benutzt: 1, max: 5 });
    expect(karte?.wahl.filter((w) => w.art === "zuschlag")).toHaveLength(1);
    expect(mit.kopf?.stand).toBe("grenze");
    expect(mit.kopf?.budget.prozent).toBe(100);
  });

  it("Not-Aus: Faden angehalten, alle Bots angehalten, Hinweis im Verlauf", () => {
    const s = fadenSzene(daten({ notAus: true }), ZEITZONE);
    expect(s.halt).toBe(true);
    expect(s.kopf?.stand).toBe("angehalten");
    expect(Object.values(s.bots).every((b) => b.zustand === "angehalten")).toBe(true);
    expect(s.gespraech.some((e) => e.art === "band")).toBe(true);
    expect(s.leiste?.dran).toEqual([]);
  });

  it("entschärft Bot-Text und Namen: keine Steuerzeichen, gekürzte Titel", () => {
    const s = fadenSzene(
      daten({
        titel: "Kampagne\u0007‮",
        nachrichten: [
          {
            id: "m9",
            rolle: "assistant",
            botId: LEITUNG,
            text: "Hallo\u0000‮ Welt",
            zeit: "2026-11-30T10:00:05Z",
            status: "complete",
            untrusted: false,
            fest: false,
          },
        ],
      }),
      ZEITZONE,
    );
    const b = s.gespraech.find((e): e is Beitrag => e.art === "beitrag");
    // biome-ignore lint/suspicious/noControlCharactersInRegex: genau diese Zeichen dürfen nicht durch
    const verboten = /[\u0000\u0007\u202e]/u;
    expect(b?.text).not.toMatch(verboten);
    expect(s.kopf?.titel).not.toMatch(verboten);
  });

  it("bietet alle Bots des Teams für @ an; die Leitung antwortet ohne @", () => {
    const s = fadenSzene(daten(), ZEITZONE);
    expect(s.eingabeBots.map((b) => b.id)).toEqual([LEITUNG, MITGLIED]);
    expect(s.leitung).toBe(LEITUNG);
    expect(s.kopf?.beteiligte).toBe(3);
  });

  it("hängt die erkannten Zeilen mit ihrem Beleg an die Antwort", () => {
    const s = fadenSzene(
      daten({
        zeilen: {
          m2: [
            {
              art: "uebergabe",
              stand: "erlaubt",
              an: "Ben",
              beleg: {
                id: "act_1",
                vollstaendig: true,
                aktion: "auftrag.uebergeben",
                zeit: "2026-11-30T10:00:06Z",
                seq: 42,
              },
            },
          ],
        },
      }),
      ZEITZONE,
    );
    const b = s.gespraech.find((e): e is Beitrag => e.art === "beitrag" && e.id === "m2");
    expect(b?.zeilen?.[0]?.beleg?.nr).toBe(42);
  });

  it("liest kurz getaktet nur, solange jemand arbeitet", () => {
    expect(abrufAbstand(daten())).toBe(ABRUF_AKTIV_MS);
    expect(abrufAbstand(daten({ auftraege: [], stand: "fertig" }))).toBe(ABRUF_RUHIG_MS);
    expect(abrufAbstand(daten({ notAus: true }))).toBe(ABRUF_RUHIG_MS);
  });
});
