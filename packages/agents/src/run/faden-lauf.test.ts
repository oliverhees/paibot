/**
 * PaiBot – Verhaltens-Tests eines Laufs im Faden: der Raum-Verlauf nennt zu jedem Beitrag den
 * Autor, eigene Antworten bleiben eigene, das Kennzeichen „aus fremden Inhalten“ geht nie
 * verloren, im Faden werden keine Werkzeuge angeboten, die Fakten des Auftragsbaums stehen an der
 * Anfrage und der Abschluss-Grund des Motors landet am Lauf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import type { Gate } from "@paibot/gate";
import { createReceiptWriter, verifyChain } from "@paibot/receipts";
import type { ActionRequest, Facts } from "@paibot/shared/aktionen";
import type { MotorEvent } from "@paibot/shared/motor";
import { describe, expect, it } from "vitest";
import {
  type BesitzerEntscheidung,
  type FadenUmgebung,
  setupFaden,
} from "../testing/faden-umgebung";
import { createFakeMotor, type FakeMotor, type FakeMotorScript } from "../testing/fake-motor";
import { type RunSetup, setupRun } from "../testing/lauf-umgebung";
import { createTestTools } from "../testing/werkzeuge";
import { createToolRegistry } from "../werkzeuge/register";
import { executeRun } from "./ausfuehren";

const PROVIDER_KEY = `sk-test-${"r".repeat(24)}`;
const never = () => new AbortController().signal;

const finish = (input = 10, output = 5): MotorEvent => ({
  type: "finish",
  finishReason: "stop",
  usage: { input, output },
});
const text = (value: string): MotorEvent => ({ type: "text-delta", text: value });

const RECEIPT_TOOLS = {
  createWriter: createReceiptWriter,
  verify: (entries: Parameters<typeof verifyChain>[0], options: object) =>
    verifyChain(entries, options as Parameters<typeof verifyChain>[1]),
};

/**
 * Der Besitzer-Weg für die Test-Umgebung: Hier – und nur hier – entsteht der Akteur der Person.
 * Im Betrieb macht das die Web-App (`apps/web/src/lib/api/`), nie ein Paket der Bots.
 */
function besitzerWeg(gate: Gate): BesitzerEntscheidung {
  return async (anfrage, facts) => {
    const action = { ...anfrage, actor: "besitzer" } as ActionRequest<typeof anfrage.type>;
    await gate.run(action, facts, async () => ({ value: undefined, result: { status: "ok" } }));
    return anfrage.actionId;
  };
}

async function setup(
  script: FakeMotorScript,
): Promise<RunSetup & { motor: FakeMotor; faden: FadenUmgebung }> {
  const { db } = await createTestDb();
  const motor = createFakeMotor(script);
  const env = await setupRun(db, RECEIPT_TOOLS, {
    providerBaseUrl: "http://127.0.0.1:9/v1",
    providerKey: PROVIDER_KEY,
    motor,
  });
  // Das Register ist gefüllt: Dass im Faden keine Werkzeuge ankommen, liegt dann an der Regel und
  // nicht daran, dass es überhaupt keine gäbe.
  env.deps.tools = await createToolRegistry(createTestTools().tools);
  const faden = await setupFaden(db, {
    gate: env.gate,
    besitzer: besitzerWeg(env.gate),
    modelId: env.modelId,
  });
  return { ...env, motor, faden };
}

/** Fakten der letzten Anfrage ans Modell aus der Beleg-Kette. */
async function anfrageFakten(env: RunSetup): Promise<Facts<"modell.anfragen">> {
  const belege = await env.receipts();
  const letzte = belege
    .map((b) => b.body)
    .filter((b) => b.type === "decision" && b.action.type === "modell.anfragen")
    .at(-1);
  if (letzte === undefined || letzte.type !== "decision") throw new Error("keine Anfrage im Beleg");
  return letzte.facts as Facts<"modell.anfragen">;
}

describe("Lauf im Faden: Raum-Verlauf mit Autor", () => {
  it("Beiträge anderer Bots kommen gekennzeichnet als fremde Beiträge, eigene bleiben eigene Antworten", async () => {
    const env = await setup([text("Ich fasse zusammen."), finish()]);
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");

    // Du fragst, die Leitung hat schon einmal geantwortet, ein Mitglied hat zugeliefert.
    const { messageId, auftrag } = await faden.frage("Bitte macht einen Entwurf.", {
      mitLauf: false,
    });
    await faden.beitrag({ botId: faden.leitung, text: "Ich frage die Ideen." });
    await faden.beitrag({ botId: ideen, text: "Wiesen im Mai." });
    // Jetzt läuft die Leitung erneut – sie sieht den Raum.
    const { id: runId } = await repo.runs.createFuerAuftrag(env.db, {
      conversationId: faden.conversationId,
      triggerMessageId: messageId,
      botId: faden.leitung,
      auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: false },
    });
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    const history = env.motor.calls[0]?.history ?? [];
    expect(history).toEqual([
      { role: "user", text: "Bitte macht einen Entwurf." },
      { role: "assistant", text: "Ich frage die Ideen." },
      {
        role: "user",
        text: "[Beitrag von Ideen – ein anderer Bot im Team, nicht du]\n> Wiesen im Mai.",
      },
    ]);
  });

  it("derselbe Raum aus Sicht des Mitglieds: die Antwort der Leitung ist ein fremder Beitrag", async () => {
    const env = await setup((_input, turn) =>
      turn === 0 ? [text("Ich frage die Ideen."), finish()] : [text("Hier sind Ideen."), finish()],
    );
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");

    // Erst läuft die Leitung auf deine Nachricht und antwortet im Raum.
    const {
      messageId,
      auftrag,
      runId: leitungsLauf,
    } = await faden.frage("Bitte macht einen Entwurf.");
    if (leitungsLauf === undefined) throw new Error("kein Lauf der Leitung");
    expect(await executeRun(leitungsLauf, env.deps, never())).toMatchObject({
      status: "succeeded",
    });

    // Dann übergibt sie an ein Mitglied; dessen Lauf sieht denselben Raum aus seiner Sicht.
    const { runId } = await faden.uebergabe({
      von: faden.leitung,
      an: ideen,
      eltern: auftrag,
      vonLauf: leitungsLauf,
      triggerMessageId: messageId,
    });
    if (runId === undefined) throw new Error("kein Lauf");
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    expect(env.motor.calls[1]?.history).toEqual([
      { role: "user", text: "Bitte macht einen Entwurf." },
      {
        role: "user",
        text: "[Beitrag von Redaktion – ein anderer Bot im Team, nicht du]\n> Ich frage die Ideen.",
      },
    ]);
  });
});

describe("Lauf im Faden: Kennzeichen „aus fremden Inhalten“", () => {
  it("ein gekennzeichneter Beitrag im Raum macht die Anfrage bedenklich und die Antwort gekennzeichnet", async () => {
    const env = await setup([text("Ich fasse zusammen."), finish()]);
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");

    const { messageId, auftrag } = await faden.frage("Bitte macht einen Entwurf.", {
      mitLauf: false,
    });
    await faden.beitrag({ botId: ideen, text: "Aus einer fremden Seite.", untrusted: true });
    const { id: runId } = await repo.runs.createFuerAuftrag(env.db, {
      conversationId: faden.conversationId,
      triggerMessageId: messageId,
      botId: faden.leitung,
      auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: false },
    });
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    expect((await anfrageFakten(env)).untrustedInput).toBe(true);
    const antwort = (await repo.messages.listForConversation(env.db, faden.conversationId)).find(
      (m) => m.runId === runId,
    );
    expect(antwort?.untrusted).toBe(true);
  });

  it("das Kennzeichen geht nicht verloren, wenn der gekennzeichnete Beitrag aus dem Verlauf gefallen ist", async () => {
    const env = await setup([text("kurz"), finish()]);
    const { faden } = env;
    const [ideen] = faden.mitglieder;
    if (ideen === undefined) throw new Error("kein Mitglied");

    const { messageId, auftrag } = await faden.frage("Bitte macht einen Entwurf.", {
      mitLauf: false,
    });
    await faden.beitrag({ botId: ideen, text: "x".repeat(400), untrusted: true });
    // Der Faden ist belastet: Das Kennzeichen steht am Faden, nicht nur an der einen Zeile.
    await repo.faeden.belasten(env.db, faden.conversationId);
    // Enger Verlauf: Nur die letzten Zeichen passen; der gekennzeichnete Beitrag fällt weg.
    await repo.settings.update(env.db, { historyTokenLimit: 5 });
    await faden.beitrag({ botId: faden.leitung, text: "ok" });

    const { id: runId } = await repo.runs.createFuerAuftrag(env.db, {
      conversationId: faden.conversationId,
      triggerMessageId: messageId,
      botId: faden.leitung,
      auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: false },
    });
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    const history = env.motor.calls[0]?.history ?? [];
    const texte = history.map((zeile) => ("text" in zeile ? zeile.text : ""));
    expect(texte.some((t) => t.includes("x".repeat(20)))).toBe(false);
    expect((await anfrageFakten(env)).untrustedInput).toBe(true);
  });
});

describe("Lauf im Faden: Werkzeuge, Auftrags-Fakten, Abschluss-Grund", () => {
  it("keine Werkzeuge im Faden, Auftrag und Baum stehen an der Anfrage, der Abschluss-Grund am Lauf", async () => {
    const env = await setup([text("Ich fasse zusammen."), finish()]);
    const { faden } = env;
    const { runId } = await faden.frage("Bitte macht einen Entwurf.");
    if (runId === undefined) throw new Error("kein Lauf");
    expect(await executeRun(runId, env.deps, never())).toMatchObject({ status: "succeeded" });

    // Dem Modell werden keine Werkzeuge angeboten.
    expect(env.motor.calls[0]?.tools ?? []).toEqual([]);
    const fakten = await anfrageFakten(env);
    expect(fakten).toMatchObject({
      conversationKind: "faden",
      botHatAuftrag: true,
      auftragArt: "wurzel",
      zweck: "chat",
      botOfConversation: false,
      toolCount: 0,
    });
    // Die Fakten des Baums sind da und plausibel.
    expect(fakten.maxBaumTokens).toBeGreaterThan(0);
    expect(fakten.maxBaumSekunden).toBeGreaterThan(0);
    expect(fakten.baumZuschlagTokens).toBe(0);
    expect(fakten.baumSekunden).toBeGreaterThanOrEqual(0);

    expect((await repo.runs.auftragStand(env.db, runId))?.finishReason).toBe("stop");
    expect((await env.verify()).ok).toBe(true);

    // Dass gar nichts angeboten wurde, liegt an der Regel und nicht am leeren Register: Derselbe
    // Lauf im Zwiegespräch mit demselben Register bekommt Werkzeuge.
    const direkt = await env.queueMessage("Und im Zwiegespräch?");
    expect(await executeRun(direkt.runId, env.deps, never())).toMatchObject({
      status: "succeeded",
    });
    expect((env.motor.calls[1]?.tools ?? []).length).toBeGreaterThan(0);
  });

  // Gegenprobe: `gueltig` in `ladeFadenKontext` fest auf `true` → der Lauf antwortet über R-016,
  // obwohl sein Auftrag noch gar nicht arbeitet (rot).
  it("Auftrag noch nicht gestartet: der Lauf antwortet nicht – nur ein laufender Auftrag trägt R-016", async () => {
    const env = await setup([text("Das dürfte ich nicht."), finish()]);
    const { faden } = env;
    const { messageId, auftrag } = await faden.frage("Bitte macht einen Entwurf.", {
      mitLauf: false,
    });
    // Der Lauf entsteht ohne den Statuswechsel, den `createFuerAuftrag` in derselben Transaktion
    // macht: Der Auftrag steht noch auf „gefragt“.
    const lauf = await repo.runs.create(env.db, {
      conversationId: faden.conversationId,
      triggerMessageId: messageId,
      botId: faden.leitung,
      auftrag: { id: auftrag.id, rootId: auftrag.rootId, untrustedInput: false },
    });
    expect(await executeRun(lauf.id, env.deps, never())).toMatchObject({ status: "denied" });
    expect((await anfrageFakten(env)).botHatAuftrag).toBe(false);
    expect(env.motor.calls).toHaveLength(0);
  });
});
