/**
 * PaiBot – Tests: Der Rahmen-Text zur Zeilen-Form kommt nur, wenn eine Übergabe gehen kann.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import type { AuftragId } from "@paibot/db";
import type { ConversationId, TeamId } from "@paibot/shared/ids";
import { describe, expect, it } from "vitest";
import type { FadenKontext } from "./kontext";
import { zeilenRahmen } from "./rahmen";

const LEITUNG = "bot_01leitung000000000000000";
const IDEEN = "bot_01ideen00000000000000000";
const ENTWURF = "bot_01entwurf000000000000000";

function faden(aenderung: {
  rolle?: "leitung" | "mitglied";
  zusammenarbeit?: "aus" | "leitung_fuehrt";
  art?: string;
  vorbelastet?: boolean;
  baumFrei?: boolean;
  pausiert?: boolean;
}): FadenKontext {
  return {
    teamId: "tea_x" as TeamId,
    kopf: { ziel: "Artikel", fertigWenn: [] },
    vorbelastet: aenderung.vorbelastet ?? false,
    auftrag: {
      id: "auf_a" as AuftragId,
      rootId: "auf_a" as AuftragId,
      conversationId: "con_x" as ConversationId,
      art: (aenderung.art ?? "wurzel") as never,
      gueltig: true,
      wurzelAm: new Date(0),
    },
    mitglieder: [],
    zeilen: [],
    baumTokensVorher: 0,
    zuschlagTokens: 0,
    grenzen: { maxTokens: 1000, maxMinuten: 30 },
    raum: {
      leitungId: LEITUNG,
      rolle: aenderung.rolle ?? "leitung",
      bots: [
        { id: LEITUNG, name: "Redaktion", pausiert: false },
        { id: IDEEN, name: "Ideen", pausiert: aenderung.pausiert ?? false },
        { id: ENTWURF, name: "Entwurf", pausiert: false },
      ],
      botIdsMitAuftrag: [LEITUNG],
      zusammenarbeit: aenderung.zusammenarbeit ?? "leitung_fuehrt",
      baumFrei: aenderung.baumFrei ?? true,
    },
  } as FadenKontext;
}

// Gegenprobe: `zeilenRahmen` liefert immer `{ mitglieder }` → die Fälle „fehlt“ werden rot.
describe("zeilenRahmen", () => {
  it("Leitung im Faden mit Zusammenarbeit und freiem Baum: mit Mitgliedern ohne die Leitung", () => {
    expect(zeilenRahmen(faden({}), LEITUNG)).toEqual({ mitglieder: ["Ideen", "Entwurf"] });
  });

  it("ein angehaltenes Mitglied wird nicht genannt", () => {
    expect(zeilenRahmen(faden({ pausiert: true }), LEITUNG)).toEqual({ mitglieder: ["Entwurf"] });
  });

  it.each([
    ["Direkt-Chat (kein Faden)", undefined, LEITUNG],
    ["Mitglied", faden({ rolle: "mitglied" }), IDEEN],
    ["Zusammenarbeit aus", faden({ zusammenarbeit: "aus" }), LEITUNG],
    ["nach fremden Inhalten", faden({ vorbelastet: true }), LEITUNG],
    ["Baum voll (Tiefe oder Anzahl)", faden({ baumFrei: false }), LEITUNG],
    [
      "Auftrag einer Art, aus der die Leitung nicht weitergibt",
      faden({ art: "rueckmeldung" }),
      LEITUNG,
    ],
    ["Bot ist nicht die Leitung, obwohl die Rolle so steht", faden({}), IDEEN],
  ])("%s: kein Rahmen-Text", (_n, f, botId) => {
    expect(zeilenRahmen(f, botId)).toBeUndefined();
  });

  it("alle Mitglieder angehalten: kein Rahmen-Text", () => {
    const f = faden({});
    const ohneMitglied = {
      ...f,
      raum: { ...f.raum, bots: f.raum.bots.filter((b) => b.id === LEITUNG) },
    };
    expect(zeilenRahmen(ohneMitglied, LEITUNG)).toBeUndefined();
  });
});
