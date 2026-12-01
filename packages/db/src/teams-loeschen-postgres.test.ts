/**
 * PaiBot – Ein Team löschen, mit der echten App-Rolle gegen echtes Postgres (nur mit
 * PAIBOT_TEST_DATABASE_URL). PGlite kennt keine Rollen und keine Rechte: Erst hier ist zu sehen,
 * dass die App-Rolle die Zeile des Teams wirklich löschen darf und dass die Folgeaktion
 * `bots.team_id → null` (`on delete set null`) mit den spaltenweise geschnittenen Rechten
 * durchgeht. Geprüft werden die drei Wege, auf denen ein Team entsteht: von Hand, aus einer
 * Vorlage und von Pai (beide letzteren über einen Entwurf, also mit Zeilen in `team_anlagen`),
 * dazu ein Team mit Fäden: Die gehen mit (ADR „Fäden gehen mit dem Team“), und nur hier ist zu
 * sehen, dass die Kaskaden auf `messages`, `runs` und `faeden` greifen, obwohl die App-Rolle an
 * diesen Tabellen gar nicht löschen darf.
 *
 * @author    Oliver Hees
 * @link      https://paibot.de
 * @copyright 2026 Oliver Hees. Alle Urheberrechte liegen beim Autor.
 * @license   PaiBot Fair-Code-Lizenz 1.1 – siehe Datei LICENSE im Projektstamm
 * @since     2026-11-30
 */

import {
  type ActionId,
  type EntwurfId,
  newId,
  type Sha256Digest,
  type TeamId,
} from "@paibot/shared";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDb, type Database } from "./client";
import { runMigrations } from "./migrate";
import { bots, conversations, entwuerfe, faeden, messages, runs, settings, teams } from "./repo";
import type { EntwurfHerkunft } from "./repo/entwuerfe";
import { teamAnlagen, teams as teamsTabelle } from "./schema";
import {
  createPostgresTestDatabase,
  MIGRATIONS_FOLDER,
  newPostgresTestRole,
  type PostgresTestDatabase,
  type PostgresTestRole,
  TEST_DATABASE_URL_ENV,
} from "./testing";

const BASE_URL = process.env[TEST_DATABASE_URL_ENV];
const ABDRUCK = `sha256:${"a".repeat(64)}` as Sha256Digest;
/** Fremdschlüssel verletzt (so meldet Postgres auch ein ON DELETE RESTRICT). */
const FREMDSCHLUESSEL = "23503";
/** Keine Berechtigung. */
const RECHTE = "42501";

vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

/** SQLSTATE eines abgelehnten Aufrufs, sonst `undefined`. */
async function codeOf(promise: PromiseLike<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code;
  }
}

describe.skipIf(BASE_URL === undefined)("Ein Team löschen (Postgres, echte App-Rolle)", () => {
  let datenbank: PostgresTestDatabase;
  let rolle: PostgresTestRole;
  let schliessen: () => Promise<void>;
  /** Verbindung der **App-Rolle**: genau die Rechte, mit denen die Web-App läuft. */
  let app: Database;
  /** Verbindung des Tabellen-Besitzers, nur zum Nachsehen und für die Gegenproben. */
  let besitzer: postgres.Sql;

  beforeAll(async () => {
    datenbank = await createPostgresTestDatabase(BASE_URL ?? "", { migrate: false });
    rolle = newPostgresTestRole(datenbank.url);
    // Der Migrations-Schritt läuft als Besitzer und richtet dabei die App-Rolle mit ihren Rechten
    // ein – derselbe Weg wie in einer echten Installation (`packages/db/src/rollen.ts`).
    await runMigrations(datenbank.url, MIGRATIONS_FOLDER, { appUrl: rolle.url });
    const verbindung = createDb(rolle.url);
    app = verbindung.db as unknown as Database;
    schliessen = () => verbindung.sql.end({ timeout: 2 });
    besitzer = postgres(datenbank.url, { max: 2, onnotice: () => undefined });
    await settings.ensure(app);
  });

  afterAll(async () => {
    await schliessen?.();
    await besitzer?.end({ timeout: 2 });
    await datenbank?.drop();
    await rolle?.drop(BASE_URL ?? "");
  });

  /** Ein Entwurf im Stand `offen`, wie ihn eine Vorlage oder Pai hinterlässt. */
  async function offenerEntwurf(herkunft: EntwurfHerkunft, titel: string): Promise<EntwurfId> {
    const entwurf = await entwuerfe.create(app, {
      origin: herkunft,
      source: herkunft === "vorlage" ? "content-team@2" : `pai:${newId("conversation")}`,
      title: titel,
      content: { format: "pb-teamentwurf/v2", titel },
      digest: ABDRUCK,
      formatVersion: 2,
    });
    return entwurf.id;
  }

  /** Legt aus einem Entwurf ein Team mit zwei Bots an – der Weg „aus Vorlage“ und „von Pai“. */
  async function teamAusEntwurf(
    herkunft: EntwurfHerkunft,
    name: string,
  ): Promise<{ entwurfId: EntwurfId; teamId: TeamId; botIds: string[] }> {
    const entwurfId = await offenerEntwurf(herkunft, name);
    const ergebnis = await entwuerfe.anwenden(app, {
      entwurfId,
      actionId: newId("action") as ActionId,
      team: { name, collaboration: "leitung_fuehrt", acceptanceDefault: "leitung" },
      bots: [
        {
          name: `${name} Leitung`,
          role: "Leitung",
          instructions: "Du leitest.",
          avatarShape: "wabe",
          color: "pink",
          maxOutputTokens: 2048,
          leitung: true,
        },
        {
          name: `${name} Ideen`,
          role: "Sammelt Themen",
          instructions: "Du sammelst.",
          avatarShape: "bluete",
          color: "gelb",
          maxOutputTokens: 2048,
        },
      ],
      maxBots: 50,
    });
    return {
      entwurfId,
      teamId: ergebnis.team.id,
      botIds: ergebnis.bots.map((b) => b.id),
    };
  }

  /**
   * Ein Faden des Teams, mit seinem Kopf: So hängt an der Unterhaltung auch eine Zeile in
   * `faeden`, an der die App-Rolle kein Löschrecht hat – genau der Fall, der die Kaskade prüft.
   */
  async function fadenAnlegen(teamId: TeamId, titel: string) {
    const id = newId("conversation");
    await faeden.anlegen(app, {
      id,
      teamId,
      title: titel,
      ziel: "Einen Beitrag über Wiesen schreiben.",
      abnahme: "leitung",
      herkunft: faeden.HERKUNFT_PERSON,
      actionId: newId("action") as ActionId,
    });
    return id;
  }

  // Gegenprobe: in `packages/db/src/rollen.ts` bei `teams` das Recht `delete` streichen → die
  // App-Rolle darf die Zeile nicht mehr entfernen, und dieser Fall scheitert mit 42501.
  it("ein von Hand angelegtes Team löscht die App-Rolle; die Bots bleiben, ohne Team", async () => {
    const team = await teams.create(app, { name: "Von Hand" });
    const mila = await bots.create(app, {
      name: "Mila",
      avatarShape: "blatt",
      color: "blau",
      teamId: team.id,
    });
    await teams.update(app, team.id, { leadBotId: mila.id });

    expect(await teams.remove(app, team.id)).toEqual({ geloescht: true, faeden: 0 });
    expect(await teams.get(app, team.id)).toBeUndefined();
    // Die Folgeaktion `on delete set null` läuft mit den Rechten der App-Rolle: Der Bot bleibt und
    // steht ohne Team da – genau das sagt der Bestätigungs-Dialog zu.
    expect((await bots.get(app, mila.id))?.teamId).toBeUndefined();
    // Ein zweites Löschen findet nichts mehr, meldet aber keinen Fehler.
    expect(await teams.remove(app, team.id)).toEqual({ geloescht: false, faeden: 0 });
  });

  // Gegenprobe: `team_anlagen` mit einem Fremdschlüssel auf `teams` versehen → das Löschen wird
  // abgelehnt (23503), und dieser Fall wird rot.
  it.each([
    ["aus einer Vorlage", "vorlage" as const, "Aus Vorlage"],
    ["von Pai", "pai" as const, "Von Pai"],
  ])(
    "ein %s angelegtes Team löscht die App-Rolle, die Zeilen in `team_anlagen` bleiben",
    async (_beschreibung, herkunft, name) => {
      const { entwurfId, teamId, botIds } = await teamAusEntwurf(herkunft, name);
      const vorher = await entwuerfe.anlagen(app, entwurfId);
      expect(vorher.filter((a) => a.objektArt === "team").map((a) => a.objektId)).toEqual([teamId]);

      // Die App-Rolle darf in `team_anlagen` nur anhängen. Das Löschen des Teams hängt davon nicht
      // ab: Die Tabelle zeigt auf den Entwurf, nicht auf das Team.
      expect(
        await codeOf(app.delete(teamAnlagen).where(eq(teamAnlagen.entwurfId, entwurfId))),
      ).toBe(RECHTE);

      expect(await teams.remove(app, teamId)).toEqual({ geloescht: true, faeden: 0 });
      expect(await teams.get(app, teamId)).toBeUndefined();
      for (const botId of botIds) {
        expect(
          (await bots.get(app, botId as Parameters<typeof bots.get>[1]))?.teamId,
        ).toBeUndefined();
      }
      // Der Beleg, was einmal entstanden ist, bleibt vollständig stehen.
      expect(await entwuerfe.anlagen(app, entwurfId)).toHaveLength(vorher.length);
      // Folge für die Seite „Team aus Vorlage“: „Rückgängig als Ganzes“ geht danach nicht mehr, denn
      // das Team gibt es nicht mehr. Deshalb zeigt die Seite den Knopf dann auch nicht an.
      expect(await entwuerfe.nutzung(app, entwurfId)).toMatchObject({ allUnchanged: false });
    },
  );

  // ADR „Fäden gehen mit dem Team“. Das ist der Fall, der nur hier zu sehen ist: Die App-Rolle
  // darf an `messages`, `runs` und `faeden` **nicht** löschen (`APP_TABLE_RIGHTS`) – die Zeilen
  // gehen über die Kaskaden der Datenbank, und die laufen mit den Rechten des Tabellen-Besitzers.
  // Gegenprobe: in `rollen.ts` bei `conversations` das Recht `delete` streichen → 42501.
  it("ein Team mit Fäden löscht die App-Rolle samt Nachrichten und Läufen", async () => {
    const team = await teams.create(app, { name: "Mit Fäden" });
    const bot = await bots.create(app, {
      name: "Mila am Faden",
      avatarShape: "blatt",
      color: "blau",
      teamId: team.id,
    });
    const erster = await fadenAnlegen(team.id, "Erster");
    const zweiter = await fadenAnlegen(team.id, "Zweiter");
    const nachricht = await messages.insert(app, {
      conversationId: erster,
      role: "user",
      content: "Leg los.",
    });
    const lauf = await runs.create(app, {
      conversationId: erster,
      triggerMessageId: nachricht.id,
      botId: bot.id,
    });
    await runs.markRunning(app, lauf.id);
    await runs.finish(app, lauf.id, { status: "succeeded", finishReason: "stop" });

    expect(await teams.remove(app, team.id)).toEqual({ geloescht: true, faeden: 2 });

    expect(await teams.get(app, team.id)).toBeUndefined();
    expect(await conversations.get(app, erster)).toBeUndefined();
    expect(await conversations.get(app, zweiter)).toBeUndefined();
    expect(await messages.get(app, nachricht.id)).toBeUndefined();
    expect(await runs.get(app, lauf.id)).toBeUndefined();
    // Der Kopf des Fadens hängt an der Unterhaltung und geht mit; die App-Rolle darf an `faeden`
    // gar nicht löschen – das erledigt die Kaskade.
    const koepfe = await besitzer`select count(*)::int as anzahl from faeden
      where conversation_id in (${erster}, ${zweiter})`;
    expect(koepfe[0]?.anzahl).toBe(0);
    // Der Bot bleibt und steht ohne Team da.
    expect((await bots.get(app, bot.id))?.teamId).toBeUndefined();
  });

  // Die Grenze der Datenbank bleibt als Netz stehen: Wer ein Team unmittelbar an der Tabelle
  // löscht, statt über `teams.remove` zu gehen, prallt an `conversations.team_id` ab (fail-closed).
  // Gegenprobe: `on delete cascade` statt `restrict` → der Aufruf gelingt, und dieser Fall wird rot.
  it("unmittelbar an der Tabelle lehnt Postgres ein Team mit Fäden weiter ab", async () => {
    const team = await teams.create(app, { name: "Netz" });
    const faden = await fadenAnlegen(team.id, "Probe-Faden");

    expect(await codeOf(app.delete(teamsTabelle).where(eq(teamsTabelle.id, team.id)))).toBe(
      FREMDSCHLUESSEL,
    );
    expect(await teams.get(app, team.id)).toBeDefined();
    expect(await conversations.get(app, faden)).toBeDefined();
  });

  // Stimmt die Zahl aus dem Dialog und dem Beleg nicht mehr, wird abgelehnt und die Transaktion
  // nimmt alles zurück – auch den schon gelöschten Faden. Nur mit echtem Postgres ist zu sehen,
  // dass die Rücknahme über die Kaskaden hinweg wirklich greift. Gegenprobe: `erwarteteFaeden` in
  // `remove` nicht prüfen → der Faden wäre weg, und die Zählung unten wird rot.
  it("eine falsche erwartete Zahl lehnt ab und nimmt die ganze Transaktion zurück", async () => {
    const team = await teams.create(app, { name: "Dazwischen" });
    await fadenAnlegen(team.id, "Erster");
    await fadenAnlegen(team.id, "Zweiter");

    await expect(teams.remove(app, team.id, { erwarteteFaeden: 1 })).rejects.toMatchObject({
      code: "abgelehnt",
      text: "An den Fäden dieses Teams hat sich gerade etwas geändert.",
    });
    expect(await teams.get(app, team.id)).toBeDefined();
    const zeilen = await besitzer`select count(*)::int as anzahl from conversations
      where team_id = ${team.id}`;
    expect(zeilen[0]?.anzahl).toBe(2);
  });

  // Gegenprobe zur Grenze „kein aktiver Lauf“: in `remove` die Prüfung streichen → das Team wird
  // gelöscht und die Zeile des Laufs verschwindet unter dem Worker weg; dieser Fall wird rot.
  it("ein aktiver Lauf im Team hält das Löschen auf, bis er abgebrochen ist", async () => {
    const team = await teams.create(app, { name: "Arbeitet" });
    const bot = await bots.create(app, {
      name: "Mila arbeitet",
      avatarShape: "blatt",
      color: "blau",
      teamId: team.id,
    });
    const faden = await fadenAnlegen(team.id, "Läuft");
    const nachricht = await messages.insert(app, {
      conversationId: faden,
      role: "user",
      content: "Leg los.",
    });
    const lauf = await runs.create(app, {
      conversationId: faden,
      triggerMessageId: nachricht.id,
      botId: bot.id,
    });

    await expect(teams.remove(app, team.id)).rejects.toMatchObject({
      code: "lauf_aktiv",
      text: "In diesem Team arbeitet gerade ein Bot.",
    });
    expect(await teams.get(app, team.id)).toBeDefined();
    expect(await conversations.get(app, faden)).toBeDefined();

    await runs.finish(app, lauf.id, { status: "cancelled" });
    expect(await teams.remove(app, team.id)).toEqual({ geloescht: true, faeden: 1 });
  });
});
