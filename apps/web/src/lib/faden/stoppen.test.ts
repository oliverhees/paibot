/**
 * PaiBot – Tests zum Stoppen eines Fadens: der ganze Auftragsbaum endet, der Staffelstab liegt
 * wieder bei dir, der laufende Lauf ist zum Abbruch vorgemerkt – und ein zweiter Faden desselben
 * Teams bleibt davon unberührt.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { repo } from "@paibot/db";
import { describe, expect, it } from "vitest";
import { GRUND_GESTOPPT } from "./stoppen";
import { daten, welt } from "./testing";

interface Gestoppt {
  wurzelId: string;
  beendet: number;
  laufVorgemerkt?: string;
}

describe("Faden stoppen", () => {
  // Gegenprobe: in `stoppen.ts` `rootId: wurzel.rootId` weglassen → rot, der zweite Faden wäre
  // mitgestoppt; `repo.runs.requestCancel` weglassen → rot, der Lauf bliebe ohne Abbruch-Wunsch.
  it("stoppt den ganzen Baum dieses Fadens, der Stab kommt zurück, der Lauf ist vorgemerkt", async () => {
    const w = await welt();
    const zweiter = await w.neuerFaden("Nebenbei");
    const erste = daten(await w.senden("Fang bitte an"));
    daten(await w.senden("Du auch bitte", zweiter));
    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    if (wurzel === undefined) throw new Error("keine Wurzel");

    const r = await w.stoppen();
    expect(r.status).toBe(200);
    const d = r.body.daten as Gestoppt;
    expect(d.wurzelId).toBe(wurzel.rootId);
    expect(d.beendet).toBe(1);
    expect(d.laufVorgemerkt).toBe(erste.runId);

    const baum = await repo.auftraege.baum(w.db, wurzel.rootId);
    expect(baum.map((a) => a.status)).toEqual(["abgebrochen"]);
    expect(baum[0]?.endGrund).toBe(GRUND_GESTOPPT);
    expect(await repo.auftraege.offeneWurzel(w.db, w.faden)).toBeUndefined();
    const kopf = await repo.faeden.get(w.db, w.faden);
    expect(kopf).toMatchObject({ stand: "abgebrochen", stabBei: repo.faeden.STAB_PERSON });
    const lauf = await repo.runs.get(w.db, erste.runId as never);
    expect(lauf?.cancelRequestedAt).not.toBeNull();

    // Der zweite Faden läuft weiter: sein Auftrag ist offen, sein Stab liegt beim Bot.
    expect(await repo.auftraege.offeneWurzel(w.db, zweiter)).toMatchObject({ status: "arbeitet" });
    expect(await repo.faeden.get(w.db, zweiter)).toMatchObject({ stand: "laufend" });
  });

  // Gegenprobe: die Prüfung `wurzel === undefined` in `stoppen.ts` entfernen → rot, die Route
  // entschiede über einen Auftrag, den es nicht gibt.
  it("ohne offenen Baum: nicht_gefunden, nichts ändert sich", async () => {
    const w = await welt();
    const r = await w.stoppen();
    expect(r.status).toBe(404);
    expect(r.body.fehler?.code).toBe("nicht_gefunden");
    expect(await repo.faeden.get(w.db, w.faden)).toMatchObject({
      stand: "wartet_auf_dich",
      stabBei: repo.faeden.STAB_PERSON,
    });
  });

  // Nach dem Stoppen beginnt nichts von selbst: Du musst wieder schreiben, und dann ist es eine
  // neue Wurzel – der gestoppte Baum bleibt beendet.
  it("nach dem Stoppen beginnt deine nächste Nachricht eine neue Wurzel", async () => {
    const w = await welt();
    const erste = daten(await w.senden("Fang bitte an"));
    const alt = await repo.auftraege.offeneWurzel(w.db, w.faden);
    expect((await w.stoppen()).status).toBe(200);
    // Der vorgemerkte Lauf endet im Betrieb durch den Wächter; hier steht er für ihn ein. Starten
    // lässt er sich nicht mehr: Die Datenbank lässt keinen Lauf unter einem beendeten Auftrag zu.
    await repo.runs.finish(w.db, erste.runId as never, { status: "cancelled" });
    const d = daten(await w.senden("Neuer Anlauf"));
    expect(d.neueWurzel).toBe(true);
    const neu = await repo.auftraege.offeneWurzel(w.db, w.faden);
    expect(neu?.rootId).not.toBe(alt?.rootId);
  });
});
