/**
 * PaiBot – Tests zum Not-Aus über alle Fäden: Er geht in zwei Transaktionen (erst der Schalter mit
 * neuer Epoche, dann das Ende der offenen Aufträge). Zwischen beiden liegt der einzige Punkt, an
 * dem ein Absturz etwas hinterlässt – diese Tests halten genau dort an und prüfen, dass auch dann
 * kein Folge-Lauf mehr entsteht und nach dem Aufheben nichts von selbst anläuft.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { repo } from "@paibot/db";
import { newId } from "@paibot/shared/ids";
import { afterEach, describe, expect, it } from "vitest";
import { _ersetzeNotausHaltepunkt, GRUND_NOTAUS, notAusAn } from "../notaus/notaus";
import { daten, type Welt, welt } from "./testing";

afterEach(() => {
  _ersetzeNotausHaltepunkt(undefined);
});

/** Versucht, unter der Wurzel des Fadens einen Folge-Auftrag für ein Mitglied anzulegen. */
async function folgeVersuch(w: Welt, botId: string) {
  const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
  if (wurzel === undefined) return undefined;
  return repo.auftraege.folgeAnlegenBedingt(w.db, {
    art: "uebergabe",
    parentAuftragId: wurzel.id,
    conversationId: w.faden,
    botId: botId as never,
    geber: `bot:${w.lea}`,
    zettel: "Mach bitte weiter.",
    actionId: newId("action"),
  });
}

describe("Not-Aus über alle Fäden", () => {
  // Gegenprobe: in `notaus.ts` die zweite Transaktion (`offeneAbbrechen`) entfernen → rot, der
  // Auftrag bliebe `arbeitet`; die Epoche nicht erhöhen (Trigger `settings_epoche` abschalten) →
  // rot, der Versuch am Haltepunkt legte einen Folge-Auftrag an.
  it("mitten im Faden: am Haltepunkt entsteht kein Folge-Auftrag, danach endet der Baum", async () => {
    const w = await welt();
    daten(await w.senden("Fang bitte an"));
    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    if (wurzel === undefined) throw new Error("keine Wurzel");
    const vorher = await repo.settings.auftragsEinstellungen(w.db);

    let amHaltepunkt: Awaited<ReturnType<typeof folgeVersuch>> | "nicht_gelaufen" =
      "nicht_gelaufen";
    let schalterAmHaltepunkt = false;
    _ersetzeNotausHaltepunkt(async () => {
      schalterAmHaltepunkt = await notAusAn(w.db);
      amHaltepunkt = await folgeVersuch(w, w.ben);
    });

    const r = await w.notaus(true);
    expect(r.status).toBe(200);
    expect((r.body.daten as { an: boolean; beendet: number }).beendet).toBe(1);

    // Der Schalter stand schon, als der Versuch lief – und trotzdem entstand kein Folge-Auftrag.
    expect(schalterAmHaltepunkt).toBe(true);
    expect(amHaltepunkt).toBeUndefined();

    const nachher = await repo.settings.auftragsEinstellungen(w.db);
    expect(nachher?.notausEpoche).toBe((vorher?.notausEpoche ?? 0) + 1);
    const baum = await repo.auftraege.baum(w.db, wurzel.rootId);
    expect(baum.map((a) => a.status)).toEqual(["abgebrochen"]);
    expect(baum[0]?.endGrund).toBe(GRUND_NOTAUS);
    expect(await repo.faeden.get(w.db, w.faden)).toMatchObject({ stand: "laufend" });
  });

  // Gegenprobe: in `folgeAnlegenBedingt` die Bedingung `wurzel.status in (…)` entfernen → rot,
  // nach dem Aufheben entstünde doch ein Folge-Auftrag unter dem beendeten Baum.
  it("nach dem Aufheben läuft nichts von selbst wieder an", async () => {
    const w = await welt();
    const erste = daten(await w.senden("Fang bitte an"));
    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    if (wurzel === undefined) throw new Error("keine Wurzel");

    expect((await w.notaus(true)).status).toBe(200);
    // Der vorgemerkte Lauf endet im Betrieb durch den Wächter; hier steht er für ihn ein.
    await repo.runs.finish(w.db, erste.runId as never, { status: "cancelled" });
    expect((await w.notaus(false)).status).toBe(200);
    expect(await notAusAn(w.db)).toBe(false);

    // Weder der alte Baum noch ein Folge-Auftrag: Erst deine nächste Nachricht startet wieder.
    expect(await folgeVersuch(w, w.ben)).toBeUndefined();
    expect(await repo.auftraege.offeneWurzel(w.db, w.faden)).toBeUndefined();
    expect(await repo.runs.getActive(w.db, w.faden)).toBeUndefined();
    expect(w.einreihen.jobs.length).toBe(1);

    const d = daten(await w.senden("Neuer Anlauf"));
    expect(d.neueWurzel).toBe(true);
    expect((await repo.auftraege.offeneWurzel(w.db, w.faden))?.rootId).not.toBe(wurzel.rootId);
  });

  // Gegenprobe: `killSwitch: settings?.killSwitch ?? false` in `faden/senden.ts` durch `false`
  // ersetzen → rot, deine Nachricht ginge trotz Not-Aus durch.
  it("bei eingeschaltetem Not-Aus nimmt der Faden keine Nachricht an", async () => {
    const w = await welt();
    expect((await w.notaus(true)).status).toBe(200);
    const r = await w.senden("Fang bitte an");
    expect(r.status).toBe(409);
    expect(r.body.fehler?.code).toBe("angehalten");
    expect(await repo.messages.listForConversation(w.db, w.faden)).toEqual([]);
    expect(w.einreihen.jobs).toEqual([]);
  });

  it("Aufheben beendet keine Aufträge und meldet keine Zahl", async () => {
    const w = await welt();
    expect((await w.notaus(true)).status).toBe(200);
    const r = await w.notaus(false);
    expect(r.body.daten).toMatchObject({ an: false });
    expect((r.body.daten as { beendet?: number }).beendet).toBeUndefined();
  });
});
