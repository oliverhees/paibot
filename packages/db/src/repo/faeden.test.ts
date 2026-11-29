/**
 * PaiBot – Tests: Zugriff auf Fäden (Kopf anlegen, Stand und Staffelstab, „belastet“), die
 * Erweiterungen für den Faden-Lauf (offene Wurzel, offene Aufträge abbrechen, Token eines Baums,
 * Folge-Auftrag in einer bedingten Anweisung) sowie Raum-Verlauf, offene Frage und Abschluss-Grund.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { type BotId, type ConversationId, newId, type TeamId } from "@paibot/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { BelegKette } from "../apps-testhilfe";
import type { Database } from "../client";
import type { AuftragId } from "../schema";
import { createTestDb } from "../testing";
import {
  anlegen as auftragAnlegen,
  get as auftragGet,
  baumTokens,
  folgeAnlegenBedingt,
  offeneAbbrechen,
  offeneWurzel,
  statusSetzen,
} from "./auftraege";
import { anlegen, belasten, get, listeJeTeam, punkte, standSetzen, unterbrochene } from "./faeden";
import { bots, messages, runs, settings, teams } from "./index";
import { listRaum, offeneFrage } from "./nachrichten";
import { mitCode } from "./testhilfe";

describe("faeden", () => {
  let db: Database;
  let kette: BelegKette;
  let team: TeamId;
  let leitung: BotId;
  let mitglied: BotId;

  beforeEach(async () => {
    ({ db } = await createTestDb());
    kette = new BelegKette(db);
    await settings.ensure(db);
    team = (await teams.create(db, { name: "Entwurf" })).id;
    leitung = (
      await bots.create(db, { name: "Pai", avatarShape: "blatt", color: "blau", teamId: team })
    ).id;
    mitglied = (
      await bots.create(db, { name: "Ideen", avatarShape: "blatt", color: "pink", teamId: team })
    ).id;
    await teams.update(db, team, { leadBotId: leitung });
  });

  const fadenErlaubt = () =>
    kette.entscheidung({
      type: "faden.anlegen",
      target: { teamId: team },
      facts: { credential: "sitzung" },
    });

  const nachrichtErlaubt = (conversationId: ConversationId) =>
    kette.entscheidung({
      type: "nachricht.senden",
      target: { conversationId, messageId: newId("message") },
      facts: { credential: "sitzung" },
    });

  const uebergabeErlaubt = (von: BotId, an: BotId, conversationId: ConversationId) =>
    kette.entscheidung({
      type: "auftrag.uebergeben",
      actor: `bot:${von}`,
      target: { conversationId, toBotId: an },
      facts: {},
    });

  async function faden(fertigWenn?: readonly string[]) {
    return anlegen(db, {
      teamId: team,
      title: "Website",
      ziel: "Eine Seite entwerfen.",
      fertigWenn,
      abnahme: "leitung",
      herkunft: "besitzer",
      actionId: await fadenErlaubt(),
    });
  }

  /** Wurzel eines Fadens samt laufendem Auftrag, wie ihn das Senden anlegt. */
  async function wurzel(conversationId: ConversationId) {
    return auftragAnlegen(db, {
      art: "wurzel",
      conversationId,
      botId: leitung,
      geber: "besitzer",
      zettel: "Mach einen Entwurf.",
      actionId: await nachrichtErlaubt(conversationId),
    });
  }

  /** Ein laufender Lauf an diesem Auftrag (der Stand `arbeitet` verlangt ihn). */
  async function laufZu(
    conversationId: ConversationId,
    auftrag: { id: AuftragId; rootId: AuftragId },
  ) {
    const ausloeser = await messages.insert(db, { conversationId, role: "user", content: "Los" });
    const neu = await runs.create(db, {
      conversationId,
      triggerMessageId: ausloeser.id,
      botId: leitung,
      auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: false },
    });
    return runs.markRunning(db, neu.id);
  }

  it("legt Unterhaltung, Kopf und die Punkte „fertig, wenn“ in einer Transaktion an", async () => {
    const kopf = await faden(["Eine Seite", "Ein Bild"]);
    expect(kopf).toMatchObject({
      teamId: team,
      title: "Website",
      goal: "Eine Seite entwerfen.",
      acceptance: "leitung",
      origin: "besitzer",
      // Ein frischer Faden wartet auf dich; der Stab liegt bei dir, nicht bei einem Bot.
      stand: "wartet_auf_dich",
      stabBei: "besitzer",
      belastet: false,
    });
    expect(await punkte(db, kopf.conversationId)).toEqual(["Eine Seite", "Ein Bild"]);
    expect(await get(db, kopf.conversationId)).toMatchObject({
      fertigWenn: ["Eine Seite", "Ein Bild"],
    });
    expect((await listeJeTeam(db, team)).map((f) => f.conversationId)).toEqual([
      kopf.conversationId,
    ]);
  });

  it("scheitert ein Teil, entsteht nichts: ein zu langer Punkt nimmt auch die Unterhaltung zurück", async () => {
    const id = newId("conversation");
    await expect(
      anlegen(db, {
        id,
        teamId: team,
        title: "Website",
        ziel: "Eine Seite entwerfen.",
        fertigWenn: ["x".repeat(201)],
        abnahme: "leitung",
        herkunft: "besitzer",
        actionId: await fadenErlaubt(),
      }),
    ).rejects.toBeInstanceOf(Error);
    expect(await get(db, id)).toBeUndefined();
    expect(await listeJeTeam(db, team)).toEqual([]);
  });

  it("setzt Stand und Staffelstab; „belastet“ wird nur gesetzt, nie zurückgenommen", async () => {
    const kopf = await faden();
    expect(
      await standSetzen(db, kopf.conversationId, { stand: "wartet_auf_dich", stabBei: "besitzer" }),
    ).toMatchObject({ stand: "wartet_auf_dich", stabBei: "besitzer" });
    expect(await standSetzen(db, kopf.conversationId, { stabBei: null })).toMatchObject({
      stand: "wartet_auf_dich",
      stabBei: null,
    });
    await belasten(db, kopf.conversationId);
    await belasten(db, kopf.conversationId);
    expect(await get(db, kopf.conversationId)).toMatchObject({ belastet: true });
    expect(await standSetzen(db, newId("conversation"), { stand: "fertig" })).toBeUndefined();
  });

  it("findet die jüngste offene Wurzel und keine mehr, sobald ihr Baum endet", async () => {
    const kopf = await faden();
    const w = await wurzel(kopf.conversationId);
    expect((await offeneWurzel(db, kopf.conversationId))?.id).toBe(w.id);
    await statusSetzen(db, w.id, {
      von: "gefragt",
      nach: "abgebrochen",
      grund: "besitzer_uebernimmt",
    });
    expect(await offeneWurzel(db, kopf.conversationId)).toBeUndefined();
  });

  it("bricht die offenen Aufträge eines Baums ab und lässt andere Fäden laufen", async () => {
    const einer = await faden();
    const anderer = await faden();
    const w1 = await wurzel(einer.conversationId);
    const kind = await auftragAnlegen(db, {
      art: "uebergabe",
      parentAuftragId: w1.id,
      conversationId: einer.conversationId,
      botId: mitglied,
      geber: `bot:${leitung}`,
      actionId: await uebergabeErlaubt(leitung, mitglied, einer.conversationId),
    });
    const w2 = await wurzel(anderer.conversationId);
    const beendet = await offeneAbbrechen(db, { grund: "besitzer_uebernimmt", rootId: w1.id });
    expect([...beendet].sort()).toEqual([w1.id, kind.id].sort());
    expect(await auftragGet(db, w2.id)).toMatchObject({ status: "gefragt" });
    // Zweiter Aufruf: nichts mehr offen, kein Fehler.
    expect(await offeneAbbrechen(db, { grund: "besitzer_uebernimmt", rootId: w1.id })).toEqual([]);
    // Ohne Bereich: alle offenen Aufträge der Installation (zweite Transaktion des Not-Aus).
    expect(await offeneAbbrechen(db, { grund: "notaus" })).toEqual([w2.id]);
    expect(await auftragGet(db, w2.id)).toMatchObject({
      status: "abgebrochen",
      endGrund: "notaus",
    });
  });

  it("zählt die Token aller Läufe eines Baums aus den Nachrichten", async () => {
    const kopf = await faden();
    const w = await wurzel(kopf.conversationId);
    const frage = await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "user",
      content: "Los",
    });
    const lauf = await runs.create(db, {
      conversationId: kopf.conversationId,
      triggerMessageId: frage.id,
      botId: leitung,
      auftrag: { id: w.id, rootId: w.rootId, untrustedInput: false },
    });
    expect(await baumTokens(db, w.id)).toBe(0);
    await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "assistant",
      content: "Fertig",
      botId: leitung,
      auftragId: w.id,
      runId: lauf.id,
      tokensIn: 120,
      tokensOut: 30,
    });
    expect(await baumTokens(db, w.id)).toBe(150);
  });

  describe("Folge-Auftrag in einer bedingten Anweisung", () => {
    async function aufbau() {
      const kopf = await faden();
      const w = await wurzel(kopf.conversationId);
      const actionId = await uebergabeErlaubt(leitung, mitglied, kopf.conversationId);
      const kind = await auftragAnlegen(db, {
        art: "uebergabe",
        parentAuftragId: w.id,
        conversationId: kopf.conversationId,
        botId: mitglied,
        geber: `bot:${leitung}`,
        actionId,
      });
      await statusSetzen(db, kind.id, {
        von: "gefragt",
        nach: "abgebrochen",
        grund: "besitzer_uebernimmt",
      });
      return { kopf, w, actionId };
    }

    const rueckkehr = (
      kopf: { conversationId: ConversationId },
      w: { id: string },
      actionId: Awaited<ReturnType<typeof uebergabeErlaubt>>,
    ) =>
      folgeAnlegenBedingt(db, {
        art: "rueckkehr",
        parentAuftragId: w.id as never,
        conversationId: kopf.conversationId,
        botId: leitung,
        actionId,
      });

    it("legt die Rückkehr an, wenn alle vier Bedingungen gelten", async () => {
      const { kopf, w, actionId } = await aufbau();
      const folge = await rueckkehr(kopf, w, actionId);
      expect(folge).toMatchObject({
        art: "rueckkehr",
        botId: leitung,
        rootId: w.id,
        status: "gefragt",
      });
    });

    it("kein Folge-Auftrag bei eingeschaltetem Not-Aus", async () => {
      const { kopf, w, actionId } = await aufbau();
      await settings.update(db, { killSwitch: true });
      expect(await rueckkehr(kopf, w, actionId)).toBeUndefined();
    });

    it("kein Folge-Auftrag nach einer neuen Epoche", async () => {
      const { kopf, w, actionId } = await aufbau();
      await settings.update(db, { killSwitch: true });
      await settings.update(db, { killSwitch: false });
      expect((await settings.get(db))?.killSwitch).toBe(false);
      expect(await rueckkehr(kopf, w, actionId)).toBeUndefined();
    });

    it("kein Folge-Auftrag, wenn die Wurzel beendet ist", async () => {
      const { kopf, w, actionId } = await aufbau();
      await statusSetzen(db, w.id, {
        von: "gefragt",
        nach: "abgebrochen",
        grund: "besitzer_uebernimmt",
      });
      expect(await rueckkehr(kopf, w, actionId)).toBeUndefined();
    });

    it("kein Folge-Auftrag, wenn der Empfänger pausiert ist", async () => {
      const { kopf, w, actionId } = await aufbau();
      await bots.setPaused(db, leitung, true);
      expect(await rueckkehr(kopf, w, actionId)).toBeUndefined();
    });

    it("dieselbe Entscheidung zweimal: Eingabe ungültig (ein Neustart legt nichts doppelt an)", async () => {
      const { kopf, w, actionId } = await aufbau();
      await rueckkehr(kopf, w, actionId);
      await expect(rueckkehr(kopf, w, actionId)).rejects.toEqual(mitCode("eingabe_ungueltig"));
    });
  });

  it("der Raum-Verlauf nennt zu jeder Zeile den Autor und lässt Zwischenschritte weg", async () => {
    const kopf = await faden();
    const w = await wurzel(kopf.conversationId);
    const frage = await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "user",
      content: "Wer macht die Seite?",
    });
    const lauf = await runs.create(db, {
      conversationId: kopf.conversationId,
      triggerMessageId: frage.id,
      botId: leitung,
      auftrag: { id: w.id, rootId: w.rootId, untrustedInput: false },
    });
    await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "assistant",
      content: "Zwischenschritt",
      botId: leitung,
      runId: lauf.id,
      step: 1,
    });
    await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "assistant",
      content: "Ich übernehme.",
      botId: leitung,
      auftragId: w.id,
      runId: lauf.id,
    });
    await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "assistant",
      content: "Aus einer fremden Seite.",
      botId: mitglied,
      untrusted: true,
    });
    const zeilen = await listRaum(db, kopf.conversationId);
    expect(zeilen.map((z) => [z.content, z.botId, z.untrusted])).toEqual([
      ["Wer macht die Seite?", null, false],
      ["Ich übernehme.", leitung, false],
      ["Aus einer fremden Seite.", mitglied, true],
    ]);
    // `limit` zählt von hinten und behält die Reihenfolge.
    expect((await listRaum(db, kopf.conversationId, { limit: 2 })).map((z) => z.botId)).toEqual([
      leitung,
      mitglied,
    ]);
  });

  it("findet die offene Frage eines Bots, bis eine Nachricht auf sie Bezug nimmt", async () => {
    const kopf = await faden();
    const w = await wurzel(kopf.conversationId);
    const frage = await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "assistant",
      content: "Welche Farbe?",
      botId: leitung,
      auftragId: w.id,
    });
    expect(await offeneFrage(db, kopf.conversationId)).toBeUndefined();
    const lauf = await laufZu(kopf.conversationId, w);
    await statusSetzen(db, w.id, { von: "gefragt", nach: "arbeitet" });
    await statusSetzen(db, w.id, { von: "arbeitet", nach: "wartet_auf_dich" });
    expect(await offeneFrage(db, kopf.conversationId)).toEqual({
      messageId: frage.id,
      auftragId: w.id,
    });
    // Ein Zwischentext ist nie die offene Frage: Er hat keinen Abschluss, auf den du antworten
    // könntest, und würde die wirkliche Frage sonst verdecken.
    await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "assistant",
      content: "Ich sehe nach …",
      botId: leitung,
      auftragId: w.id,
      runId: lauf.id,
      step: 1,
    });
    expect(await offeneFrage(db, kopf.conversationId)).toEqual({
      messageId: frage.id,
      auftragId: w.id,
    });
    await messages.insert(db, {
      conversationId: kopf.conversationId,
      role: "user",
      content: "Blau",
      frageBezug: frage.id,
    });
    expect(await offeneFrage(db, kopf.conversationId)).toBeUndefined();
  });

  describe("unterbrochene Fäden (Absturz zwischen Lauf-Ende und Folge-Lauf)", () => {
    /** Ein Faden mit laufender Wurzel, dessen Lauf vor `sekunden` Sekunden endete. */
    async function abgestuerzt(sekunden: number) {
      const kopf = await faden();
      await standSetzen(db, kopf.conversationId, { stand: "laufend", stabBei: `bot:${leitung}` });
      const w = await wurzel(kopf.conversationId);
      const lauf = await laufZu(kopf.conversationId, w);
      await statusSetzen(db, w.id, { von: "gefragt", nach: "arbeitet" });
      await runs.finish(db, lauf.id, {
        status: "succeeded",
        finishReason: "stop",
        now: new Date(JETZT.getTime() - sekunden * 1000),
      });
      return { kopf, wurzel: w, lauf };
    }

    const JETZT = new Date("2026-11-29T12:00:00.000Z");
    const vorEinerMinute = () => ({ vor: new Date(JETZT.getTime() - 60_000) });

    it("findet den Faden, dessen Lauf seit über einer Minute beendet ist", async () => {
      const { kopf, wurzel: w, lauf } = await abgestuerzt(90);
      expect(await unterbrochene(db, vorEinerMinute())).toEqual([
        {
          conversationId: kopf.conversationId,
          rootId: w.id,
          runId: lauf.id,
          finishedAt: expect.any(Date),
        },
      ]);
      // Mit `conversationId` nur dieser eine Faden – die Anzeige im Kopf fragt so.
      expect(
        await unterbrochene(db, { ...vorEinerMinute(), conversationId: kopf.conversationId }),
      ).toHaveLength(1);
      expect(
        await unterbrochene(db, { ...vorEinerMinute(), conversationId: newId("conversation") }),
      ).toEqual([]);
    });

    it("lässt einen gerade beendeten Lauf in Ruhe: die Übergabe läuft noch", async () => {
      await abgestuerzt(5);
      expect(await unterbrochene(db, vorEinerMinute())).toEqual([]);
    });

    it("ein Faden, der den Stab sichtbar zurückgegeben hat, gilt nie als unterbrochen", async () => {
      const { kopf } = await abgestuerzt(90);
      await standSetzen(db, kopf.conversationId, {
        stand: "wartet_auf_dich",
        stabBei: "besitzer",
      });
      expect(await unterbrochene(db, vorEinerMinute())).toEqual([]);
    });

    it("ein geschlossener Baum gilt nie als unterbrochen", async () => {
      const { wurzel: w } = await abgestuerzt(90);
      await statusSetzen(db, w.id, { von: "arbeitet", nach: "abgebrochen", grund: "stopp" });
      expect(await unterbrochene(db, vorEinerMinute())).toEqual([]);
    });

    it("läuft im Baum noch ein Lauf, ist nichts nachzuholen", async () => {
      const { kopf, wurzel: w } = await abgestuerzt(90);
      await laufZu(kopf.conversationId, w);
      expect(await unterbrochene(db, vorEinerMinute())).toEqual([]);
    });

    it("nennt je Baum den zuletzt beendeten Lauf, nicht den ersten", async () => {
      const { kopf, wurzel: w } = await abgestuerzt(90);
      const zweiter = await laufZu(kopf.conversationId, w);
      await runs.finish(db, zweiter.id, {
        status: "succeeded",
        finishReason: "stop",
        now: new Date(JETZT.getTime() - 70_000),
      });
      expect(await unterbrochene(db, vorEinerMinute())).toMatchObject([{ runId: zweiter.id }]);
    });
  });

  it("speichert den Abschluss-Grund des Motors am Lauf", async () => {
    const kopf = await faden();
    const w = await wurzel(kopf.conversationId);
    const lauf = await laufZu(kopf.conversationId, w);
    expect(await runs.auftragStand(db, lauf.id)).toMatchObject({
      auftragId: w.id,
      auftragRootId: w.rootId,
      untrustedInput: false,
      finishReason: null,
    });
    expect(
      await runs.finish(db, lauf.id, { status: "succeeded", finishReason: "stop" }),
    ).toMatchObject({
      status: "succeeded",
    });
    expect(await runs.auftragStand(db, lauf.id)).toMatchObject({
      status: "succeeded",
      finishReason: "stop",
    });
    expect(await runs.auftragStand(db, newId("run"))).toBeUndefined();
  });

  it("listet die Bots eines Teams, ältester zuerst", async () => {
    expect((await bots.listJeTeam(db, team)).map((b) => b.id)).toEqual([leitung, mitglied]);
    const ohneTeam = await bots.create(db, {
      name: "Allein",
      avatarShape: "blatt",
      color: "gruen",
    });
    expect((await bots.listJeTeam(db, team)).map((b) => b.id)).not.toContain(ohneTeam.id);
  });
});
