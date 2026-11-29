/**
 * PaiBot – Verhaltens-Tests fürs Nachholen nach einem Absturz: Stirbt der Worker zwischen dem Ende
 * eines Laufs und dem Folge-Lauf, holt der Aufräum-Takt genau einen Folge-Lauf nach. Ein gerade
 * beendeter Lauf wird dabei in Ruhe gelassen, und ein Faden, der schon fortgesetzt wurde, taucht
 * kein zweites Mal auf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { type Database, repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import type { Gate } from "@paibot/gate";
import { createReceiptWriter, verifyChain } from "@paibot/receipts";
import type { ActionRequest } from "@paibot/shared/aktionen";
import type { RunId } from "@paibot/shared/ids";
import type { MotorEvent } from "@paibot/shared/motor";
import { describe, expect, it } from "vitest";
import { executeRun } from "../run/ausfuehren";
import {
  type BesitzerEntscheidung,
  type FadenUmgebung,
  setupFaden,
} from "../testing/faden-umgebung";
import { createFakeMotor, type FakeMotorScript } from "../testing/fake-motor";
import { type RunSetup, setupRun } from "../testing/lauf-umgebung";
import { fadenNachholen } from "./nachholen";
import type { FadenWeiterDeps } from "./weiter";

const PROVIDER_KEY = `sk-test-${"n".repeat(24)}`;
const never = () => new AbortController().signal;

const finish = (): MotorEvent => ({
  type: "finish",
  finishReason: "stop",
  usage: { input: 10, output: 5 },
});
const sagt = (zeile: string): MotorEvent[] => [{ type: "text-delta", text: zeile }, finish()];

const RECEIPT_TOOLS = {
  createWriter: createReceiptWriter,
  verify: (entries: Parameters<typeof verifyChain>[0], options: object) =>
    verifyChain(entries, options as Parameters<typeof verifyChain>[1]),
};

/** Der Besitzer-Weg der Test-Umgebung; im Betrieb macht das die Web-App. */
function besitzerWeg(gate: Gate): BesitzerEntscheidung {
  return async (anfrage, facts) => {
    const action = { ...anfrage, actor: "besitzer" } as ActionRequest<typeof anfrage.type>;
    await gate.run(action, facts, async () => ({ value: undefined, result: { status: "ok" } }));
    return anfrage.actionId;
  };
}

interface Umgebung extends RunSetup {
  faden: FadenUmgebung;
  /** Läufe, die ein Folge-Lauf eingereiht hat, in Reihenfolge. */
  warteschlange: RunId[];
  deps2: FadenWeiterDeps;
}

async function setup(script: FakeMotorScript): Promise<Umgebung> {
  const { db } = await createTestDb();
  const env = await setupRun(db, RECEIPT_TOOLS, {
    providerBaseUrl: "http://127.0.0.1:9/v1",
    providerKey: PROVIDER_KEY,
    motor: createFakeMotor(script),
  });
  const faden = await setupFaden(db, {
    gate: env.gate,
    besitzer: besitzerWeg(env.gate),
    modelId: env.modelId,
  });
  const warteschlange: RunId[] = [];
  const deps2: FadenWeiterDeps = {
    db,
    gate: env.gate,
    now: () => new Date(),
    einreihen: {
      lauf: async (job, _tx: Database) => {
        warteschlange.push(job.runId);
      },
    },
  };
  return { ...env, faden, warteschlange, deps2 };
}

describe("fadenNachholen", () => {
  it("holt nach einem Absturz genau einen Folge-Lauf nach", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen zu Wiesen."));
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");

    // Der Lauf läuft durch – und dann stirbt der Worker: `fadenWeiter` wird nie aufgerufen.
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });
    expect(env.warteschlange).toEqual([]);

    const erst = await fadenNachholen(env.deps2, { stillSeitMs: 0 });
    expect(erst).toMatchObject([{ runId, ergebnis: { aktion: "folge_lauf", art: "uebergabe" } }]);
    expect(env.warteschlange).toHaveLength(1);

    // Ein zweiter Durchgang findet nichts mehr: Im Baum läuft jetzt wieder ein Lauf.
    expect(await fadenNachholen(env.deps2, { stillSeitMs: 0 })).toEqual([]);
    expect(env.warteschlange).toHaveLength(1);
    expect(
      (await repo.auftraege.baum(env.db, auftrag.rootId)).filter((a) => a.art === "uebergabe"),
    ).toHaveLength(1);
  });

  it("lässt einen gerade beendeten Lauf in Ruhe: die Übergabe im Handler läuft noch", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen zu Wiesen."));
    const { runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await executeRun(runId, env.deps, never());

    // Mit der Vorgabe (eine Minute) ist dieser Lauf viel zu frisch.
    expect(await fadenNachholen(env.deps2)).toEqual([]);
    expect(env.warteschlange).toEqual([]);
  });

  it("ein Faden, dessen Stab sichtbar bei dir liegt, wird nie nachgeholt", async () => {
    const env = await setup(sagt("Ich habe nachgesehen."));
    const { runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    await executeRun(runId, env.deps, never());
    const { conversationId } = env.faden;

    // Die Leitung hat keine Zeile geschrieben: Der Stab geht an dich, der Kopf sagt das auch.
    const erst = await fadenNachholen(env.deps2, { stillSeitMs: 0 });
    expect(erst).toMatchObject([{ ergebnis: { aktion: "stab_an_besitzer" } }]);
    expect(await repo.faeden.get(env.db, conversationId)).toMatchObject({
      stand: "wartet_auf_dich",
      stabBei: "besitzer",
    });

    expect(await fadenNachholen(env.deps2, { stillSeitMs: 0 })).toEqual([]);
    expect(env.warteschlange).toEqual([]);
  });

  it("Absturz zwischen Entscheidungs-Beleg und Folge-Auftrag: der Faden kommt trotzdem weiter", async () => {
    const env = await setup(sagt("@Ideen: Sammle Ideen zu Wiesen."));
    const { auftrag, runId } = await env.faden.frage();
    if (runId === undefined) throw new Error("kein Lauf");
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    // Der erste Versuch stirbt **nach** dem Beleg des Tors und **vor** dem Festschreiben des
    // Folge-Auftrags: Das Einreihen ist der letzte Schritt in derselben Transaktion.
    let platzt = true;
    const stirbt: FadenWeiterDeps = {
      ...env.deps2,
      einreihen: {
        lauf: async (job, tx) => {
          if (platzt) throw new Error("Worker gestorben");
          await env.deps2.einreihen.lauf(job, tx);
        },
      },
    };
    const erst = await fadenNachholen(stirbt, { stillSeitMs: 0 });
    expect(erst[0]?.fehler).toBeInstanceOf(Error);
    expect(env.warteschlange).toEqual([]);
    const entscheidung = await repo.belege.listPage(env.db, { action: "auftrag.uebergeben" });
    expect(entscheidung.items.filter((b) => b.body.type === "decision")).toHaveLength(1);
    expect(
      (await repo.auftraege.baum(env.db, auftrag.rootId)).filter((a) => a.art === "uebergabe"),
    ).toHaveLength(0);

    // Der zweite Versuch entscheidet nicht erneut – er nimmt die beurkundete Entscheidung.
    platzt = false;
    const zweit = await fadenNachholen(env.deps2, { stillSeitMs: 0 });
    expect(zweit).toMatchObject([{ runId, ergebnis: { aktion: "folge_lauf", art: "uebergabe" } }]);
    expect(env.warteschlange).toHaveLength(1);
    expect(
      (await repo.auftraege.baum(env.db, auftrag.rootId)).filter((a) => a.art === "uebergabe"),
    ).toHaveLength(1);

    // Und es bleibt bei genau einer Entscheidung und einem Folge-Lauf.
    const nachher = await repo.belege.listPage(env.db, { action: "auftrag.uebergeben" });
    expect(nachher.items.filter((b) => b.body.type === "decision")).toHaveLength(1);
    expect(await fadenNachholen(env.deps2, { stillSeitMs: 0 })).toEqual([]);
    expect(env.warteschlange).toHaveLength(1);
  });

  it("ein Lauf ohne Auftrag (Zwiegespräch) taucht nie auf", async () => {
    const env = await setup(sagt("Hallo."));
    const { runId } = await env.queueMessage("Und im Zwiegespräch?");
    await executeRun(runId, env.deps, never());
    expect(await fadenNachholen(env.deps2, { stillSeitMs: 0 })).toEqual([]);
  });
});
