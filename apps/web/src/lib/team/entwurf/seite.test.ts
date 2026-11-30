/**
 * PaiBot – Tests des Lesens für die Seite „Team aus Vorlage“: die Vorlagen kommen aus dem Image,
 * die Entwürfe mit dem Stand, mit dem auch das Anlegen rechnet (der Verfall wirkt mit), die
 * Kennung des angelegten Teams für „Zum Team“, und der Not-Aus steht als Angabe darin.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { type Database, repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import { type ActionId, newId } from "@paibot/shared/ids";
import { describe, expect, it, vi } from "vitest";
import { entwurfSeite } from "./seite";
import { ENTWURF_FORMAT_FASSUNG } from "./verwaltung";
import { ladeVorlage } from "./vorlagen";

vi.setConfig({ testTimeout: 120_000 });

const TAG = 24 * 60 * 60 * 1000;

/** Legt die Vorlage „Content-Team“ aus dem Image als offenen Entwurf ab. */
async function mitEntwurf(db: Database, gilt_bis?: Date) {
  const vorlage = await ladeVorlage("content-team");
  if (vorlage === undefined) throw new Error("Vorlage content-team fehlt im Image");
  return repo.entwuerfe.create(db, {
    origin: "vorlage",
    source: vorlage.quelle,
    title: vorlage.titel,
    content: vorlage.entwurf,
    digest: vorlage.abdruck,
    formatVersion: ENTWURF_FORMAT_FASSUNG,
    ...(gilt_bis === undefined ? {} : { validUntil: gilt_bis }),
  });
}

/** Legt aus einem offenen Entwurf ein Team mit einem Bot an – wie `teamEntwurfAnlegen` es tut. */
async function anlegen(db: Database, entwurfId: Parameters<typeof repo.entwuerfe.anlagen>[1]) {
  return repo.entwuerfe.anwenden(db, {
    entwurfId,
    actionId: newId("action") as ActionId,
    team: { name: "Content", collaboration: "leitung_fuehrt", acceptanceDefault: "leitung" },
    bots: [
      {
        name: "Redaktion",
        role: "Leitet die Arbeit",
        instructions: "Du leitest.",
        avatarShape: "blatt",
        color: "blau",
        maxOutputTokens: 2048,
        leitung: true,
      },
    ],
    maxBots: 50,
  });
}

describe("entwurfSeite", () => {
  it("zeigt die Vorlagen aus dem Image, auch ohne einen einzigen Entwurf", async () => {
    const { db } = await createTestDb();
    const daten = await entwurfSeite(db);
    expect(daten.entwuerfe).toEqual([]);
    // Eine blanke Datenbank hat noch keine Einstellungs-Zeile: Dann steht der Not-Aus an.
    expect(daten.notAus).toBe(true);
    const kennungen = daten.vorlagen.map((v) => v.kennung);
    expect(kennungen).toContain("content-team");
    const content = daten.vorlagen.find((v) => v.kennung === "content-team");
    // Die Vorschau braucht den vollen Wortlaut je Bot, nicht nur den Namen.
    expect(content?.vorlage.bots.length).toBeGreaterThan(0);
    for (const b of content?.vorlage.bots ?? []) expect(b.anweisung.length).toBeGreaterThan(0);
    expect(content?.vorlage.team.leitung.name).toBe("Redaktion");
  });

  it("ein offener Entwurf kommt mit Stand, Abdruck und dem ganzen Inhalt", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db, new Date(Date.now() + 7 * TAG));
    const [eintrag, ...weitere] = (await entwurfSeite(db)).entwuerfe;
    expect(weitere).toEqual([]);
    expect(eintrag?.id).toBe(entwurf.id);
    expect(eintrag?.stand).toBe("offen");
    expect(eintrag?.abdruck).toBe(entwurf.digest);
    // Der Inhalt geht Feld für Feld durch, damit die Vorschau nichts verliert, was sie nicht zeigt.
    expect(eintrag?.inhalt.bots.length).toBe(eintrag?.vorlage.bots.length);
    expect(eintrag?.rueckgaengig).toBeUndefined();
  });

  it("ein Entwurf, dessen Frist um ist, steht nicht mehr als offen da", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db, new Date(Date.now() - 1));
    const daten = await entwurfSeite(db);
    expect(daten.entwuerfe[0]?.stand).toBe("verworfen");
    // Die Seite liest nur: Der Verfall wirkt in der Anzeige, geschrieben wird er nicht. Sonst
    // änderte ein Anzeige-Pfad Daten, ohne Tor-Entscheidung und ohne Beleg.
    expect((await repo.entwuerfe.get(db, entwurf.id))?.status).toBe("offen");
    // Er zählt trotzdem nicht mehr gegen die Grenze „höchstens N offen“.
    expect(await repo.entwuerfe.zaehleOffen(db)).toBe(0);
  });

  it("Gegenprobe: innerhalb der Frist bleibt derselbe Entwurf offen", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db, new Date(Date.now() + 7 * TAG));
    // Dieselbe Zeile, nur zu einem Zeitpunkt vor und nach der Frist gelesen.
    expect((await entwurfSeite(db, new Date(Date.now() + 6 * TAG))).entwuerfe[0]?.stand).toBe(
      "offen",
    );
    expect((await entwurfSeite(db, new Date(Date.now() + 8 * TAG))).entwuerfe[0]?.stand).toBe(
      "verworfen",
    );
    // Auch zweimal gelesen bleibt die Zeile, wie sie ist – lesen schreibt nicht.
    expect((await repo.entwuerfe.get(db, entwurf.id))?.status).toBe("offen");
  });

  it("der Not-Aus steht in den Daten der Seite; ohne Einstellungen steht er an", async () => {
    // Fehlt die Einstellungs-Zeile, zeigt die Seite den Not-Aus als an – denselben Stand, mit dem
    // das Tor rechnet. Sonst stünde hier ein Knopf, den die Aktion gleich darauf ablehnt.
    //
    // Gegenprobe: in `seite.ts` `?? true` wieder auf `?? false` setzen → dieser Test wird rot.
    const { db } = await createTestDb();
    await mitEntwurf(db);
    expect((await entwurfSeite(db)).notAus).toBe(true);
    await repo.settings.ensure(db);
    expect((await entwurfSeite(db)).notAus).toBe(false);
    await repo.settings.update(db, { killSwitch: true });
    expect((await entwurfSeite(db)).notAus).toBe(true);
  });

  // Die Karte „Team … angelegt“ braucht die Kennung für „Zum Team“. Sie steht in `team_anlagen`,
  // nicht im Inhalt des Entwurfs – dort steht nur der Name.
  //
  // Gegenprobe: in `seite.ts` `angelegtesTeam` immer `undefined` zurückgeben lassen → rot.
  it("ein angelegter Entwurf nennt die Kennung des Teams, das daraus entstand", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db);
    // Vorher: Es gibt kein Team, also auch keine Kennung.
    expect((await entwurfSeite(db)).entwuerfe[0]?.teamId).toBeUndefined();
    const ergebnis = await anlegen(db, entwurf.id);
    const [eintrag] = (await entwurfSeite(db)).entwuerfe;
    expect(eintrag?.stand).toBe("angelegt");
    expect(eintrag?.teamId).toBe(ergebnis.team.id);
    expect(eintrag?.rueckgaengig).toBe(true);
  });

  // Löscht der Besitzer das angelegte Team später selbst, bleibt die Zeile in `team_anlagen`
  // stehen (die Tabelle hängt nur an, Trigger `team_anlagen_nur_anhaengen`). Ohne eine Prüfung
  // zeigte „Zum Team“ dann auf eine Adresse, die mit 404 antwortet.
  //
  // Gegenprobe: in `seite.ts` die Zeile mit `repo.teams.get` aus `angelegtesTeam` entfernen →
  // dieser Test wird rot, denn die Kennung des gelöschten Teams steht wieder in den Daten.
  it("ist das angelegte Team gelöscht, nennt die Seite keine Kennung mehr", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db);
    const ergebnis = await anlegen(db, entwurf.id);
    await repo.teams.remove(db, ergebnis.team.id);
    const [eintrag] = (await entwurfSeite(db)).entwuerfe;
    // Der Stand bleibt `angelegt`: Es wurde ja etwas angelegt, und die Bots stehen noch da.
    expect(eintrag?.stand).toBe("angelegt");
    expect(eintrag?.teamId).toBeUndefined();
    // „Rückgängig als Ganzes“ geht ohne das Team nicht mehr; die Seite bietet es darum nicht an.
    expect(eintrag?.rueckgaengig).toBe(false);
    // Die Zeile in `team_anlagen` bleibt – der Beleg, was einmal entstanden ist.
    expect(
      (await repo.entwuerfe.anlagen(db, entwurf.id)).filter((a) => a.objektArt === "team"),
    ).toHaveLength(1);
  });

  it("nach dem Zurücknehmen bleibt keine Team-Kennung stehen", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db);
    await anlegen(db, entwurf.id);
    await repo.entwuerfe.zuruecknehmen(db, entwurf.id, newId("action") as ActionId);
    const [eintrag] = (await entwurfSeite(db)).entwuerfe;
    expect(eintrag?.stand).toBe("zurueck");
    expect(eintrag?.teamId).toBeUndefined();
  });

  it("ein verworfener Entwurf bleibt lesbar, und der Verfall rührt ihn nicht an", async () => {
    const { db } = await createTestDb();
    const entwurf = await mitEntwurf(db, new Date(Date.now() - 1));
    await repo.entwuerfe.verwerfen(db, entwurf.id);
    expect((await entwurfSeite(db)).entwuerfe[0]?.stand).toBe("verworfen");
    expect((await repo.entwuerfe.get(db, entwurf.id))?.status).toBe("verworfen");
  });
});
