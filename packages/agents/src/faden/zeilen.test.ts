/**
 * PaiBot – Tests: Zeilen einer Antwort im Faden in der gespeicherten Form – nur aus normal
 * beendeten Antworten, unklare Antworten mit fester Zeile, Zettel bereinigt.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { describe, expect, it } from "vitest";
import { type ZeilenUmfeld, zeilenFuerAntwort } from "./zeilen";

const LEITUNG = "bot_01leitung000000000000000";
const IDEEN = "bot_01ideen00000000000000000";
const ENTWURF = "bot_01entwurf000000000000000";

const umfeld: ZeilenUmfeld = {
  geberBotId: LEITUNG,
  rolle: "leitung",
  bots: [
    { id: LEITUNG, name: "Redaktion", pausiert: false },
    { id: IDEEN, name: "Ideen", pausiert: false },
    { id: ENTWURF, name: "Entwurf", pausiert: false },
  ],
  leitungId: LEITUNG,
  auftragArt: "wurzel",
  botIdsMitAuftrag: [LEITUNG, IDEEN],
};

const normal = (text: string) => ({ text, laufStatus: "succeeded", finishReason: "stop" });

describe("zeilenFuerAntwort", () => {
  it("eine Übergabe der Leitung: Ziel, Zettel, Fertig-wenn und Weg", () => {
    const z = zeilenFuerAntwort(
      umfeld,
      normal("Los geht's.\n@Ideen: Sammle fünf Blickwinkel. Fertig, wenn: fünf Stichpunkte"),
    );
    expect(z.unklar).toBe(false);
    expect(z.grund).toBeNull();
    expect(z.wuensche).toHaveLength(1);
    const [w] = z.wuensche;
    expect(w?.art).toBe("uebergabe");
    expect(w?.zeile).toBe(2);
    expect(w?.ziel).toEqual({ botId: IDEEN, name: "Ideen" });
    expect(w?.zettel).toContain("Sammle fünf Blickwinkel");
    expect(w?.fertigWenn).toBe("fünf Stichpunkte");
    expect(w?.weg?.code).toBe("leitung_an_mitglied");
  });

  it("Zurück an und Fertig werden erkannt", () => {
    const zurueck = zeilenFuerAntwort(umfeld, normal("Zurück an @Ideen: Zu kurz."));
    expect(zurueck.wuensche[0]?.art).toBe("rueckgabe");
    expect(zurueck.wuensche[0]?.weg?.code).toBe("leitung_gibt_zurueck");
    expect(zurueck.wuensche[0]?.weg?.zielHatAuftrag).toBe(true);
    const fertig = zeilenFuerAntwort(umfeld, normal("Fertig: Artikel steht."));
    expect(fertig.wuensche[0]?.art).toBe("fertig");
  });

  it.each([
    ["abgebrochen", "cancelled", ""],
    ["gescheitert", "failed", ""],
    ["zu lang (Grund length)", "succeeded", "length"],
  ])(
    "%s: keine Wünsche, aber die feste Zeile, weil eine Zeile darin stand",
    (_n, status, grund) => {
      const z = zeilenFuerAntwort(umfeld, {
        text: "@Ideen: Sammle.",
        laufStatus: status,
        finishReason: grund,
      });
      expect(z.wuensche).toEqual([]);
      expect(z.grund).toBe("nicht_normal_beendet");
      expect(z.unklar).toBe(true);
    },
  );

  it("nicht normal beendet ohne zeilenartigen Text: keine feste Zeile", () => {
    const z = zeilenFuerAntwort(umfeld, {
      text: "Ich habe nachgedacht.",
      laufStatus: "failed",
      finishReason: "",
    });
    expect(z.wuensche).toEqual([]);
    expect(z.unklar).toBe(false);
  });

  it.each([
    ["HTML", "<b>x</b>\n@Ideen: Sammle."],
    ["Bidi", "@Ideen: Sammle‮."],
    ["\\r\\n", "Hallo\r\n@Ideen: Sammle."],
    ["Widerspruch", "@Ideen: Sammle.\nFertig: Schon fertig."],
    ["zwei Zeilen der Leitung", "@Ideen: Sammle.\n@Entwurf: Schreib."],
  ])("%s: keine Wünsche, feste Zeile", (_n, text) => {
    const z = zeilenFuerAntwort(umfeld, normal(text));
    expect(z.wuensche).toEqual([]);
    expect(z.unklar).toBe(true);
  });

  it("der gespeicherte Zettel ist bereinigt", () => {
    const z = zeilenFuerAntwort(umfeld, normal("@Ideen: Sammle​ Ideen."));
    expect(z.wuensche[0]?.zettel).toBe("Sammle Ideen.");
  });
});
