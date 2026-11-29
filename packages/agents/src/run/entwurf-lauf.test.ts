/**
 * PaiBot – Tests: Ein Lauf in einer Unterhaltung der Art `entwurf`. Die feste Entwurfs-Anweisung
 * steht in der Anweisung an das Modell und ein Direkt-Chat bleibt davon unberührt; der Fakt
 * `zweck = team_entwurf` steht in jedem Beleg des Laufs; und der Text des Motors kommt Zeichen für
 * Zeichen als fertige Antwort in der Datenbank an – aus ihr liest die Web-App den Entwurf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-29
 */

import { repo } from "@paibot/db";
import { createTestDb } from "@paibot/db/testing";
import { createReceiptWriter, verifyChain } from "@paibot/receipts";
import type { ConversationKind } from "@paibot/shared/objekte";
import { describe, expect, it } from "vitest";
import { ENTWURFS_ANWEISUNG } from "../prompt";
import { createFakeMotor } from "../testing/fake-motor";
import { setupRun } from "../testing/lauf-umgebung";
import { executeRun } from "./ausfuehren";

const RECEIPT_TOOLS = {
  createWriter: createReceiptWriter,
  verify: (entries: Parameters<typeof verifyChain>[0], options: object) =>
    verifyChain(entries, options as Parameters<typeof verifyChain>[1]),
};

/**
 * Was ein Modell in einer Entwurfs-Unterhaltung antwortet. `zusammenarbeit` steht hier auf
 * `leitung_fuehrt`: Der Motor darf alles schreiben, und die Web-App setzt es trotzdem auf `aus`
 * (`apps/web/src/lib/team/entwurf/assistent.ts`).
 */
const ENTWURF_TEXT = JSON.stringify({
  format: "pb-teamentwurf/v2",
  titel: "Redaktion",
  team: {
    name: "Redaktion",
    leitung: { name: "Chefin" },
    zusammenarbeit: "leitung_fuehrt",
    abnahme: "besitzer",
  },
  bots: [{ name: "Chefin", aufgabe: "Führt", anweisung: "Wortlaut der Chefin." }],
});

/** Ein Lauf in einer Unterhaltung der Art `art`; der Motor antwortet mit `antwort`. */
async function lauf(art: Exclude<ConversationKind, "faden">, antwort = ENTWURF_TEXT) {
  const { db } = await createTestDb();
  const motor = createFakeMotor([
    { type: "text-delta", text: antwort },
    { type: "finish", finishReason: "stop", usage: { input: 10, output: 5 } },
  ]);
  const env = await setupRun(db, RECEIPT_TOOLS, {
    providerBaseUrl: "http://127.0.0.1:9/v1",
    providerKey: `sk-test-${"p".repeat(24)}`,
    motor,
  });
  const unterhaltung = await env.newConversation(art);
  const { runId } = await env.queueMessage("Ein Team für die Redaktion.", unterhaltung);
  const outcome = await executeRun(runId, env.deps, new AbortController().signal);
  return { env, motor, unterhaltung, outcome };
}

/** Der Fakt `zweck` aus jeder Entscheidung des Tors, in Reihenfolge. */
async function zwecke(
  env: Awaited<ReturnType<typeof lauf>>["env"],
): Promise<(string | undefined)[]> {
  return (await env.receipts()).flatMap((e) =>
    e.body.type === "decision" ? [(e.body.facts as { zweck?: string }).zweck] : [],
  );
}

describe("Lauf in einer Entwurfs-Unterhaltung", () => {
  // Gegenprobe: in `prompt.ts` die Abfrage `art === "entwurf"` entfernen → die Anweisung fehlt, rot.
  it("die Anweisung an das Modell trägt die feste Entwurfs-Anweisung", async () => {
    const { motor } = await lauf("entwurf");
    const anweisung = motor.calls[0]?.system ?? "";
    expect(anweisung).toContain(ENTWURFS_ANWEISUNG);
    expect(anweisung).toContain("Du legst nichts an");
  });

  it("ein Direkt-Chat bekommt sie nicht", async () => {
    const { motor } = await lauf("direkt");
    expect(motor.calls[0]?.system ?? "").not.toContain(ENTWURFS_ANWEISUNG);
  });

  // Gegenprobe: in `auftrag-fakten.ts` `zweck` auf `"chat"` festnageln → rot.
  it("jede Entscheidung des Tors trägt den Zweck `team_entwurf`", async () => {
    const { env } = await lauf("entwurf");
    const liste = await zwecke(env);
    expect(liste.length).toBeGreaterThan(0);
    expect(new Set(liste)).toEqual(new Set(["team_entwurf"]));
    expect((await env.verify()).ok).toBe(true);
  });

  it("ein Direkt-Chat trägt den Zweck `chat`", async () => {
    const { env } = await lauf("direkt");
    expect(new Set(await zwecke(env))).toEqual(new Set(["chat"]));
  });

  it("der Text des Motors steht Zeichen für Zeichen als fertige Antwort in der Datenbank", async () => {
    const { env, unterhaltung, outcome } = await lauf("entwurf");
    expect(outcome).toMatchObject({ status: "succeeded" });
    const nachrichten = await repo.messages.listForConversation(env.db, unterhaltung);
    const antwort = nachrichten.at(-1);
    expect(antwort?.role).toBe("assistant");
    expect(antwort?.status).toBe("complete");
    expect(antwort?.content).toBe(ENTWURF_TEXT);
  });

  it("aus dem Lauf entsteht weder ein Team noch ein Bot und kein Entwurf", async () => {
    const { env } = await lauf("entwurf");
    expect(await repo.teams.list(env.db)).toHaveLength(0);
    expect(await repo.entwuerfe.list(env.db)).toHaveLength(0);
    // Nur der Bot der Einrichtung; der Lauf hat keinen weiteren angelegt.
    expect(await repo.bots.list(env.db)).toHaveLength(1);
  });
});
