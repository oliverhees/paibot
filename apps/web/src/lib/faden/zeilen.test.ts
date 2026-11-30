/**
 * PaiBot – Tests zur Anzeige erkannter Zeilen: Je Zeile steht unter der Antwort, was erkannt wurde,
 * der Zettel als reiner Text und das Ergebnis des Tors mit Beleg; Grenzen eines Bots nur als
 * Vorschlag ohne Wirkung; eine Bitte und „Frage an dich:“ ohne Tor mit festem Hinweis.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { zeilenAktionId } from "@paibot/agents/raum";
import { type GespeicherterWunsch, type GespeicherteZeilen, repo } from "@paibot/db";
import { type BotId, newId } from "@paibot/shared/ids";
import { describe, expect, it } from "vitest";
import { ladeVerlauf } from "../chat/laden";
import type { BelegKurz, ZeileAnzeige } from "../chat/typen";
import { daten, welt } from "./testing";
import { zeilenAnzeige } from "./zeilen";
import { erkannteZeile, zettelTeile } from "./zeilen-anzeige";

const BEN = newId("bot") as BotId;
const ANTWORT = newId("message");
const TEXTE = { naechsteStufe: "später", ohneZiel: "ohne Ziel", offen: "gleich" } as const;

function weg(
  code: string,
  inTabelle: boolean,
  zielRolle: "leitung" | "mitglied" = "mitglied",
): GespeicherterWunsch["weg"] {
  return {
    code,
    inTabelle,
    geberRolle: "leitung",
    zielRolle,
    art: "uebergabe",
    auftragArt: "uebergabe",
    sameTeam: true,
    zielHatAuftrag: false,
  };
}

function wunsch(teil: Partial<GespeicherterWunsch>): GespeicherterWunsch {
  return {
    art: "uebergabe",
    zeile: 1,
    ziel: { botId: BEN, name: "Ideen" },
    zettel: "Sammle fünf Blickwinkel. Fertig, wenn: fünf Stichpunkte",
    fertigWenn: "fünf Stichpunkte",
    weg: weg("W-01", true),
    ...teil,
  };
}

function zeilen(...wuensche: GespeicherterWunsch[]): GespeicherteZeilen {
  return { fassung: 1, grund: null, unklar: false, wuensche };
}

function beleg(outcome: "allow" | "deny" | "ask", grund = "Weg nicht erlaubt"): BelegKurz {
  return {
    id: "beleg",
    vollstaendig: true,
    aktion: "auftrag.uebergeben",
    zeit: "2026-11-29T10:00:00.000Z",
    seq: 42,
    art: "decision",
    entscheidung: { outcome, regeln: [{ id: "R-015", version: 1 }], grund },
  };
}

describe("zeilenAnzeige", () => {
  // Gegenprobe: in `zeilen.ts` die Kennung anders ableiten (etwa ohne Zeilennummer) → rot, die
  // Anzeige fände den Beleg der Zeile nicht.
  it("findet je Zeile die Entscheidung unter derselben Kennung wie der Faden-Lauf", async () => {
    const gefragt: string[] = [];
    const erwartet = await zeilenAktionId(ANTWORT, 3);
    const liste = await zeilenAnzeige(ANTWORT, zeilen(wunsch({ zeile: 3 })), async (id) => {
      gefragt.push(id);
      return id === erwartet ? beleg("allow") : undefined;
    });
    expect(gefragt).toEqual([erwartet]);
    expect(liste).toEqual([
      expect.objectContaining({ art: "uebergabe", an: "Ideen", stand: "erlaubt", weg: "W-01" }),
    ]);
    expect(liste[0]?.beleg?.seq).toBe(42);
  });

  it("Ablehnung und Rückfrage des Tors: abgelehnt mit Grund", async () => {
    for (const outcome of ["deny", "ask"] as const) {
      const [z] = await zeilenAnzeige(ANTWORT, zeilen(wunsch({})), async () => beleg(outcome));
      expect(z).toMatchObject({ stand: "abgelehnt", grund: "Weg nicht erlaubt" });
    }
  });

  it("ohne Beleg: das Tor hat noch nicht entschieden", async () => {
    const [z] = await zeilenAnzeige(ANTWORT, zeilen(wunsch({})), async () => undefined);
    expect(z).toMatchObject({ stand: "offen" });
    expect(z?.beleg).toBeUndefined();
  });

  // Gegenprobe: in `zeilen.ts` den Zweig `spaeter` entfernen → rot, die Bitte suchte einen Beleg.
  it("erlaubte Bitte und Frage an dich: kein Tor, fester Hinweis", async () => {
    const gefragt: string[] = [];
    const liste = await zeilenAnzeige(
      ANTWORT,
      zeilen(
        wunsch({ art: "bitte", weg: weg("W-05", true) }),
        wunsch({ art: "frage", zeile: 2, ziel: null, weg: null }),
      ),
      async (id) => {
        gefragt.push(id);
        return undefined;
      },
    );
    expect(gefragt).toEqual([]);
    expect(liste.map((z) => z.stand)).toEqual(["spaeter", "spaeter"]);
  });

  it("Rückgabe heißt in der Anzeige „zurück“; ein unbekannter Name hat kein Ziel", async () => {
    const liste = await zeilenAnzeige(
      ANTWORT,
      zeilen(wunsch({ art: "rueckgabe" }), wunsch({ zeile: 2, ziel: null, weg: null })),
      async () => beleg("allow"),
    );
    expect(liste.map((z) => [z.art, z.stand])).toEqual([
      ["zurueck", "erlaubt"],
      ["uebergabe", "ohne_ziel"],
    ]);
  });

  it("unklare Antwort: genau die feste Zeile, keine Wünsche", async () => {
    const liste = await zeilenAnzeige(
      ANTWORT,
      { fassung: 1, grund: "abgebrochen", unklar: true, wuensche: [] },
      async () => beleg("allow"),
    );
    expect(liste).toEqual([{ art: "unklar", stand: "unklar" }]);
  });
});

describe("Zettel und Baustein", () => {
  // Gegenprobe: in `zeilen-anzeige.ts` die Grenzen im Ziel lassen → rot, die Grenzen eines Bots
  // stünden wie ein Teil des Auftrags da, nicht als Vorschlag ohne Wirkung.
  it("Grenzen eines Bots stehen nur als Vorschlag im Zettel", () => {
    const z: ZeileAnzeige = {
      art: "uebergabe",
      stand: "erlaubt",
      an: "Ideen",
      von: "Redaktion",
      zettelText: "Sammle Ideen. Grenzen: höchstens 3 Schritte Fertig, wenn: fünf Stichpunkte",
      fertigWenn: "fünf Stichpunkte",
      beleg: beleg("allow"),
      weg: "W-01",
    };
    const e = erkannteZeile(z, "Europe/Berlin", TEXTE);
    expect(e.zettel).toMatchObject({
      von: "Redaktion",
      ziel: "Sammle Ideen.",
      fertigWenn: ["fünf Stichpunkte"],
      grenzenVorschlag: "höchstens 3 Schritte",
      abnahme: "leitung",
    });
    expect(e.zettel?.grenzen).toBeUndefined();
    expect(e.beleg).toMatchObject({ nr: 42, weg: "W-01", zeit: "11:00" });
    expect(e.ergebnis).toBe("erlaubt");
  });

  it("ohne Grenzen: Ziel und Fertig-Bedingung", () => {
    expect(zettelTeile("Schreib den Entwurf. Fertig, wenn: 300 Wörter", "300 Wörter")).toEqual({
      ziel: "Schreib den Entwurf.",
      fertigWenn: ["300 Wörter"],
    });
  });

  it("Stand ohne Tor: Ergebnis offen mit festem Hinweis", () => {
    const e = erkannteZeile({ art: "bitte", stand: "spaeter", an: "Ben" }, "UTC", TEXTE);
    expect(e).toMatchObject({ ergebnis: "offen", hinweis: "später" });
    expect(erkannteZeile({ art: "uebergabe", stand: "offen" }, "UTC", TEXTE).hinweis).toBe(
      "gleich",
    );
  });
});

describe("ladeVerlauf im Faden", () => {
  // Gegenprobe: in `laden.ts` die Zeilen nicht mitgeben → rot.
  it("liefert die gespeicherten Zeilen je Antwort, mit Namen des schreibenden Bots", async () => {
    const w = await welt();
    const lauf = daten(await w.senden("Fang bitte an"));
    const antwort = await repo.messages.insert(w.db, {
      conversationId: w.faden,
      role: "assistant",
      status: "streaming",
      runId: lauf.runId as never,
      botId: w.lea,
    });
    await repo.messages.finalize(w.db, antwort.id, {
      status: "complete",
      content: "@Ben: Sammle Ideen. Fertig, wenn: drei",
      zeilen: zeilen(
        wunsch({
          ziel: { botId: w.ben, name: "Ben" },
          zettel: "Sammle Ideen. Fertig, wenn: drei",
          fertigWenn: "drei",
        }),
      ),
    });
    const verlauf = await ladeVerlauf(w.db, w.faden, { mitSchritten: true });
    const liste = verlauf?.zeilen?.[antwort.id];
    expect(liste).toHaveLength(1);
    expect(liste?.[0]).toMatchObject({ art: "uebergabe", an: "Ben", stand: "offen" });
    expect(liste?.[0]?.von).toBeTruthy();
  });
});
