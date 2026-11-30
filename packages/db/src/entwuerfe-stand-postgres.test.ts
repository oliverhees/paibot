/**
 * PaiBot – Test mit echtem Postgres und zwei Verbindungen (nur mit PAIBOT_TEST_DATABASE_URL):
 * Der Stand eines Entwurfs wechselt nur von dem Stand aus, den der Wechsel gelesen hat. Das zeigt
 * PGlite nicht, weil es nur eine Verbindung kennt: Erst mit zwei Verbindungen ist zu sehen, dass
 * zwischen dem Lesen und dem Schreiben eines Wechsels ein anderer Wechsel liegen kann – und dass
 * der Verlierer dann abgelehnt wird, statt den fremden Stand zu überschreiben.
 *
 * Warum das zählt: Überschriebe ein Verwerfen einen schon angelegten Entwurf, verlangte
 * `zuruecknehmen` vergeblich den Stand `angelegt`, und „Rückgängig als Ganzes“ wäre dauerhaft weg –
 * während die Beleg-Kette weiter sagt, das Team sei aus diesem Entwurf angelegt worden.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-28
 */

import { newId, PaiBotError, type Sha256Digest } from "@paibot/shared";
import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createDb, type Database } from "./client";
import { entwuerfe, settings } from "./repo";
import {
  createPostgresTestDatabase,
  type PostgresTestDatabase,
  TEST_DATABASE_URL_ENV,
} from "./testing";

const BASE_URL = process.env[TEST_DATABASE_URL_ENV];

/** Ein Signal, auf das gewartet und das genau einmal gegeben wird. So liegt die Reihenfolge der
 * beiden Verbindungen fest, ohne auf Zeit zu bauen. */
function signal(): { warten: Promise<void>; geben: () => void } {
  let geben: () => void = (): void => undefined;
  const warten = new Promise<void>((fertig) => {
    geben = (): void => fertig();
  });
  return { warten, geben };
}

/**
 * Nimmt den Ausgang eines Aufrufs sofort entgegen und gibt die Ablehnung als Wert zurück
 * (`undefined`, wenn der Aufruf durchkam).
 *
 * Nötig, weil die erwartete Ablehnung hier eintrifft, während der Test auf die *andere*
 * Verbindung wartet. Hinge der Handler erst an der späteren Erwartung, läge dazwischen eine Runde
 * der Ereignisschleife, in der die Ablehnung niemandem gehört: Node meldet sie dann als
 * `unhandledRejection`, und Vitest macht daraus einen „Unhandled Error“, der den ganzen Lauf rot
 * macht – auch wenn jeder einzelne Test grün ist. Ob das passiert, hängt an der Reihenfolge der
 * Antworten beider Verbindungen, der Lauf ist also mal rot und mal grün.
 */
async function ablehnungVon(aufruf: Promise<unknown>): Promise<unknown> {
  try {
    await aufruf;
    return undefined;
  } catch (fehler) {
    return fehler;
  }
}

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

describe.skipIf(BASE_URL === undefined)(
  "Stand eines Entwurfs unter zwei Verbindungen (Postgres)",
  () => {
    const datenbanken: PostgresTestDatabase[] = [];
    const schliessen: Array<() => Promise<void>> = [];
    afterAll(async () => {
      for (const zu of schliessen) await zu();
      for (const d of datenbanken) await d.drop();
    });

    /** Eigene Datenbank je Test, dazu zwei getrennte Verbindungen darauf. */
    async function aufbau() {
      const datenbank = await createPostgresTestDatabase(BASE_URL ?? "");
      datenbanken.push(datenbank);
      const a = createDb(datenbank.url);
      const b = createDb(datenbank.url);
      schliessen.push(
        () => a.sql.end({ timeout: 2 }),
        () => b.sql.end({ timeout: 2 }),
      );
      const dbA = a.db as unknown as Database;
      const dbB = b.db as unknown as Database;
      await settings.ensure(dbA);
      return { dbA, dbB, sqlA: a.sql };
    }

    /** Ein offener Entwurf. Der Inhalt zählt hier nicht, nur der Stand. */
    async function offenerEntwurf(db: Database) {
      return entwuerfe.create(db, {
        origin: "vorlage",
        source: "content-team@000000000000",
        title: "Content-Team",
        content: { format: "pb-teamentwurf/v2" },
        digest: `sha256:${"ab".repeat(32)}` as Sha256Digest,
        formatVersion: 2,
      });
    }

    /** Wartet, bis eine Abfrage auf einen Riegel wartet – ohne festes Zeitmaß. */
    async function warteAufRiegel(db: Database): Promise<void> {
      for (let versuch = 0; versuch < 600; versuch++) {
        const antwort = (await db.execute(
          sql`select count(*)::int as anzahl from pg_catalog.pg_stat_activity
            where wait_event_type = 'Lock' and query ilike '%team_entwuerfe%'`,
        )) as unknown;
        const zeilen = Array.isArray(antwort)
          ? antwort
          : ((antwort as { rows?: unknown[] }).rows ?? []);
        const anzahl = (zeilen[0] as { anzahl?: number } | undefined)?.anzahl ?? 0;
        if (anzahl > 0) return;
        await new Promise((fertig) => setTimeout(fertig, 50));
      }
      throw new Error("Das UPDATE des Verwerfens hat nie auf den Riegel gewartet");
    }

    // Gegenprobe: in `entwurfStandSetzen` (`src/repo/teams.ts`) die Bedingung
    // `eq(teamEntwuerfe.status, vorher.status)` aus dem UPDATE entfernen → das Verwerfen überschreibt
    // den schon angelegten Entwurf mit `verworfen`, beide Aufrufe gelingen, und dieser Test wird rot.
    it("ein Verwerfen, das neben dem Anlegen läuft, überschreibt den angelegten Stand nicht", async () => {
      const { dbA, dbB, sqlA } = await aufbau();
      const entwurf = await offenerEntwurf(dbA);
      const action = newId("action");

      const gelesen = signal();
      const freigabe = signal();

      // Verbindung A: das Anlegen hat den Stand auf `angelegt` gesetzt, aber noch nicht abgeschlossen.
      // Die Zeile ist damit verriegelt, der neue Stand für andere noch nicht zu sehen.
      const anlegen = sqlA.begin(async (tx) => {
        await tx`update public.team_entwuerfe
               set status = 'angelegt', angelegt_action_id = ${action}
               where id = ${entwurf.id}`;
        gelesen.geben();
        await freigabe.warten;
      });

      await gelesen.warten;
      // Verbindung B: das Verwerfen liest `offen` (der neue Stand ist noch nicht abgeschlossen) und
      // hängt dann mit seinem UPDATE am Riegel der Zeile. Der Ausgang wird sofort abgefangen: Die
      // Ablehnung trifft ein, während der Test unten auf Verbindung A wartet.
      const verwerfen = ablehnungVon(entwuerfe.verwerfen(dbB, entwurf.id));
      await warteAufRiegel(dbB);
      freigabe.geben();
      await anlegen;

      // Nach der Freigabe prüft Postgres die Bedingung des UPDATE an der neuen Fassung der Zeile:
      // Der gelesene Stand `offen` steht dort nicht mehr, also trifft es keine Zeile.
      const abgelehnt = await verwerfen;
      expect(abgelehnt).toBeInstanceOf(PaiBotError);
      expect(abgelehnt).toMatchObject({ code: "abgelehnt" });

      const danach = await entwuerfe.get(dbA, entwurf.id);
      expect(danach?.status).toBe("angelegt");
      expect(danach?.createdActionId).toBe(action);
    });
  },
);
