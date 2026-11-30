/**
 * PaiBot – Tests des Posteingangs „Wartet auf dich“ und der Ansicht eines Fadens gegen eine echte
 * Datenbank: offene Fragen, Abnahmen, Autor je Antwort, Budget und Not-Aus.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import { repo } from "@paibot/db";
import type { RunId } from "@paibot/shared/ids";
import { describe, expect, it } from "vitest";
import { ladeFadenAnsicht } from "../faden/ansicht";
import { daten, type Welt, welt } from "../faden/testing";
import { ladePosteingang } from "./posteingang";

/** Die Leitung fragt dich im Faden: Antwort mit Autor, Auftrag wartet auf dich. */
async function leitungFragt(w: Welt, id = w.faden, tokens = { ein: 400, aus: 800 }) {
  const erste = daten(await w.senden("Fang bitte an", id));
  const wurzel = await repo.auftraege.offeneWurzel(w.db, id);
  if (wurzel === undefined || erste.runId === undefined) throw new Error("keine Wurzel");
  const lauf = erste.runId as RunId;
  await repo.runs.markRunning(w.db, lauf);
  const frage = await repo.messages.insert(w.db, {
    conversationId: id,
    role: "assistant",
    content: "Frage an dich: welcher Ton?",
    runId: lauf,
    botId: w.lea,
    auftragId: wurzel.id,
    tokensIn: tokens.ein,
    tokensOut: tokens.aus,
  });
  await repo.runs.finish(w.db, lauf, { status: "succeeded" });
  await repo.auftraege.statusSetzen(w.db, wurzel.id, { von: "arbeitet", nach: "wartet_auf_dich" });
  await repo.faeden.standSetzen(w.db, id, {
    stand: "wartet_auf_dich",
    stabBei: repo.faeden.STAB_PERSON,
  });
  return { frage, wurzel };
}

describe("Posteingang", () => {
  // Gegenprobe: in `posteingang.ts` die Abfrage `offeneFrage` weglassen → rot, die Frage stünde
  // als Abnahme da.
  it("zeigt die offene Frage eines Bots mit Faden, Team und Name des Bots", async () => {
    const w = await welt();
    const { frage } = await leitungFragt(w);
    const p = await ladePosteingang(w.db);
    expect(p.abnahmen).toEqual([]);
    expect(p.fragen).toHaveLength(1);
    expect(p.fragen[0]).toMatchObject({
      fadenId: w.faden,
      fadenTitel: "Kampagne",
      teamName: "Studio",
      messageId: frage.id,
      botName: "Lea",
      text: "Frage an dich: welcher Ton?",
      untrusted: false,
    });
  });

  it("eine beantwortete Frage ist nicht mehr offen", async () => {
    const w = await welt();
    await leitungFragt(w);
    daten(await w.senden("Freundlich, bitte"));
    const p = await ladePosteingang(w.db);
    expect(p.fragen).toEqual([]);
  });

  // Gegenprobe: in `posteingang.ts` den Stand `wartet_auf_abnahme` übergehen → rot.
  it("zeigt eine wartende Abnahme; laufende und fertige Fäden nicht", async () => {
    const w = await welt();
    const zweiter = await w.neuerFaden("Nebenbei");
    daten(await w.senden("Fang an", zweiter));
    await repo.faeden.standSetzen(w.db, w.faden, {
      stand: "wartet_auf_abnahme",
      stabBei: repo.faeden.STAB_PERSON,
    });
    const p = await ladePosteingang(w.db);
    expect(p.abnahmen).toEqual([{ fadenId: w.faden, fadenTitel: "Kampagne", teamName: "Studio" }]);
    expect(p.fragen).toEqual([]);
  });

  // Gegenprobe: in `posteingang.ts` die Abfrage `letzteWurzel` weglassen → rot, jeder frisch
  // angelegte Team-Chat stünde als Abnahme im Posteingang.
  it("ein frischer Faden ohne Auftrag ist weder Frage noch Abnahme", async () => {
    const w = await welt();
    expect((await repo.faeden.get(w.db, w.faden))?.stand).toBe("wartet_auf_dich");
    const p = await ladePosteingang(w.db);
    expect(p.abnahmen).toEqual([]);
    expect(p.fragen).toEqual([]);
  });

  it("meldet den Not-Aus", async () => {
    const w = await welt();
    expect((await ladePosteingang(w.db)).notAus).toBe(false);
    expect((await w.notaus(true)).status).toBe(200);
    expect((await ladePosteingang(w.db)).notAus).toBe(true);
  });
});

describe("Ansicht eines Fadens", () => {
  it("liest Antworten mit ihrem Autor, den Baum und das Budget aus der Datenbank", async () => {
    const w = await welt();
    await leitungFragt(w);
    const a = await ladeFadenAnsicht(w.db, w.faden, new Date());
    if (a === undefined) throw new Error("keine Ansicht");
    expect(a.titel).toBe("Kampagne");
    expect(a.team).toMatchObject({ id: w.teamId, name: "Studio", leitungId: w.lea });
    expect(a.bots.map((b) => b.name).sort()).toEqual(["Ben", "Cora", "Lea"]);
    expect(a.nachrichten.map((n) => [n.rolle, n.botId])).toEqual([
      ["user", undefined],
      ["assistant", w.lea],
    ]);
    expect(a.auftraege.map((x) => x.status)).toEqual(["wartet_auf_dich"]);
    expect(a.budget).toMatchObject({ verbraucht: 1200, zuschlaege: 0, erreicht: false });
    expect(a.fertigWenn).toEqual(["Drei Texte"]);
    expect(a.notAus).toBe(false);
  });

  // Gegenprobe: in `ansicht.ts` `erreicht` immer `false` setzen → rot.
  it("meldet die Grenze erst, wenn der Baum sein Budget ausgeschöpft hat", async () => {
    const w = await welt();
    // Grenze je Baum ab Werk: 200 000 Token.
    await leitungFragt(w, w.faden, { ein: 150_000, aus: 50_000 });
    const a = await ladeFadenAnsicht(w.db, w.faden, new Date());
    expect(a?.budget).toMatchObject({ verbraucht: 200_000, grenze: 200_000, erreicht: true });
  });

  it("liefert nichts für eine Unterhaltung, die kein Faden ist", async () => {
    const w = await welt();
    const u = await repo.conversations.create(w.db, { title: "Allein", botId: w.lea });
    expect(await ladeFadenAnsicht(w.db, u.id, new Date())).toBeUndefined();
  });
});
