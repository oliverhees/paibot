/**
 * PaiBot – Tests zu „Abnehmen“ und „Zurückgeben“: Du nimmst einen wartenden Baum ab, gibst ein
 * Ergebnis zurück – auch ein schon abgenommenes –, und beides hat eine Entscheidung mit Beleg.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { repo } from "@paibot/db";
import type { RunId } from "@paibot/shared/ids";
import { describe, expect, it } from "vitest";
import { belegeListePfad } from "../belege/pfade";
import { belegRouten } from "../belege/testing";
import { anfrage } from "../zugang/testing";
import { GRUND_ABGENOMMEN } from "./abnahme";
import { daten, type Welt, welt } from "./testing";

/** Ein Baum, dessen Lauf beendet ist und der auf deine Abnahme wartet (wie nach G-43). */
async function wartetAufAbnahme(w: Welt) {
  const erste = daten(await w.senden("Fang bitte an"));
  await repo.runs.finish(w.db, erste.runId as RunId, { status: "failed" });
  const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
  if (wurzel === undefined) throw new Error("keine Wurzel");
  await repo.auftraege.statusSetzen(w.db, wurzel.id, { von: "arbeitet", nach: "wartet_auf_dich" });
  await repo.faeden.standSetzen(w.db, w.faden, {
    stand: "wartet_auf_abnahme",
    stabBei: repo.faeden.STAB_PERSON,
  });
  return wurzel;
}

async function belegeZu(w: Welt, action: "auftrag.abnehmen" | "auftrag.zurueckgeben") {
  const seite = await repo.belege.listPage(w.db, { action, conversationId: w.faden });
  return seite.items;
}

describe("Abnehmen", () => {
  // Gegenprobe: in `abnahme.ts` den Wechsel der Wurzel nach `fertig` weglassen → rot, der Faden
  // stünde „fertig“, sein Baum aber nicht.
  it("schließt den wartenden Baum als fertig, mit Entscheidung und Beleg", async () => {
    const w = await welt();
    const wurzel = await wartetAufAbnahme(w);
    const r = await w.abnehmen();
    expect(r.status).toBe(200);
    expect(await repo.auftraege.get(w.db, wurzel.id)).toMatchObject({
      status: "fertig",
      endGrund: GRUND_ABGENOMMEN,
    });
    expect(await repo.faeden.get(w.db, w.faden)).toMatchObject({
      stand: "fertig",
      stabBei: repo.faeden.STAB_PERSON,
    });
    const belege = await belegeZu(w, "auftrag.abnehmen");
    expect(belege.some((b) => b.body.type === "decision")).toBe(true);
  });

  // Gegenprobe: die Prüfung auf einen aktiven Lauf entfernen → rot, du nähmst ein Ergebnis ab,
  // das noch entsteht.
  it("solange ein Bot arbeitet: lauf_aktiv, nichts ändert sich", async () => {
    const w = await welt();
    daten(await w.senden("Fang bitte an"));
    const r = await w.abnehmen();
    expect(r.status).toBe(409);
    expect(r.body.fehler?.code).toBe("lauf_aktiv");
    expect(await repo.auftraege.offeneWurzel(w.db, w.faden)).toMatchObject({ status: "arbeitet" });
  });

  it("ohne offenen Baum: nicht_gefunden", async () => {
    const w = await welt();
    const r = await w.abnehmen();
    expect(r.status).toBe(404);
  });
});

describe("Zurückgeben", () => {
  // Gegenprobe: in `abnahme.ts` `zurueckgebbar` nur `wartet_auf_dich` erlauben → rot, eine
  // erteilte Abnahme ließe sich nicht mehr überstimmen.
  it("öffnet eine fertige Wurzel mit deinem Grund: neuer Lauf des Bots der Wurzel, Beleg", async () => {
    const w = await welt();
    const wurzel = await wartetAufAbnahme(w);
    expect((await w.abnehmen()).status).toBe(200);
    const vorher = w.einreihen.jobs.length;

    const r = await w.zurueckgeben("Der Schluss fehlt noch.");
    expect(r.status).toBe(202);
    const d = r.body.daten as { runId: string; messageId: string; warFertig: boolean };
    expect(d.warFertig).toBe(true);
    expect(await repo.auftraege.get(w.db, wurzel.id)).toMatchObject({ status: "arbeitet" });
    expect(await repo.faeden.get(w.db, w.faden)).toMatchObject({ stand: "laufend" });
    expect(await repo.runs.get(w.db, d.runId as RunId)).toMatchObject({ botId: w.lea });
    expect(await repo.runs.auftragStand(w.db, d.runId as RunId)).toMatchObject({
      auftragId: wurzel.id,
    });
    expect(w.einreihen.jobs.length).toBe(vorher + 1);
    const nachrichten = await repo.messages.listForConversation(w.db, w.faden);
    expect(nachrichten.some((m) => m.content === "Der Schluss fehlt noch.")).toBe(true);
    const belege = await belegeZu(w, "auftrag.zurueckgeben");
    expect(belege.some((b) => b.body.type === "decision")).toBe(true);
  });

  it("gibt einen auf deine Abnahme wartenden Baum zurück", async () => {
    const w = await welt();
    const wurzel = await wartetAufAbnahme(w);
    const r = await w.zurueckgeben("Bitte kürzer.");
    expect(r.status).toBe(202);
    expect((r.body.daten as { warFertig: boolean }).warFertig).toBe(false);
    expect(await repo.auftraege.get(w.db, wurzel.id)).toMatchObject({ status: "arbeitet" });
  });

  it("solange ein Bot arbeitet: lauf_aktiv", async () => {
    const w = await welt();
    daten(await w.senden("Fang bitte an"));
    const r = await w.zurueckgeben("Halt");
    expect(r.status).toBe(409);
    expect(r.body.fehler?.code).toBe("lauf_aktiv");
  });

  it("ein gestoppter Baum hat kein Ergebnis: nicht_gefunden", async () => {
    const w = await welt();
    const erste = daten(await w.senden("Fang bitte an"));
    expect((await w.stoppen()).status).toBe(200);
    await repo.runs.finish(w.db, erste.runId as RunId, { status: "cancelled" });
    const r = await w.zurueckgeben("Doch weiter");
    expect(r.status).toBe(404);
  });

  it("ohne Grund: eingabe_ungueltig", async () => {
    const w = await welt();
    await wartetAufAbnahme(w);
    const r = await w.zurueckgeben("   ");
    expect(r.status).toBe(400);
  });
});

describe("Belege dieses Auftrags", () => {
  // Gegenprobe: in `kopf.ts` `wurzelId` weglassen → rot, die Leiste der Abnahme hätte keinen Verweis.
  it("der Kopf nennt die Wurzel; die Liste je Wurzel enthält das Abnehmen, aber keine Nachricht", async () => {
    const w = await welt();
    const wurzel = await wartetAufAbnahme(w);
    expect((await w.abnehmen()).status).toBe(200);
    const kopf = await w.kopf();
    expect((kopf.body.daten as { faden: { wurzelId?: string } }).faden.wurzelId).toBe(wurzel.id);

    const r = await anfrage(
      w.u,
      belegRouten(w.u).belege,
      "GET",
      belegeListePfad({ wurzelId: wurzel.id, limit: 200 }),
      { dose: w.dose },
    );
    expect(r.status).toBe(200);
    const typen = (r.body.daten as { items: { body: { action?: { type?: string } } }[] }).items.map(
      (b) => b.body.action?.type,
    );
    expect(typen).toContain("auftrag.abnehmen");
    expect(typen).not.toContain("nachricht.senden");
  });
});
