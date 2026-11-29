/**
 * PaiBot – Tests zum Weg „du schreibst in einem Faden“: Wer antwortet (Leitung ohne `@`, die
 * Genannten mit `@`, niemand bei lauter ungültigen Namen), welcher Auftragsbaum gilt (neue Wurzel
 * oder Antwort auf eine offene Frage) und was dabei in der Datenbank entsteht.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { repo } from "@paibot/db";
import { describe, expect, it } from "vitest";
import { OHNE_ANTWORTER } from "./senden";
import { daten, welt } from "./testing";

describe("Nachricht im Faden", () => {
  // Gegenprobe: in `senden.ts` `vorschlag.antworter[0]?.id` durch die Leitung des Teams ersetzen →
  // grün; stattdessen `bestimmeAntworter` durch „immer der erste Bot des Teams“ ersetzen → rot,
  // weil dann auch bei `@Ben` die Leitung antwortete.
  it("ohne @ antwortet die Leitung; es entsteht eine Wurzel mit Lauf", async () => {
    const w = await welt();
    const d = daten(await w.senden("Fang bitte an"));
    expect(d.antworter).toEqual([w.lea]);
    expect(d.hinweis).toBeUndefined();
    expect(d.neueWurzel).toBe(true);
    expect(d.runId).toBeDefined();
    expect(w.einreihen.jobs.map((j) => j.runId)).toEqual([d.runId]);

    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    expect(wurzel).toMatchObject({ art: "wurzel", botId: w.lea, status: "arbeitet" });
    expect(wurzel?.id).toBe(wurzel?.rootId);
    expect(wurzel?.geber).toBe(repo.auftraege.GEBER_PERSON);
    const kopf = await repo.faeden.get(w.db, w.faden);
    expect(kopf).toMatchObject({ stand: "laufend", stabBei: `bot:${w.lea}` });
  });

  // Gegenprobe: in `senden.ts` nur `vorschlag.antworter[0]` zurückgeben und die Liste weglassen →
  // rot, die Reihe der Genannten ginge verloren.
  it("mit @Ben @Cora sind beide dran, in dieser Reihenfolge; der erste läuft", async () => {
    const w = await welt();
    const d = daten(await w.senden("@Ben @Cora bitte je einen Entwurf"));
    expect(d.antworter).toEqual([w.ben, w.cora]);
    expect(d.hinweis).toBeUndefined();
    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    expect(wurzel?.botId).toBe(w.ben);
  });

  // Gegenprobe: `hinweisText` immer `undefined` liefern lassen → rot (kein fester Hinweis); und
  // `empfaenger` auf die Leitung zurückfallen lassen → rot, weil dann doch ein Lauf entstünde.
  it("nur ungültige Erwähnungen: niemand antwortet, fester Hinweis, keine Änderung am Baum", async () => {
    const w = await welt();
    const d = daten(await w.senden("@Zoe bitte übernehmen"));
    expect(d.antworter).toEqual([]);
    expect(d.hinweis).toBe(OHNE_ANTWORTER.unbekannt);
    expect(d.runId).toBeUndefined();
    expect(w.einreihen.jobs).toEqual([]);
    expect(await repo.auftraege.offeneWurzel(w.db, w.faden)).toBeUndefined();
    // Die Nachricht steht trotzdem im Faden – sie ist nicht verloren.
    expect((await repo.messages.listForConversation(w.db, w.faden)).length).toBe(1);
    const kopf = await repo.faeden.get(w.db, w.faden);
    expect(kopf).toMatchObject({ stand: "wartet_auf_dich", stabBei: repo.faeden.STAB_PERSON });
  });

  it("ein Bot außerhalb des Teams: niemand antwortet, eigener Hinweis", async () => {
    const w = await welt();
    const d = daten(await w.senden("@Fred magst du?"));
    expect(d.antworter).toEqual([]);
    expect(d.hinweis).toBe(OHNE_ANTWORTER.nicht_im_team);
  });

  // Gegenprobe: in `senden.ts` den Zweig `bewertung.alterBaum === "endet_abgebrochen"` entfernen →
  // rot, der alte Baum bliebe offen und zwei Wurzeln ständen zugleich offen.
  it("deine Nachricht übernimmt: alter Baum endet abgebrochen, neue Wurzel beginnt", async () => {
    const w = await welt();
    const erste = daten(await w.senden("Fang bitte an"));
    const alt = await repo.auftraege.offeneWurzel(w.db, w.faden);
    if (alt === undefined || erste.runId === undefined) throw new Error("keine Wurzel");
    // Der Lauf der Leitung endet, ohne eine Zeile zu hinterlassen – du schreibst danach weiter.
    await repo.runs.markRunning(w.db, erste.runId as never);
    await repo.runs.finish(w.db, erste.runId as never, { status: "succeeded" });

    const zweite = daten(await w.senden("Halt, anders herum"));
    expect(zweite.neueWurzel).toBe(true);
    const neu = await repo.auftraege.offeneWurzel(w.db, w.faden);
    expect(neu?.rootId).not.toBe(alt.rootId);
    const alterBaum = await repo.auftraege.baum(w.db, alt.rootId);
    expect(alterBaum.map((a) => a.status)).toEqual(["abgebrochen"]);
    expect(alterBaum[0]?.endGrund).toBe("besitzer_uebernimmt");
  });

  // Gegenprobe: in `senden.ts` `frage` fest auf `undefined` setzen → rot, deine Antwort begänne
  // eine neue Wurzel und der fragende Bot bliebe stehen.
  it("Antwort auf eine offene Frage: derselbe Baum läuft weiter, der fragende Bot ist dran", async () => {
    const w = await welt();
    const erste = daten(await w.senden("Fang bitte an"));
    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    if (wurzel === undefined || erste.runId === undefined) throw new Error("keine Wurzel");
    // Die Leitung stellt eine Frage an dich: Antwort im Faden, Auftrag wartet auf dich.
    await repo.runs.markRunning(w.db, erste.runId as never);
    const frage = await repo.messages.insert(w.db, {
      conversationId: w.faden,
      role: "assistant",
      content: "Frage an dich: welcher Ton?",
      runId: erste.runId as never,
      botId: w.lea,
      auftragId: wurzel.id,
    });
    await repo.runs.finish(w.db, erste.runId as never, { status: "succeeded" });
    await repo.auftraege.statusSetzen(w.db, wurzel.id, {
      von: "arbeitet",
      nach: "wartet_auf_dich",
    });

    const zweite = daten(await w.senden("Freundlich, bitte"));
    expect(zweite.neueWurzel).toBe(false);
    expect(zweite.antworter).toEqual([w.lea]);
    expect(zweite.hinweis).toBeUndefined();
    const danach = await repo.auftraege.offeneWurzel(w.db, w.faden);
    expect(danach?.rootId).toBe(wurzel.rootId);
    expect(danach?.status).toBe("arbeitet");
    const zeilen = await repo.messages.listRaum(w.db, w.faden);
    const deine = zeilen.at(-1);
    expect(deine?.frageBezug).toBe(frage.id);
  });

  // Gegenprobe: `botAngehalten(lage, gefragter.botId)` durch `false` ersetzen → rot, der
  // angehaltene Bot liefe weiter, nur weil er vor der Pause einmal gefragt hat.
  it("der fragende Bot wurde inzwischen angehalten: auch deine Antwort startet ihn nicht", async () => {
    const w = await welt();
    const erste = daten(await w.senden("Fang bitte an"));
    const wurzel = await repo.auftraege.offeneWurzel(w.db, w.faden);
    if (wurzel === undefined || erste.runId === undefined) throw new Error("keine Wurzel");
    await repo.runs.markRunning(w.db, erste.runId as never);
    await repo.messages.insert(w.db, {
      conversationId: w.faden,
      role: "assistant",
      content: "Frage an dich: welcher Ton?",
      runId: erste.runId as never,
      botId: w.lea,
      auftragId: wurzel.id,
    });
    await repo.runs.finish(w.db, erste.runId as never, { status: "succeeded" });
    await repo.auftraege.statusSetzen(w.db, wurzel.id, {
      von: "arbeitet",
      nach: "wartet_auf_dich",
    });

    await repo.bots.setPaused(w.db, w.lea, true);
    const r = await w.senden("Freundlich, bitte");
    expect(r.status).toBe(409);
    expect(r.body.fehler?.code).toBe("bot_pausiert");
    // Nur die Frage des Bots steht im Faden, deine Antwort nicht.
    expect((await repo.messages.listForConversation(w.db, w.faden)).length).toBe(2);
  });

  // Gegenprobe: `runActive: aktiv !== undefined` durch `false` ersetzen → rot, die zweite Nachricht
  // ginge durch und zwei Läufe stünden im selben Baum.
  it("während ein Lauf arbeitet, lehnt das Tor die nächste Nachricht ab", async () => {
    const w = await welt();
    daten(await w.senden("Fang bitte an"));
    const r = await w.senden("Und noch etwas");
    expect(r.status).toBe(409);
    expect(r.body.fehler?.code).toBe("lauf_aktiv");
    expect((await repo.messages.listForConversation(w.db, w.faden)).length).toBe(1);
  });

  // Gegenprobe: `botPaused: … antworterPausiert(vorschlag)` durch `false` ersetzen → rot, der Lauf
  // entstünde trotz angehaltener Leitung.
  it("die Leitung ist angehalten: das Tor lehnt ab, nichts entsteht", async () => {
    const w = await welt();
    await repo.bots.setPaused(w.db, w.lea, true);
    const r = await w.senden("Fang bitte an");
    expect(r.status).toBe(409);
    expect(r.body.fehler?.code).toBe("bot_pausiert");
    expect(await repo.messages.listForConversation(w.db, w.faden)).toEqual([]);
    expect(w.einreihen.jobs).toEqual([]);
  });
});
