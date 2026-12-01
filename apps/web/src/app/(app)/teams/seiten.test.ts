/**
 * PaiBot – Render-Tests der Seiten „Bots und Teams“, „Team verwalten“ und des Steckbriefs eines
 * Bots: Listen und Formulare, der Hinweis am Schalter „Zusammenarbeit“ ohne Tagesgrenze, und dass
 * der Haupt-Assistent keinen Knopf zum Löschen hat.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { newId } from "@paibot/shared/ids";
import type { TeamsBot, TeamsTeam } from "@paibot/ui";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BotSeiteDaten, TeamsSeiteDaten } from "../../../lib/teams/seite";
import { BotSteckbrief } from "../bot/[id]/BotSteckbrief";
import { loeschenText, TeamSeite } from "./[id]/TeamSeite";
import { TeamsSeite } from "./TeamsSeite";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined, refresh: () => undefined }),
  usePathname: () => "/teams",
}));

const teamId = newId("team");
const milaId = newId("bot");

const mila: TeamsBot = {
  id: milaId,
  name: "Mila",
  rolle: "Schreibt Entwürfe",
  farbe: "blau",
  form: "blatt",
  modell: "Beispiel-Modell A",
  pausiert: false,
  haupt: false,
  teamId,
  darf: ["Entwürfe schreiben"],
  fragt: [],
  nie: [],
};

const team: TeamsTeam = {
  id: teamId,
  name: "Content",
  leitungId: milaId,
  zusammenarbeit: "leitung_fuehrt",
  abnahme: "leitung",
};

const uebersicht = (teil: Partial<TeamsSeiteDaten> = {}): TeamsSeiteDaten => ({
  teams: [{ team, mitglieder: [mila] }],
  ohneTeam: [],
  ohneTagesbudget: false,
  ...teil,
});

const botDaten = (teil: Partial<BotSeiteDaten> = {}): BotSeiteDaten => ({
  bot: mila,
  team,
  teams: [{ id: teamId, name: "Content" }],
  haupt: false,
  ...teil,
});

describe("Seite „Bots und Teams“", () => {
  it("zeigt jedes Team mit Mitgliederzahl und Leitung, dazu die Formulare zum Anlegen", () => {
    const aus = renderToStaticMarkup(h(TeamsSeite, { daten: uebersicht() }));
    expect(aus).toContain("Content");
    expect(aus).toContain("Mila");
    expect(aus).toContain(`href="/teams/${teamId}"`);
    expect(aus).toContain("Team anlegen");
    expect(aus).toContain("Bot anlegen");
  });

  it("ohne Teams und ohne Bots ohne Team stehen die leeren Sätze", () => {
    const aus = renderToStaticMarkup(
      h(TeamsSeite, { daten: uebersicht({ teams: [], ohneTeam: [] }) }),
    );
    expect(aus).not.toContain(`href="/teams/${teamId}"`);
    expect(aus).toContain("Team anlegen");
  });

  it("ein Bot ohne Team führt auf seinen Steckbrief", () => {
    const aus = renderToStaticMarkup(
      h(TeamsSeite, {
        daten: uebersicht({ teams: [], ohneTeam: [{ ...mila, teamId: undefined }] }),
      }),
    );
    expect(aus).toContain(`href="/bot/${milaId}"`);
  });

  // Gegenprobe zur Mehrzahl: Ein Team mit genau einem Bot sagt „1 Bot“, nicht „1 Bots“.
  it("die Karte sagt „1 Bot“ bei einem Mitglied, „2 Bots“ bei zweien", () => {
    const einBot = renderToStaticMarkup(h(TeamsSeite, { daten: uebersicht() }));
    expect(einBot).toContain("1 Bot");
    expect(einBot).not.toContain("1 Bots");

    const zweiter: TeamsBot = { ...mila, id: newId("bot"), name: "Noa" };
    const zweiBots = renderToStaticMarkup(
      h(TeamsSeite, {
        daten: uebersicht({ teams: [{ team, mitglieder: [mila, zweiter] }] }),
      }),
    );
    expect(zweiBots).toContain("2 Bots");
  });
});

describe("Seite eines Teams", () => {
  // Gegenprobe zur Pflicht: Gibt `TeamSeite` `ohneTagesbudget` nicht weiter, wird dieser Test rot.
  it("ohne Tagesgrenze steht der Hinweis am Schalter „Zusammenarbeit“, mit Grenze nicht", () => {
    const zeige = (ohneTagesbudget: boolean) =>
      renderToStaticMarkup(
        h(TeamSeite, { daten: { team, mitglieder: [mila], ohneTagesbudget, faeden: 0 } }),
      );
    expect(zeige(true)).toContain('data-baustein="zusammenarbeit-hinweis"');
    expect(zeige(false)).not.toContain('data-baustein="zusammenarbeit-hinweis"');
  });

  it("hat einen Knopf zum Löschen des Teams", () => {
    const aus = renderToStaticMarkup(
      h(TeamSeite, { daten: { team, mitglieder: [mila], ohneTagesbudget: false, faeden: 0 } }),
    );
    expect(aus).toContain("Content");
    expect(aus).toContain("Team löschen …");
  });

  // Der Bestätigungs-Dialog sagt vorher, was mitgeht (ADR „Fäden gehen mit dem Team“). Der Dialog
  // selbst rendert erst nach dem Klick (`Dialog` gibt `null` zurück, solange er zu ist), darum
  // prüft der Test den Satz, den er zeigt.
  it("der Satz im Dialog nennt die Zahl der Fäden, mit Mehrzahl", () => {
    expect(loeschenText(0)).toBe(
      "Das Team wird entfernt. Seine Bots bleiben und stehen danach unter „Ohne Team“.",
    );
    expect(loeschenText(1)).toContain("sein Faden");
    expect(loeschenText(1)).not.toContain("Fäden");
    expect(loeschenText(3)).toContain("seine 3 Fäden");
    // Gegenprobe zur Mehrzahl: Bei drei Fäden darf nicht der Satz für einen stehen.
    expect(loeschenText(3)).not.toContain("sein Faden");
    // Mit Fäden sagt der Dialog, dass es endgültig ist; ohne Fäden steht das nicht da.
    expect(loeschenText(2)).toContain("nicht rückgängig");
    expect(loeschenText(0)).not.toContain("nicht rückgängig");
  });
});

describe("Steckbrief eines Bots in der App", () => {
  it("zeigt den Bot, die Wahl des Teams und die Knöpfe für Pause und Löschen", () => {
    const aus = renderToStaticMarkup(h(BotSteckbrief, { daten: botDaten(), notAus: false }));
    expect(aus).toContain("Mila");
    expect(aus).toContain("Content");
    expect(aus).toContain("Kein Team");
    expect(aus).toContain("Pausieren");
    expect(aus).toContain("Löschen …");
  });

  it("ein pausierter Bot bekommt den Hinweis und den Knopf zum Fortsetzen", () => {
    const aus = renderToStaticMarkup(
      h(BotSteckbrief, { daten: botDaten({ bot: { ...mila, pausiert: true } }), notAus: false }),
    );
    expect(aus).toContain('data-baustein="pausiert"');
    expect(aus).toContain("Fortsetzen");
  });

  // Gegenprobe zur Vorbedingung „Standard-Bot bleibt“: Zeigt die Seite den Knopf auch für den
  // Haupt-Assistenten, wird dieser Test rot.
  it("den Haupt-Assistenten löscht niemand: kein Knopf, sondern der Satz dazu", () => {
    const aus = renderToStaticMarkup(
      h(BotSteckbrief, {
        daten: botDaten({ bot: { ...mila, haupt: true, teamId: undefined }, haupt: true }),
        notAus: false,
      }),
    );
    expect(aus).not.toContain("Löschen …");
    expect(aus).toContain("Er bleibt und lässt sich nicht löschen");
  });
});
