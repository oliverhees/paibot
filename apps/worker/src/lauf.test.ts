/**
 * PaiBot – Tests der Auftrags-Bearbeitung gegen eine Datenbank im Speicher: Fehler der
 * Lauf-Steuerung führen zu „fehlgeschlagen“ mit Ereignis, die Bearbeitung läuft weiter.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-20
 */

import type { executeRun, RunDeps } from "@paibot/agents";
import { type Database, repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import type { RunJob } from "@paibot/jobs";
import { newId } from "@paibot/shared/ids";
import { errorText } from "@paibot/shared/texte";
import { beforeEach, describe, expect, it } from "vitest";
import { createRunHandler } from "./lauf";
import type { WorkerLog } from "./protokoll";

const GEHEIMER_TEXT = "Mein Kontostand ist streng vertraulich";

let db: Database;
let botCount = 0;
let lines: string[];
let log: WorkerLog;

beforeEach(async () => {
  db = (await createTestDb()).db;
  lines = [];
  log = {
    info: (m) => lines.push(`info ${m}`),
    warn: (m) => lines.push(`warn ${m}`),
    error: (m) => lines.push(`error ${m}`),
  };
});

async function queuedRun(): Promise<RunJob> {
  const bot = await repo.bots.create(db, {
    name: `Pai ${++botCount}`,
    avatarShape: "blatt",
    color: "blau",
  });
  const conversation = await repo.conversations.create(db, { botId: bot.id, title: "U" });
  const message = await repo.messages.insert(db, {
    conversationId: conversation.id,
    role: "user",
    content: GEHEIMER_TEXT,
  });
  const run = await repo.runs.create(db, {
    conversationId: conversation.id,
    triggerMessageId: message.id,
    botId: bot.id,
  });
  return { runId: run.id, conversationId: conversation.id };
}

const fakeRunDeps = async () => ({}) as RunDeps;
/** Eine Lauf-Steuerung, die wirft (wie bei einem Fehler der Datenbank). */
const broken: typeof executeRun = async () => {
  throw new Error("connection terminated");
};
const signal = () => new AbortController().signal;

describe("Auftrag bearbeiten", () => {
  it("Lauf-Steuerung wirft: Lauf fehlgeschlagen mit Ereignis, nichts geworfen", async () => {
    const runs = createRunHandler({
      db,
      executeRun: broken,
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const job = await queuedRun();
    await expect(runs.handler(job, signal())).resolves.toBeUndefined();

    const run = await repo.runs.get(db, job.runId);
    expect(run?.status).toBe("failed");
    expect(run?.errorCode).toBe("intern");
    const events = await repo.events.listSince(db, job.conversationId);
    expect(events.map((e) => e.type)).toEqual(["run.failed"]);
    expect(events[0]?.data).toEqual({
      runId: job.runId,
      code: "intern",
      text: errorText("intern"),
    });
    expect(lines).toEqual([
      `info Lauf ${job.runId} angenommen.`,
      `error Lauf ${job.runId} gescheitert: Error: connection terminated`,
      `info Lauf ${job.runId} als fehlgeschlagen markiert (intern).`,
    ]);
    expect(runs.active()).toEqual([]);
  });

  it("die Bearbeitung läuft nach einem Fehler weiter (nächster Auftrag, gleiche und andere Unterhaltung)", async () => {
    const runs = createRunHandler({
      db,
      executeRun: broken,
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const first = await queuedRun();
    await runs.handler(first, signal());
    const second = await queuedRun();
    await runs.handler(second, signal());
    const message = await repo.messages.insert(db, {
      conversationId: first.conversationId,
      role: "user",
      content: "noch eine Frage",
    });
    const run = await repo.runs.create(db, {
      conversationId: first.conversationId,
      triggerMessageId: message.id,
      botId: (await repo.runs.get(db, first.runId))?.botId as never,
    });
    await runs.handler({ runId: run.id, conversationId: first.conversationId }, signal());
    for (const id of [first.runId, second.runId, run.id]) {
      expect((await repo.runs.get(db, id))?.status).toBe("failed");
    }
  });

  it("ein Datenbank-Fehler der Lauf-Steuerung endet ebenso als „fehlgeschlagen“", async () => {
    const runs = createRunHandler({
      db,
      executeRun: async () => {
        throw new Error("deadlock detected");
      },
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const job = await queuedRun();
    await runs.handler(job, signal());
    expect((await repo.runs.get(db, job.runId))?.status).toBe("failed");
    expect(lines[1]).toBe(`error Lauf ${job.runId} gescheitert: Error: deadlock detected`);
  });

  it("ein Ausgang der Lauf-Steuerung wird nur protokolliert, der Lauf bleibt, wie sie ihn setzte", async () => {
    const runs = createRunHandler({
      db,
      executeRun: async (runId) => ({ runId, status: "succeeded" }),
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const job = await queuedRun();
    await runs.handler(job, signal());
    expect((await repo.runs.get(db, job.runId))?.status).toBe("queued");
    expect(lines[1]).toMatch(new RegExp(`^info Lauf ${job.runId} beendet: succeeded, \\d+ ms\\.$`));
  });

  it("schon beendete, unbekannte oder fremde Läufe bleiben unverändert", async () => {
    const runs = createRunHandler({
      db,
      executeRun: broken,
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const job = await queuedRun();
    await repo.runs.finish(db, job.runId, { status: "cancelled" });
    await runs.handler(job, signal());
    expect((await repo.runs.get(db, job.runId))?.status).toBe("cancelled");

    const other = await queuedRun();
    await runs.handler({ runId: other.runId, conversationId: job.conversationId }, signal());
    expect((await repo.runs.get(db, other.runId))?.status).toBe("queued");

    const unknown = await queuedRun();
    // Letztes Zeichen ändern; war es schon „0“, wäre es sonst derselbe Lauf.
    const ende = unknown.runId.endsWith("0") ? "1" : "0";
    await runs.handler(
      { ...unknown, runId: `${unknown.runId.slice(0, -1)}${ende}` as never },
      signal(),
    );
    expect(lines.some((l) => l.includes("nicht gefunden"))).toBe(true);
    expect(await repo.events.listSince(db, job.conversationId)).toEqual([]);
  });

  it("das Abbruch-Signal des Auftrags kommt bei der Lauf-Steuerung an", async () => {
    let seen: AbortSignal | undefined;
    const runs = createRunHandler({
      db,
      executeRun: (runId, _deps, s) =>
        new Promise((resolve) => {
          seen = s;
          s.addEventListener("abort", () => resolve({ runId, status: "cancelled" }));
        }),
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const job = await queuedRun();
    const jobSignal = new AbortController();
    const done = runs.handler(job, jobSignal.signal);
    while (seen === undefined) await new Promise((r) => setTimeout(r, 5));
    expect(seen.aborted).toBe(false);
    jobSignal.abort();
    await done;
    expect(seen.aborted).toBe(true);
    expect(lines.some((l) => l.startsWith(`info Lauf ${job.runId} beendet: cancelled`))).toBe(true);
  });

  it("Abbruch-Signal kommt beim Lauf an; das Log enthält keine Inhalte und keine Schlüssel", async () => {
    let seen: AbortSignal | undefined;
    const runs = createRunHandler({
      db,
      executeRun: (runId, _deps, s) =>
        new Promise((resolve) => {
          seen = s;
          s.addEventListener("abort", () => resolve({ runId, status: "cancelled" }));
        }),
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: ["schluessel-abc-123"],
    });
    const job = await queuedRun();
    const done = runs.handler(job, signal());
    while (seen === undefined) await new Promise((r) => setTimeout(r, 5));
    expect(runs.abortAll("Ende")).toBe(1);
    await done;
    await runs.idle();
    expect(seen.aborted).toBe(true);
    const all = lines.join("\n");
    expect(all).not.toContain(GEHEIMER_TEXT);
    expect(all).not.toContain("schluessel-abc-123");
  });

  // Gegenprobe: In `failRun` das Aufräumen der offenen Aufrufe und Nachrichten entfernen →
  // die Zeile bleibt `requested`, die Nachricht `streaming`.
  it("Lauf-Steuerung wirft mit offenem Werkzeug-Aufruf und streamender Antwort: beides wird mit dem Lauf beendet", async () => {
    const runs = createRunHandler({
      db,
      executeRun: broken,
      prepareRunDeps: fakeRunDeps,
      log,
      secrets: [],
    });
    const job = await queuedRun();
    const run = await repo.runs.get(db, job.runId);
    const antwort = await repo.messages.insert(db, {
      conversationId: job.conversationId,
      role: "assistant",
      status: "streaming",
      runId: job.runId,
      step: 0,
    });
    const actionId = newId("action");
    await repo.toolCalls.create(db, {
      actionId,
      conversationId: job.conversationId,
      runId: job.runId,
      messageId: antwort.id,
      position: 0,
      callId: "c0",
      name: "werkzeug",
      source: "eingebaut",
      kind: "lesen",
      input: {},
      argsDigest: `hmac-sha256:${"b".repeat(64)}` as never,
      toolKey: "eingebaut/doku.nachschlagen" as never,
      toolDigest: `sha256:${"4d".repeat(32)}` as never,
      reach: "intern",
      foreignContent: false,
      step: 0,
      untrustedInput: false,
    });
    expect(run?.status).toBe("queued");
    await runs.handler(job, signal());

    expect((await repo.runs.get(db, job.runId))?.status).toBe("failed");
    expect(await repo.toolCalls.get(db, actionId)).toMatchObject({
      status: "cancelled",
      resultStatus: "error",
      errorCode: "unterbrochen",
    });
    expect(await repo.toolCalls.endOpenForRun(db, job.runId)).toBe(0);
    const nachricht = await repo.messages.get(db, antwort.id);
    expect(nachricht).toMatchObject({ status: "failed", errorCode: "intern" });
    const events = await repo.events.listSince(db, job.conversationId);
    expect(events.map((e) => e.type)).toEqual(["run.failed"]);
  });
});

describe("Staffelstab im Faden nach dem Lauf", () => {
  /** Ein Handler, der jeden Lauf gelingen lässt und `fadenWeiter` mitschreibt. */
  function handlerMit(weiter: NonNullable<Parameters<typeof createRunHandler>[0]["fadenWeiter"]>) {
    return createRunHandler({
      db,
      executeRun: async (runId) => {
        // Wie der echte Lauf: erst „läuft“, dann abgeschlossen – nur aus `running` führt ein Weg
        // nach `succeeded` (`RUN_TRANSITIONS`).
        await repo.runs.markRunning(db, runId);
        await repo.runs.finish(db, runId, { status: "succeeded" });
        return { runId, status: "succeeded" };
      },
      prepareRunDeps: fakeRunDeps,
      fadenWeiter: weiter,
      einreihen: { lauf: async () => {} },
      log,
      secrets: [],
    });
  }

  it("wird nach dem Ende des Laufs gerufen und protokolliert, was geschah", async () => {
    const gerufen: string[] = [];
    const runs = handlerMit(async (_deps, runId) => {
      // Der Lauf ist zu Ende, bevor der Stab weitergeht – sonst lehnte das Tor mit `lauf_aktiv` ab.
      gerufen.push(`${runId}:${(await repo.runs.get(db, runId))?.status}`);
      return { aktion: "stab_an_besitzer", grund: "leitung_ohne_zeile" };
    });
    const job = await queuedRun();

    await runs.handler(job, signal());

    expect(gerufen).toEqual([`${job.runId}:succeeded`]);
    expect(lines).toContain(
      `info Faden nach Lauf ${job.runId}: stab_an_besitzer (leitung_ohne_zeile).`,
    );
  });

  it("ein Lauf ohne Auftrag im Faden wird nicht protokolliert", async () => {
    const runs = handlerMit(async () => ({ aktion: "nichts", grund: "kein_auftrag_im_faden" }));
    const job = await queuedRun();

    await runs.handler(job, signal());

    expect(lines.filter((l) => l.includes("Faden nach Lauf"))).toEqual([]);
  });

  it("wirft der Stab einen Fehler, bleibt der Lauf gelungen – nur das Protokoll zeigt es", async () => {
    const runs = handlerMit(async () => {
      throw new Error(`Datenbank weg, ${GEHEIMER_TEXT}`);
    });
    const job = await queuedRun();

    await expect(runs.handler(job, signal())).resolves.toBeUndefined();

    expect((await repo.runs.get(db, job.runId))?.status).toBe("succeeded");
    expect(lines.some((l) => l.startsWith(`error Faden nach Lauf ${job.runId} konnte nicht`))).toBe(
      true,
    );
  });

  it("auch nach einem gescheiterten Lauf geht der Stab weiter, damit die Kette endet", async () => {
    const gerufen: string[] = [];
    const runs = createRunHandler({
      db,
      executeRun: broken,
      prepareRunDeps: fakeRunDeps,
      fadenWeiter: async (_deps, runId) => {
        gerufen.push(runId);
        return { aktion: "ende", grund: "vorheriger_lauf_fehlgeschlagen" };
      },
      einreihen: { lauf: async () => {} },
      log,
      secrets: [],
    });
    const job = await queuedRun();

    await runs.handler(job, signal());

    expect(gerufen).toEqual([job.runId]);
    expect((await repo.runs.get(db, job.runId))?.status).toBe("failed");
  });
});
